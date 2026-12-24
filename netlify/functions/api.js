"use strict";

const AIArtGenClient = require("../../ai-art-gen");

function send(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify(payload),
  };
}

function parseBody(event) {
  if (!event.body) return {};
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
    return JSON.parse(raw);
  } catch (_) {
    throw new Error("Request body must contain valid JSON.");
  }
}

exports.handler = async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers: {
        "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      },
      body: "",
    };
  }

  const corsHeaders = {
    "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  };

  try {
    const query = event.queryStringParameters || {};
    const body = event.httpMethod === "POST" ? parseBody(event) : {};
    const params = { ...query, ...body };

    const action = params.action;
    if (!["config", "models", "generate", "status", "result", "upload"].includes(action)) {
      return send(400, {
        status: false,
        error: "Invalid or missing action.",
        valid_actions: ["config", "models", "generate", "status", "result", "upload"],
      });
    }

    if (action === "generate" && (!params.prompt || !String(params.prompt).trim())) {
      return send(400, { status: false, error: "prompt is required for generate." });
    }

    if (["status", "result"].includes(action) && !params.task_id && !params.state) {
      return send(400, { status: false, error: "task_id or a valid state is required." });
    }

    if (action === "upload" && !params.image) {
      return send(400, { status: false, error: "image is required for upload." });
    }

    const authorization = event.headers?.authorization || event.headers?.Authorization;
    const headerToken = authorization && authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : undefined;

    const api = new AIArtGenClient({ token: params.token || headerToken });
    let result;

    switch (action) {
      case "config":
        result = await api.getConfig({
          state: params.state,
          token: params.token || headerToken,
        });
        break;

      case "models":
        result = await api.listModels({
          state: params.state,
          token: params.token || headerToken,
        });
        break;

      case "generate":
        result = await api.generate({
          ...params,
          token: params.token || headerToken,
          mode: params.mode || "image",
        });
        break;

      case "status":
        result = await api.status({
          ...params,
          token: params.token || headerToken,
          mode: params.mode || "image",
        });
        break;

      case "result":
        result = await api.getResult({
          ...params,
          token: params.token || headerToken,
          mode: params.mode || "image",
        });
        break;

      case "upload":
        result = await api.uploadImage({
          ...params,
          token: params.token || headerToken,
        });
        break;
    }

    const httpStatus = result.status
      ? 200
      : (result.result?.http_status || 502);

    return {
      ...send(httpStatus, { action, ...result }),
      headers: { ...send(httpStatus, {}).headers, ...corsHeaders },
    };
  } catch (error) {
    return {
      ...send(400, { status: false, error: error.message }),
      headers: { ...send(400, {}).headers, ...corsHeaders },
    };
  }
};
