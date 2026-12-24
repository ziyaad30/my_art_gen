"use strict";

const assert = require("node:assert/strict");
const AIArtGenClient = require("./ai-art-gen");

const api = new AIArtGenClient();

assert.equal(typeof api.generate, "function");
assert.equal(typeof api.status, "function");
assert.equal(typeof api.getResult, "function");
assert.equal(typeof api.uploadImage, "function");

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
console.log("State round-trip: OK");
console.log("No API request made.");
