"use strict";

const assert = require("node:assert/strict");
const AIArtGenClient = require("./ai-art-gen");

async function runTests() {
  const api = new AIArtGenClient();

  assert.equal(typeof api.generate, "function");
  assert.equal(typeof api.status, "function");
  assert.equal(typeof api.getResult, "function");
  assert.equal(typeof api.uploadImage, "function");
  assert.equal(typeof api._validateVideoRequest, "function");

  const pricingConfig = {
    account_info: { diamonds: 50 },
    function_config_info: {
      enable_video_sulphur: true,
      enable_video_ltx_2_3: false,
      enable_video_10eros: true,
      enable_h3: false,
      enable_video_10eros_v3: true,
    },
    async_task_cost_info: {
      costs: {
        text2video_wan: {
          base_cost: 30,
          duration_multiplier: { "5": 1, "10": 2 },
        },
        text2video_sulphur: {
          base_cost: 40,
          duration_multiplier: { "5": 1, "10": 2, "20": 4 },
          resolution_multiplier: { "480p": 1, "720p": 2, "1080p": 4 },
          default_resolution: "720p",
        },
        text2video_ltx2_3: {
          base_cost: 40,
          duration_multiplier: { "5": 1 },
          resolution_multiplier: { "480p": 1, "720p": 2, "1080p": 4 },
        },
      },
    },
  };

  const sulphur480 = api._validateVideoRequest(
    pricingConfig,
    { workType: "text2video_sulphur", videoDuration: 5, videoWidth: 480, videoHeight: 854 },
    false
  );
  assert.equal(sulphur480.diamond_cost, 40);
  assert.equal(sulphur480.resolution, "480p");
  assert.equal(sulphur480.diamonds_remaining_estimate, 10);

  const wan = api._validateVideoRequest(pricingConfig, { modelId: "wan2_2", videoDuration: 5 }, false);
  assert.equal(wan.work_type, "text2video_wan");
  assert.equal(wan.diamond_cost, 30);

  assert.throws(
    () => api._validateVideoRequest(pricingConfig, { workType: "text2video_sulphur", videoDuration: 5 }, false),
    /Insufficient diamonds/
  );
  assert.throws(
    () => api._validateVideoRequest(pricingConfig, { modelId: "ltx2", videoDuration: 5 }, false),
    /no pricing entry/
  );
  assert.throws(
    () => api._validateVideoRequest(pricingConfig, { workType: "text2video_ltx2_3", videoDuration: 5, videoWidth: 480, videoHeight: 854 }, false),
    /disabled by provider feature flag/
  );
  assert.throws(
    () => api._validateVideoRequest(pricingConfig, { workType: "text2video_wan", videoDuration: 20 }, false),
    /Duration 20s is not supported/
  );
  assert.throws(
    () => api._validateVideoRequest(pricingConfig, { workType: "text2video_sulphur", videoDuration: 5, videoWidth: 480 }, false),
    /Both videoWidth and videoHeight/
  );

  // Integration guard: an unavailable model must stop after the config lookup.
  const guardedApi = new AIArtGenClient();
  const guardedRequests = [];
  guardedApi._request = async (url, method = "GET", body = null) => {
    guardedRequests.push({ url, method, body });
    if (url.includes("/api/v1/config?")) return pricingConfig;
    if (url.includes("/api/v1/async_task/add?")) {
      return { success: true, task_id: "offline-test-task" };
    }
    throw new Error("Unexpected mocked request URL");
  };

  const rejected = await guardedApi.generate({
    mode: "video",
    prompt: "offline test",
    modelId: "ltx2",
  });
  assert.equal(rejected.status, false);
  assert.match(rejected.result.error, /no pricing entry/);
  assert.equal(guardedRequests.length, 1);
  assert.match(guardedRequests[0].url, /\/api\/v1\/config\?/);

  // The original Wan default still reaches the same async task endpoint.
  const workingApi = new AIArtGenClient();
  const workingRequests = [];
  workingApi._request = async (url, method = "GET", body = null) => {
    workingRequests.push({ url, method, body });
    if (url.includes("/api/v1/config?")) return pricingConfig;
    if (url.includes("/api/v1/async_task/add?")) {
      return { success: true, task_id: "offline-test-task" };
    }
    throw new Error("Unexpected mocked request URL");
  };

  const accepted = await workingApi.generate({
    mode: "video",
    prompt: "offline test",
    videoDuration: 5,
  });
  assert.equal(accepted.status, true);
  assert.equal(accepted.preflight.diamond_cost, 30);
  assert.equal(workingRequests.length, 2);
  assert.match(workingRequests[1].url, /\/api\/v1\/async_task\/add\?/);
  assert.equal(workingRequests[1].body.work_type, "text2video_wan");
  assert.equal(workingRequests[1].body.video_width, 720);
  assert.equal(workingRequests[1].body.video_height, 1280);
  assert.equal(workingApi.taskId, "offline-test-task");
  const generatedState = workingApi.fromBase64(accepted.state);
  assert.equal(generatedState.task_id, "offline-test-task");
  assert.equal(generatedState.device_id, workingApi.deviceId);

  // Status must restore the original guest device ID from the generation state.
  const statusApi = new AIArtGenClient();
  const originalDeviceId = "original-guest-device-id";
  const originalTaskId = "previous-video-task-id";
  const previousState = statusApi.toBase64({
    device_id: originalDeviceId,
    ad_id: "original-ad-id",
    android_id: "original-android-id",
    task_id: originalTaskId,
    token: null,
  });
  let statusRequest;
  statusApi._request = async (url, method, body) => {
    statusRequest = { url, method, body };
    return { tasks: [{ task_id: originalTaskId, status: "processing", progress: 35 }] };
  };
  const previousStatus = await statusApi.status({
    state: previousState,
    mode: "video",
  });
  assert.equal(previousStatus.status, true);
  assert.equal(statusRequest.method, "POST");
  assert.deepEqual(statusRequest.body, { task_ids: [originalTaskId] });
  assert.match(statusRequest.url, new RegExp(`device_id=${originalDeviceId}`));
  const checkedState = statusApi.fromBase64(previousStatus.state);
  assert.equal(checkedState.device_id, originalDeviceId);
  assert.equal(checkedState.task_id, originalTaskId);

  // Verify the original client's state serialization without making a network request.
  const state = api._buildState(null);
  const restored = new AIArtGenClient();
  restored._applyState(state);

  assert.equal(restored.deviceId, api.deviceId);
  assert.equal(restored.adId, api.adId);
  assert.equal(restored.androidId, api.androidId);
  assert.equal(restored.taskId, api.taskId);

  console.log("CommonJS import: OK");
  console.log("Original client methods: OK");
  console.log("Video preflight validation: OK");
  console.log("Rejected model blocked before task submission: OK");
  console.log("Default Wan generation path preserved: OK");
  console.log("State round-trip: OK");
  console.log("No external API request made.");
}

runTests().catch((error) => {
  console.error("Tests failed:", error.message);
  process.exitCode = 1;
});
