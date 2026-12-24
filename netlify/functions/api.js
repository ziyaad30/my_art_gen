"use strict";

const HiAiClient = require("../../hi-ai");
const { connectLambda, getStore } = require("@netlify/blobs");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const COMPLETED_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getCompletedStore() {
  return getStore({
    name: "hi-ai-completed-status",
    consistency: "strong",
  });
}

function send(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
    },
    body: JSON.stringify(payload),
  };
}

function parseBody(event) {
  if (!event.body) return {};
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch (_) {
    throw new Error("Request body must be a JSON object.");
  }
}

function getRequestId(params, api) {
  return params.request_id
    ?? params.requestId
    ?? api.decodeState(params.state)?.request_id
    ?? null;
}

function cacheKey(requestId) {
  return `completed:${Buffer.from(String(requestId)).toString("base64url")}`;
}

async function readCompletedStatus(requestId) {
  const store = getCompletedStore();
  const key = cacheKey(requestId);
  const cached = await store.get(key, { type: "json", consistency: "strong" });
  if (!cached) return null;

  if (!cached.saved_at || Date.now() - cached.saved_at > COMPLETED_CACHE_TTL_MS) {
    await store.delete(key);
    return null;
  }

  return cached.response;
}

async function saveCompletedStatus(requestId, response) {
  await getCompletedStore().setJSON(cacheKey(requestId), {
    saved_at: Date.now(),
    response,
  });
}

exports.handler = async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }

  let params;
  try {
    params = {
      ...(event.queryStringParameters || {}),
      ...(event.httpMethod === "POST" ? parseBody(event) : {}),
    };
  } catch (error) {
    return send(400, { status: false, error: error.message });
  }

  const action = params.action;
  const validActions = ["models", "generate", "status"];
  if (!validActions.includes(action)) {
    return send(400, {
      status: false,
      error: action ? `Invalid action '${action}'.` : "Parameter 'action' is required.",
      valid_actions: validActions,
      provider: "hi_ai",
    });
  }

  const api = new HiAiClient();
  try {
    let response;

    if (action === "models") {
      response = {
        status: true,
        result: {
          provider: "hi_ai",
          mode: "image_to_video",
          accepted_parameters: ["prompt", "image", "imageMimeType", "videoDuration", "quality", "voice"],
          defaults: { videoDuration: 15, quality: "Premium", voice: true },
          status_completion_field: "video_url",
          polling_interval_seconds: 10,
        },
        state: null,
      };
    } else if (action === "generate") {
      response = await api.generate(params);
    } else {
      const requestId = getRequestId(params, api);
      if (!requestId) {
        throw new Error("request_id is required (or pass the state returned by generate).");
      }

      // This is a Functions v1 (Lambda-style) handler. connectLambda(event)
      // supplies the Netlify Blobs context that v1 handlers do not receive
      // automatically. It must run before getStore().
      connectLambda(event);

      // Check the site-wide cache before contacting Hi-AI. Once a completed
      // URL is saved, all function instances return it without another poll.
      const cached = await readCompletedStatus(requestId);
      if (cached) {
        response = cached;
      } else {
        response = await api.status({ ...params, request_id: requestId });
        if (response.completed && response.result?.video_url) {
          await saveCompletedStatus(requestId, response);
        }
      }
    }

    const payload = { action, ...response };

    if (action === "status" && response.result) {
      payload.video_url = response.result.video_url || null;
      payload.frame_url = response.result.frame_url || null;
      payload.frame_url_icon = response.result.frame_url_icon || null;
    }

    return send(response.status ? 200 : 502, payload);
  } catch (error) {
    return send(502, {
      status: false,
      action,
      provider: "hi_ai",
      error: error.message || "Unknown Hi-AI error",
    });
  }
};
