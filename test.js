"use strict";

const assert = require("node:assert/strict");
const AIArtGenClient = require("./ai-art-gen");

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
console.log("State round-trip: OK");
console.log("No API request made.");
