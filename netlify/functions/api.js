"use strict";

const HiAiClient = require("../../hi-ai");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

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
      response = await api.status(params);
    }

    const payload = { action, ...response };

    // Expose the provider's playable media URLs directly at the API top level.
    // Keep result intact for backwards compatibility with existing clients.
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
