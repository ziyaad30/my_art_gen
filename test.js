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

  // Provider UI defaults: 5 seconds and the lowest available resolution (480p).
  const sulphurDefault = api._validateVideoRequest(
    pricingConfig,
    { workType: "text2video_sulphur" },
    false
  );
  assert.equal(sulphurDefault.duration_seconds, 5);
  assert.equal(sulphurDefault.resolution, "480p");
  assert.equal(sulphurDefault.diamond_cost, 40);
  assert.equal(sulphurDefault.video_width, 480);
  assert.equal(sulphurDefault.video_height, 854);
  assert.equal(sulphurDefault.diamonds_remaining_estimate, 10);

  const sulphur10s = api._validateVideoRequest(
    { ...pricingConfig, account_info: { diamonds: 100 } },
    { workType: "text2video_sulphur", duration: 10 },
    false
  );
  assert.equal(sulphur10s.duration_seconds, 10);
  assert.equal(sulphur10s.resolution, "480p");
  assert.equal(sulphur10s.diamond_cost, 80);

  const wan = api._validateVideoRequest(pricingConfig, { modelId: "wan2_2", videoDuration: 5 }, false);
  assert.equal(wan.work_type, "text2video_wan");
  assert.equal(wan.diamond_cost, 30);

  const zeroBalancePreflight = api._validateVideoRequest(
    { ...pricingConfig, account_info: { diamonds: 0 } },
    { workType: "text2video_sulphur" },
    false
  );
  assert.equal(zeroBalancePreflight.diamond_cost, 40);
  assert.equal(zeroBalancePreflight.diamonds_available, 0);
  const ltxAlias = api._validateVideoRequest(
    pricingConfig,
    { modelId: "ltx2", videoDuration: 5 },
    false
  );
  assert.equal(ltxAlias.work_type, "text2video_ltx2_3");
  assert.equal(ltxAlias.diamond_cost, 40);
  const providerDecidesAvailability = api._validateVideoRequest(
    pricingConfig,
    { workType: "text2video_ltx2_3", videoDuration: 5, videoWidth: 480, videoHeight: 854 },
    false
  );
  assert.equal(providerDecidesAvailability.diamond_cost, 40);
  assert.equal(providerDecidesAvailability.feature_flag, "enable_video_ltx_2_3");
  assert.throws(
    () => api._validateVideoRequest(pricingConfig, { workType: "text2video_wan", videoDuration: 20 }, false),
    /Duration 20s is not supported/
  );
  assert.throws(
    () => api._validateVideoRequest(pricingConfig, { workType: "text2video_sulphur", videoDuration: 5, videoWidth: 480 }, false),
    /Both videoWidth and videoHeight/
  );

  // LTX model alias resolves to the provider's currently priced work type.
  const guardedApi = new AIArtGenClient();
  const guardedRequests = [];
  guardedApi._request = async (url, method = "GET", body = null) => {
    guardedRequests.push({ url, method, body });
    if (url.includes("/api/v1/config?")) return { ...pricingConfig, account_info: { diamonds: 0 } };
    if (url.includes("/api/v1/async_task/add?")) {
      return { success: true, task_id: "offline-test-task" };
    }
    throw new Error("Unexpected mocked request URL");
  };

  const ltxSubmitted = await guardedApi.generate({
    mode: "video",
    prompt: "offline test",
    modelId: "ltx2",
  });
  assert.equal(ltxSubmitted.status, true);
  assert.equal(ltxSubmitted.preflight.work_type, "text2video_ltx2_3");
  assert.equal(ltxSubmitted.preflight.diamond_cost, 40);
  assert.equal(guardedRequests.length, 2);
  assert.equal(guardedRequests[1].body.work_type, "text2video_ltx2_3");
  assert.equal(guardedRequests[1].body.video_width, 480);
  assert.equal(guardedRequests[1].body.video_height, 854);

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

  // Sulphur with omitted duration/resolution must submit the same 5s/480p
  // settings that preflight priced at 40 diamonds.
  const sulphurDefaultApi = new AIArtGenClient();
  const sulphurDefaultRequests = [];
  sulphurDefaultApi._request = async (url, method = "GET", body = null) => {
    sulphurDefaultRequests.push({ url, method, body });
    if (url.includes("/api/v1/config?")) return pricingConfig;
    if (url.includes("/api/v1/async_task/add?")) {
      return { success: true, task_id: "offline-sulphur-task" };
    }
    throw new Error("Unexpected mocked request URL");
  };
  const sulphurDefaultResult = await sulphurDefaultApi.generate({
    mode: "video",
    prompt: "offline Sulphur default test",
    workType: "text2video_sulphur",
  });
  assert.equal(sulphurDefaultResult.status, true);
  assert.equal(sulphurDefaultResult.preflight.duration_seconds, 5);
  assert.equal(sulphurDefaultResult.preflight.resolution, "480p");
  assert.equal(sulphurDefaultResult.preflight.diamond_cost, 40);
  assert.equal(sulphurDefaultRequests[1].body.video_duration, 5);
  assert.equal(sulphurDefaultRequests[1].body.video_width, 480);
  assert.equal(sulphurDefaultRequests[1].body.video_height, 854);
  assert.equal(sulphurDefaultRequests[1].body.image_url, "");
  assert.equal("duration" in sulphurDefaultRequests[1].body, false);
  assert.equal("prompt_image" in sulphurDefaultRequests[1].body, false);

  const generatedState = workingApi.fromBase64(accepted.state);
  assert.equal(generatedState.task_id, "offline-test-task");
  assert.equal(generatedState.device_id, workingApi.deviceId);

  // Provider failures must retain the exact video preflight and submitted payload.
  const failedVideoApi = new AIArtGenClient();
  let failedVideoPayload;
  failedVideoApi._request = async (url, method = "GET", body = null) => {
    if (url.includes("/api/v1/config?")) return pricingConfig;
    if (url.includes("/api/v1/async_task/add?")) {
      failedVideoPayload = body;
      const error = new Error("Request failed with status code 402");
      error.response = {
        status: 402,
        data: { detail: "Insufficient diamonds. Required: 80, Available: 50" },
      };
      throw error;
    }
    throw new Error("Unexpected mocked request URL");
  };
  const failedVideo = await failedVideoApi.generate({
    mode: "video",
    prompt: "offline provider rejection test",
    workType: "text2video_sulphur",
  });
  assert.equal(failedVideo.status, false);
  assert.equal(failedVideo.preflight.diamond_cost, 40);
  assert.equal(failedVideo.preflight.duration_seconds, 5);
  assert.equal(failedVideo.preflight.resolution, "480p");
  assert.deepEqual(failedVideo.submitted_payload, failedVideoPayload);
  assert.equal(failedVideo.submitted_payload.video_duration, 5);
  assert.equal(failedVideo.submitted_payload.video_width, 480);
  assert.equal(failedVideo.submitted_payload.video_height, 854);
  assert.equal(failedVideo.submitted_payload.image_url, "");
  assert.equal("duration" in failedVideo.submitted_payload, false);
  assert.equal("prompt_image" in failedVideo.submitted_payload, false);
  assert.equal(failedVideo.submitted_payload.steps, 20);
  assert.equal(failedVideo.result.provider_error.status, 402);

  // Image generation must preserve an explicitly supplied snake_case work_type.
  const imageWorkTypeApi = new AIArtGenClient();
  const imageWorkTypeRequests = [];
  imageWorkTypeApi._request = async (url, method = "GET", body = null) => {
    imageWorkTypeRequests.push({ url, method, body });
    if (url.includes("/api/v1/config?")) return pricingConfig;
    if (url.includes("/api/v1/sync_task/add?")) {
      return { success: true, task_id: "offline-image-task" };
    }
    throw new Error("Unexpected mocked request URL");
  };
  const imageWorkTypeResult = await imageWorkTypeApi.generate({
    mode: "image",
    prompt: "offline image test",
    modelId: "krea2_turbo",
    work_type: "zimg_text2img",
    ratio: "16:9",
  });
  assert.equal(imageWorkTypeResult.status, true);
  assert.equal(imageWorkTypeRequests.length, 2);
  assert.equal(imageWorkTypeRequests[1].body.model_id, "krea2_turbo");
  assert.equal(imageWorkTypeRequests[1].body.work_type, "zimg_text2img");

  // Image ratio must determine width/height, not just the ratio metadata field.
  const imageRatioApi = new AIArtGenClient();
  const imageRatioRequests = [];
  imageRatioApi._request = async (url, method = "GET", body = null) => {
    imageRatioRequests.push({ url, method, body });
    if (url.includes("/api/v1/config?")) return pricingConfig;
    if (url.includes("/api/v1/sync_task/add?")) {
      return { success: true, task_id: "offline-image-ratio-task" };
    }
    throw new Error("Unexpected mocked request URL");
  };
  const landscapeImage = await imageRatioApi.generate({
    mode: "image", prompt: "landscape test", modelId: "krea2_turbo",
    work_type: "zimg_text2img", ratio: "16:9",
  });
  assert.equal(landscapeImage.status, true);
  assert.equal(imageRatioRequests[1].body.width, 1344);
  assert.equal(imageRatioRequests[1].body.height, 756);
  assert.equal(imageRatioRequests[1].body.ratio, "16:9");

  // A new generation must rotate IDs even when its input state contains an
  // earlier device identity and an authentication token.
  const freshSessionApi = new AIArtGenClient();
  const staleState = freshSessionApi.toBase64({
    device_id: "stale-device-id",
    ad_id: "stale-ad-id",
    android_id: "stale-android-id",
    task_id: "still-running-old-task",
    token: "test-auth-token",
  });
  const freshSessionRequests = [];
  freshSessionApi._request = async (url, method = "GET", body = null, headers = {}, token = null) => {
    freshSessionRequests.push({ url, method, body, token });
    if (url.includes("/api/v1/config?")) return pricingConfig;
    if (url.includes("/api/v1/async_task/add?")) {
      return { success: true, task_id: "new-session-task" };
    }
    throw new Error("Unexpected mocked request URL");
  };
  const freshSessionResult = await freshSessionApi.generate({
    state: staleState,
    mode: "video",
    prompt: "new generation while previous task is running",
    videoDuration: 5,
  });
  assert.equal(freshSessionResult.status, true);
  assert.equal(freshSessionRequests.length, 2);
  assert.equal(freshSessionRequests[0].token, "test-auth-token");
  assert.notEqual(freshSessionApi.deviceId, "stale-device-id");
  assert.notEqual(freshSessionApi.adId, "stale-ad-id");
  assert.notEqual(freshSessionApi.androidId, "stale-android-id");
  assert.equal(freshSessionRequests[1].body.device_id, freshSessionApi.deviceId);
  const freshState = freshSessionApi.fromBase64(freshSessionResult.state);
  assert.notEqual(freshState.device_id, "stale-device-id");
  assert.equal(freshState.task_id, "new-session-task");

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
  console.log("LTX alias and priced video dimensions submitted: OK");
  console.log("Provider enforces diamond balance: OK");
  console.log("Default Wan generation path preserved: OK");
  console.log("State round-trip: OK");
  console.log("No external API request made.");
}

runTests().catch((error) => {
  console.error("Tests failed:", error.message);
  process.exitCode = 1;
});
