"use strict";

const API_URL = "https://411804b27f.us.serverless.gateways.konggateway.com/api/video_generation";
const DEFAULT_HEADERS = {
  accept: "*/*",
  origin: "https://www.hi-ai.live",
  referer: "https://www.hi-ai.live/",
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
};

class HiAiClient {
  constructor({ fetchImpl = globalThis.fetch } = {}) {
    if (typeof fetchImpl !== "function") throw new Error("Node.js fetch is required (Node 20+).");
    this.fetch = fetchImpl;
  }

  encodeState(requestId) {
    return Buffer.from(JSON.stringify({ provider: "hi_ai", request_id: String(requestId) })).toString("base64");
  }

  decodeState(state) {
    try {
      const value = JSON.parse(Buffer.from(state, "base64").toString("utf8"));
      if (value.provider !== "hi_ai" || !value.request_id) return null;
      return value;
    } catch (_) {
      return null;
    }
  }

  extension(mime) {
    const subtype = mime.split("/")[1] || "jpeg";
    return subtype === "jpeg" ? "jpg" : subtype.replace(/[^a-z0-9]/gi, "") || "jpg";
  }

  async imageToBlob(image, imageMimeType) {
    if (typeof image !== "string" || !image.trim()) {
      throw new Error("'image' is required. Supply an image URL, data URL, or base64 string.");
    }

    if (image.startsWith("data:")) {
      const match = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
      if (!match) throw new Error("Invalid image data URL; expected a base64-encoded image.");
      const buffer = Buffer.from(match[2], "base64");
      if (!buffer.length || buffer.length > 20 * 1024 * 1024) throw new Error("Invalid image size (maximum 20 MB).");
      return { blob: new Blob([buffer], { type: match[1] }), filename: `initial-frame.${this.extension(match[1])}` };
    }

    if (/^https?:\/\//i.test(image)) {
      const response = await this.fetch(image, { method: "GET", signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`Could not download input image (HTTP ${response.status}).`);
      const contentType = (response.headers.get("content-type") || imageMimeType || "image/jpeg").split(";")[0];
      if (!contentType.startsWith("image/")) throw new Error(`Input URL did not return an image (content-type: ${contentType}).`);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (!buffer.length || buffer.length > 20 * 1024 * 1024) throw new Error("Invalid image size (maximum 20 MB).");
      return { blob: new Blob([buffer], { type: contentType }), filename: `initial-frame.${this.extension(contentType)}` };
    }

    const base64 = image.replace(/^data:[^,]+,/, "");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length < 100) {
      throw new Error("Unsupported image format. Use an HTTP(S) URL, data URL, or base64 string.");
    }
    const mime = imageMimeType || "image/jpeg";
    if (!mime.startsWith("image/")) throw new Error("imageMimeType must be an image MIME type.");
    const buffer = Buffer.from(base64, "base64");
    if (!buffer.length || buffer.length > 20 * 1024 * 1024) throw new Error("Invalid image size (maximum 20 MB).");
    return { blob: new Blob([buffer], { type: mime }), filename: `initial-frame.${this.extension(mime)}` };
  }

  async readJson(response, operation) {
    const raw = await response.text();
    let data;
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch (_) {
      throw new Error(`${operation} returned non-JSON data (HTTP ${response.status}): ${raw.slice(0, 300)}`);
    }
    if (!response.ok) {
      const detail = data.detail || data.message || data.error || raw || `HTTP ${response.status}`;
      throw new Error(`${operation} failed (HTTP ${response.status}): ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
    }
    return data;
  }

  async generate({ prompt, image, imageMimeType, videoDuration = 15, duration, quality = "Premium", voice = true } = {}) {
    if (typeof prompt !== "string" || !prompt.trim()) throw new Error("'prompt' is required.");
    const seconds = Number(duration ?? videoDuration);
    if (!Number.isFinite(seconds) || seconds <= 0) throw new Error("videoDuration must be a positive number.");

    const form = new FormData();
    form.append("user_id", "0");
    form.append("subscription", "null");
    form.append("prompt", prompt);
    form.append("duration", String(seconds));
    form.append("quality", quality);
    form.append("voice", String(voice));

    // An initial image is optional. Omitting it allows the provider to
    // handle text-to-video requests; include initialFrame only when supplied.
    const hasImage = image !== undefined
      && image !== null
      && !(typeof image === "string" && !image.trim());

    if (hasImage) {
      const { blob, filename } = await this.imageToBlob(image, imageMimeType);
      form.append("initialFrame", blob, filename);
    }

    const response = await this.fetch(API_URL, {
      method: "POST",
      headers: DEFAULT_HEADERS,
      body: form,
      signal: AbortSignal.timeout(30000),
    });
    const result = await this.readJson(response, "Hi-AI generation");
    const requestId = result.request_id ?? result.requestId;
    if (!requestId) throw new Error(`Hi-AI did not return request_id: ${JSON.stringify(result)}`);

    return {
      status: true,
      result: { ...result, request_id: String(requestId), provider: "hi_ai" },
      state: this.encodeState(requestId),
    };
  }

  async status({ request_id, requestId, state } = {}) {
    const saved = state ? this.decodeState(state) : null;
    const id = request_id ?? requestId ?? saved?.request_id;
    if (!id) throw new Error("request_id is required (or pass the state returned by generate).");

    const url = new URL(API_URL);
    url.searchParams.set("request_id", String(id));
    url.searchParams.set("user_id", "0");
    const response = await this.fetch(url.toString(), {
      method: "GET",
      headers: DEFAULT_HEADERS,
      signal: AbortSignal.timeout(30000),
    });
    const result = await this.readJson(response, "Hi-AI status poll");
    const completed = typeof result.video_url === "string" && result.video_url.length > 0;

    return {
      status: true,
      completed,
      result: { ...result, request_id: String(id), provider: "hi_ai" },
      state: this.encodeState(id),
    };
  }
}

module.exports = HiAiClient;
module.exports.HiAiClient = HiAiClient;
