"use strict";

const assert = require("node:assert/strict");
const HiAiClient = require("./hi-ai");
const { handler } = require("./netlify/functions/api");

async function runTests() {
  const calls = [];
  const fakeFetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (options.method === "GET" && String(url).startsWith("https://images.example/")) {
      return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), {
        status: 200,
        headers: { "content-type": "image/jpeg" },
      });
    }
    if (options.method === "POST") {
      return new Response(JSON.stringify({ request_id: "test-858", queued: true }), { status: 200 });
    }
    return new Response(JSON.stringify({
      video_url: "https://cdn.example/video.webm",
      frame_url: "https://cdn.example/frame.jpg",
      frame_url_icon: "https://cdn.example/icon.jpg",
    }), { status: 200 });
  };

  const client = new HiAiClient({ fetchImpl: fakeFetch });
  const generated = await client.generate({
    prompt: "A cinematic test",
    image: "https://images.example/input.jpg",
    videoDuration: 15,
  });
  assert.equal(generated.status, true);
  assert.equal(generated.result.request_id, "test-858");
  assert.equal(client.decodeState(generated.state).request_id, "test-858");
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.method, "POST");
  assert.equal(calls[1].options.body.get("user_id"), "0");
  assert.equal(calls[1].options.body.get("subscription"), "null");
  assert.equal(calls[1].options.body.get("duration"), "15");
  assert.equal(calls[1].options.body.get("quality"), "Premium");
  assert.equal(calls[1].options.body.get("voice"), "true");
  assert.ok(calls[1].options.body.get("initialFrame") instanceof Blob);

  const polled = await client.status({ state: generated.state });
  assert.equal(polled.completed, true);
  assert.equal(polled.result.video_url, "https://cdn.example/video.webm");
  assert.match(calls[2].url, /request_id=test-858/);
  assert.match(calls[2].url, /user_id=0/);

  const pendingClient = new HiAiClient({
    fetchImpl: async () => new Response(JSON.stringify({ queued: false, progress: 100 }), { status: 200 }),
  });
  const pending = await pendingClient.status({ request_id: "already-submitted" });
  assert.equal(pending.completed, false, "queued:false is not completion; video_url is required");

  // Exercise the Netlify handler with a mocked provider response.
  // A text-to-video request must be accepted without an image and must not
  // send an empty initialFrame field upstream.
  const originalFetch = global.fetch;
  let handlerPostBody;
  global.fetch = async (url, options = {}) => {
    if (options.method === "POST") {
      handlerPostBody = options.body;
      return new Response(JSON.stringify({ request_id: "text-only-859", queued: true }), { status: 200 });
    }
    throw new Error("Unexpected network request in test");
  };

  let apiResponse;
  try {
    apiResponse = await handler({
      httpMethod: "POST",
      body: JSON.stringify({ action: "generate", prompt: "A text-only video" }),
      headers: { "content-type": "application/json" },
    });
  } finally {
    global.fetch = originalFetch;
  }

  assert.equal(apiResponse.statusCode, 200);
  assert.equal(JSON.parse(apiResponse.body).result.request_id, "text-only-859");
  assert.ok(handlerPostBody instanceof FormData);
  assert.equal(handlerPostBody.has("initialFrame"), false);

  const modelsResponse = await handler({ httpMethod: "GET", queryStringParameters: { action: "models" } });
  assert.equal(modelsResponse.statusCode, 200);
  assert.equal(JSON.parse(modelsResponse.body).result.provider, "hi_ai");

  console.log("Hi-AI multipart generation: OK");
  console.log("Hi-AI request ID state: OK");
  console.log("Single status poll and video_url completion check: OK");
  console.log("Netlify handler accepts text-to-video without an image: OK");
  console.log("Netlify handler: OK");
  console.log("No external generation request made.");
}

runTests().catch((error) => {
  console.error("Tests failed:", error.message);
  process.exitCode = 1;
});
