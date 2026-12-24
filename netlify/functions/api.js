"use strict";

const HiAiClient = require("../../hi-ai");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// Netlify may reuse a warm function instance between requests. Keep completed
// results in that instance so later polls never hit Hi-AI again.
const COMPLETED_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const completedStatuses = new Map();
const activeStatusPolls = new Map();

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

function getCachedStatus(requestId) {
  const cached = completedStatuses.get(String(requestId));
  if (!cached) return null;

  if (Date.now() - cached.savedAt > COMPLETED_CACHE_TTL_MS) {
    completedStatuses.delete(String(requestId));
    return null;
  }

  return cached.response;
}

function saveCompletedStatus(requestId, response) {
  completedStatuses.set(String(requestId), {
    savedAt: Date.now(),
    response,
  });
}

async function getStatusOnce(api, params, requestId) {
  const cached = getCachedStatus(requestId);
  if (cached) return cached;

  // Coalesce simultaneous polls for the same request in this warm instance.
  const existingPoll = activeStatusPolls.get(String(requestId));
  if (existingPoll) return existingPoll;

  const poll = api.status({ ...params, request_id: requestId })
    .then((response) => {
      if (response.completed && response.result?.video_url) {
        saveCompletedStatus(requestId, response);
      }
      return response;
    })
    .finally(() => {
      activeStatusPolls.delete(String(requestId));
    });

  activeStatusPolls.set(String(requestId), poll);
  return poll;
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
      response = await getStatusOnce(api, params, requestId);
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
