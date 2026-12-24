"use strict";

const HiAiClient = require("../../hi-ai");

const HI_AI_STATUS_URL = "https://411804b27f.us.serverless.gateways.konggateway.com/api/video_generation";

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

function getRequestId(params, api) {
  return params.request_id
    ?? params.requestId
    ?? api.decodeState(params.state)?.request_id
    ?? null;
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
    if (action === "status") {
      const requestId = getRequestId(params, api);
      if (!requestId) {
        return send(400, {
          status: false,
          action,
          provider: "hi_ai",
          error: "request_id is required (or pass the state returned by generate).",
        });
      }

      // Do not poll Hi-AI from Netlify. Redirect the caller to the provider's
      // actual status endpoint so the caller polls it directly.
      const pollUrl = new URL(HI_AI_STATUS_URL);
      pollUrl.searchParams.set("request_id", String(requestId));
      pollUrl.searchParams.set("user_id", "0");

      return {
        statusCode: 302,
        headers: {
          Location: pollUrl.toString(),
          "Cache-Control": "no-store",
          ...CORS_HEADERS,
        },
        body: "",
      };
    }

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
          status_polling: "redirects_directly_to_provider",
        },
        state: null,
      };
    } else {
      response = await api.generate(params);
    }

    return send(response.status ? 200 : 502, { action, ...response });
  } catch (error) {
    return send(502, {
      status: false,
      action,
      provider: "hi_ai",
      error: error.message || "Unknown Hi-AI error",
    });
  }
};
