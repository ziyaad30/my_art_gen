"use strict";

const AIArtGenClient = require("../../ai-art-gen");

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
    return JSON.parse(raw);
  } catch (_) {
    throw new Error("Request body must contain valid JSON.");
  }
}

exports.handler = async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
      body: "",
    };
  }

  let params;
  try {
    const query = event.queryStringParameters || {};
    const body = event.httpMethod === "POST" ? parseBody(event) : {};
    params = { ...query, ...body };
  } catch (error) {
    return send(400, { status: false, error: error.message });
  }

  const action = params.action;
  const validActions = ["models", "generate", "status"];

  if (!action) {
    return send(400, {
      status: false,
      error: "Parameter 'action' wajib diisi.",
      available_actions: validActions,
      usage: {
        method: "GET / POST",
        examples: {
          generate: "/?action=generate&prompt=cute+cat",
          status: "/?action=status&mode=image&task_id=112233&state=eyJhxxx",
        },
      },
    });
  }

  if (!validActions.includes(action)) {
    return send(400, {
      status: false,
      error: `Action tidak valid: '${action}'.`,
      valid_actions: validActions,
    });
  }

  const api = new AIArtGenClient();
  const { action: ignoredAction, ...apiParams } = params;

  try {
    let response;

    switch (action) {
      case "models":
        response = await api.getModels(apiParams);
        break;

      case "generate":
        if (!params.prompt) {
          return send(400, {
            status: false,
            error: "Parameter 'prompt' wajib diisi untuk action 'generate'.",
            example: "/?action=generate&prompt=cute+cat",
          });
        }
        response = await api.generate(apiParams);
        break;

      case "status":
        if (!params.state) {
          return send(400, {
            status: false,
            error: "Parameter 'state' wajib diisi untuk action 'status'.",
            example: "/?action=status&mode=image&state=eyJhxxx&task_id=112233",
          });
        }
        response = await api.status(apiParams);
        break;
    }

    if (!response) {
      return send(502, {
        status: false,
        action,
        error: "Tidak ada respons. Coba lagi nanti.",
      });
    }

    return send(200, {
      status: true,
      action,
      ...response,
    });
  } catch (error) {
    return send(500, {
      status: false,
      message: "Terjadi kesalahan internal pada server atau target website.",
      error: error.message || "Unknown Error",
    });
  }
};
