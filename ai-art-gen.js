"use strict";

const axios = require("axios");
const FormData = require("form-data");
const crypto = require("crypto");

class AIArtGenClient {
  constructor(options = {}) {
    this.appVersionCode = "831";
    this.appVersionName = "8.3.1";
    this.platform = "android";
    this.deviceId = this.genUUID();
    this.adId = this.genUUID();
    this.androidId = this.genAndroidId();
    this.bearerToken = options.token || null;
    this.taskId = null;

    this.hosts = {
      config: "https://config.production.aiartgen.net",
      account: "https://account.production.aiartgen.net",
      sync: "https://sync-task.production.aiartgen.net",
      async: "https://async-task.production.aiartgen.net",
      upload: "https://upload.production.aiartgen.net",
    };

    this.imageModels = [
      { id: "dream_shape_lighting", name: "General", cost: 1, work_type: "text2img" },
      { id: "juggernaut_lighting", name: "Realistic", cost: 1, work_type: "text2img" },
      { id: "redcraft_illustrious", name: "Realistic 2", cost: 1, work_type: "text2img" },
      { id: "ilustreal_illustrious", name: "Realistic 3", cost: 2, work_type: "text2img" },
      { id: "babes_illustrious", name: "Realistic 4", cost: 2, work_type: "text2img" },
      { id: "raemu_lighting", name: "Anime", cost: 1, work_type: "text2img" },
      { id: "wai_Illustrious", name: "Anime 2", cost: 2, work_type: "text2img" },
      { id: "illustrij_Illustrious", name: "Anime 2.5D", cost: 2, work_type: "text2img" },
      { id: "prefect_illustrious", name: "Anime 3", cost: 1, work_type: "text2img" },
      { id: "goddess_illustrious", name: "Realistic 6", cost: 2, work_type: "text2img" },
      { id: "perfectdeliberate_illustrious", name: "Anime 2.5D 2", cost: 2, work_type: "text2img" },
      { id: "guofeng_sdxl", name: "GuoFeng", cost: 1, work_type: "text2img" },
      { id: "disney_cartoon_sdxl", name: "Disney Cartoon", cost: 1, work_type: "text2img" },
      { id: "samaritan_sdxl", name: "Samaritan", cost: 1, work_type: "text2img" },
      { id: "prefectious_illustrious", name: "Anime 4", cost: 1, work_type: "text2img" },
      { id: "realvis_lighting", name: "Realistic 5", cost: 1, work_type: "text2img" },
      { id: "flux2_klein_fast", name: "Flux 2 Klein Fast", cost: 2.5, work_type: "flux2_text2img" },
      { id: "flux2_klein", name: "Flux 2 Klein", cost: 2.5, work_type: "flux2_text2img" },
      { id: "redzimage_zimg", name: "ZImage", cost: 2, work_type: "zimg_text2img" },
      { id: "qwen_text2img", name: "Qwen Text2Img", cost: 1, work_type: "qwen_text2img" },
      { id: "hidream_text2img", name: "HiDream Qwen", cost: 2, work_type: "hidream_text2img" },
    ];

    this.config = {
      image: { ratio: ["1:1", "9:16", "16:9", "3:4", "4:3", "2:3", "3:2"] },
      video: {
        duration: [5, 10, 20],
        resolution: ["480p", "720p", "1080p"],
        engine: [
          { id: "wan2_2", name: "Wan 2.2", work_types: { text2video: "text2video_wan", image2video: "image2video_wan" } },
          { id: "hunyuan1_5", name: "Hunyuan 1.5", work_types: { text2video: "text2video_hunyuan", image2video: "image2video_hunyuan" } },
          { id: "ltx2", name: "LTX 2", work_types: { text2video: "text2video_ltx2", image2video: "image2video_ltx2" } },
        ],
        work_type: [
          "text2video_sulphur", "image2video_sulphur",
          "text2video_ltx2_3", "image2video_ltx2_3",
          "text2video_ltx2", "image2video_ltx2",
          "text2video_hunyuan", "image2video_hunyuan",
          "text2video_hunyuan_720p", "image2video_hunyuan_720p",
          "text2video_wan", "image2video_wan",
          "text2video_wan_720P", "image2video_wan_720P",
        ],
      },
    };

    this.imageRatios = this.config.image.ratio;
    this.videoDurations = this.config.video.duration;
    this.videoResolutions = this.config.video.resolution;
    this.videoEngines = this.config.video.engine;
    this.videoWorkTypes = this.config.video.work_type;
  }

  genUUID() {
    return crypto.randomUUID();
  }

  genAndroidId() {
    return crypto.randomBytes(8).toString("hex");
  }

  toBase64(value) {
    return Buffer.from(JSON.stringify(value)).toString("base64");
  }

  fromBase64(value) {
    return JSON.parse(Buffer.from(value, "base64").toString("utf8"));
  }

  _applyState(state) {
    if (!state) return;
    try {
      const data = this.fromBase64(state);
      if (data.device_id) this.deviceId = data.device_id;
      if (data.ad_id) this.adId = data.ad_id;
      if (data.android_id) this.androidId = data.android_id;
      if (data.task_id) this.taskId = data.task_id;
      if (data.token) this.bearerToken = data.token;
    } catch (error) {
      throw new Error("Invalid state value: " + error.message);
    }
  }

  _getEffectiveToken(tokenParam, state) {
    if (tokenParam) return tokenParam;
    if (state) {
      try {
        const data = this.fromBase64(state);
        if (data.token) return data.token;
      } catch (_) {
        // _applyState reports malformed state when state is applied.
      }
    }
    return this.bearerToken;
  }

  _buildState(token) {
    return this.toBase64({
      device_id: this.deviceId,
      ad_id: this.adId,
      android_id: this.androidId,
      task_id: this.taskId,
      token: token || this.bearerToken || null,
    });
  }

  _buildQuery(params = {}) {
    return new URLSearchParams({
      app_version_code: this.appVersionCode,
      app_version_name: this.appVersionName,
      device_id: this.deviceId,
      platform: this.platform,
      ad_id: this.adId,
      android_id: this.androidId,
      ...params,
    }).toString();
  }

  async _request(url, method = "GET", body = null, extraHeaders = {}, token = this.bearerToken) {
    const userAgent = "AIArtGen/" + this.appVersionName + " (" + this.platform + "; " + this.deviceId + ")";
    const options = {
      method,
      url,
      headers: {
        "User-Agent": userAgent,
        "Accept-Encoding": "gzip",
        "X-Client-Version": this.appVersionName,
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...extraHeaders,
      },
      timeout: 120000,
    };

    if (body) {
      options.data = body;
      if (body instanceof FormData) {
        options.headers = { ...options.headers, ...body.getHeaders() };
      } else {
        options.headers["Content-Type"] = "application/json";
      }
    }

    try {
      const response = await axios(options);
      return response.data;
    } catch (error) {
      // Preserve the target API's response body; it is essential when diagnosing 4xx errors.
      if (error.response) {
        const apiError = new Error(
          "HTTP " + error.response.status + ": " +
          (typeof error.response.data === "string"
            ? error.response.data
            : JSON.stringify(error.response.data))
        );
        apiError.status = error.response.status;
        apiError.responseData = error.response.data;
        apiError.url = url;
        throw apiError;
      }
      throw error;
    }
  }

  async _uploadImage(imageInput, token) {
    let buffer;
    let filename = "upload.jpg";
    let contentType = "image/jpeg";

    if (typeof imageInput === "string") {
      if (imageInput.startsWith("data:")) {
        const match = imageInput.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) throw new Error("Invalid data URL");
        contentType = match[1];
        filename = "upload." + (contentType.split("/")[1] || "jpg");
        buffer = Buffer.from(match[2], "base64");
      } else if (/^https?:\/\//i.test(imageInput)) {
        const response = await axios.get(imageInput, {
          responseType: "arraybuffer",
          timeout: 120000,
        });
        buffer = Buffer.from(response.data);
        const header = response.headers["content-type"];
        if (header) {
          contentType = header.split(";")[0];
          filename = "upload." + (contentType.split("/")[1] || "jpg");
        }
      } else {
        const isBase64 = /^[A-Za-z0-9+/]+={0,2}$/.test(imageInput) && imageInput.length > 100;
        if (!isBase64) {
          throw new Error("Unsupported image string. Use a data URL, HTTP(S) URL, base64 string, or Buffer.");
        }
        buffer = Buffer.from(imageInput, "base64");
      }
    } else if (Buffer.isBuffer(imageInput)) {
      buffer = imageInput;
    } else {
      throw new Error("Image input must be a URL, data URL, base64 string, or Buffer.");
    }

    if (!buffer || !buffer.length) throw new Error("Could not extract image buffer.");

    const form = new FormData();
    form.append("file", buffer, { filename, contentType });
    form.append("mimeType", contentType);

    const url = this.hosts.upload + "/api/v1/upload?" + this._buildQuery();
    const response = await this._request(url, "POST", form, {}, token);
    const filePath = response?.file_path ?? response?.data?.file_path ?? response?.url;
    if (!filePath) throw new Error("Upload failed: API returned no file_path.");
    return filePath;
  }

  async uploadImage({ state, token, image }) {
    try {
      if (state) this._applyState(state);
      const effectiveToken = this._getEffectiveToken(token, state);
      const filePath = await this._uploadImage(image, effectiveToken);
      return {
        status: true,
        result: { file_path: filePath },
        state: this._buildState(effectiveToken),
      };
    } catch (error) {
      return {
        status: false,
        result: {
          error: error.message,
          ...(error.status ? { http_status: error.status } : {}),
          ...(error.responseData !== undefined ? { response: error.responseData } : {}),
        },
        state: null,
      };
    }
  }

  async getConfig({ state, token } = {}) {
    try {
      if (state) this._applyState(state);
      let effectiveToken = this._getEffectiveToken(token, state);
      if (!effectiveToken) {
        // Guest mode intentionally creates fresh IDs for each new guest operation.
        this.deviceId = this.genUUID();
        this.adId = this.genUUID();
        this.androidId = this.genAndroidId();
      }

      const url = this.hosts.config + "/api/v1/config?" +
        this._buildQuery({ client_diamonds: 0 });
      const result = await this._request(url, "GET", null, {}, effectiveToken);
      return {
        status: true,
        result,
        state: this._buildState(effectiveToken),
      };
    } catch (error) {
      return {
        status: false,
        result: {
          error: error.message,
          ...(error.status ? { http_status: error.status } : {}),
          ...(error.responseData !== undefined ? { response: error.responseData } : {}),
        },
        state: null,
      };
    }
  }

  async generate({ state, token, mode = "image", prompt, image = null, ...rest }) {
    try {
      if (state) this._applyState(state);
      let effectiveToken = this._getEffectiveToken(token, state);

      if (!effectiveToken) {
        // The upstream implementation refreshes all guest IDs for each generate call.
        this.deviceId = this.genUUID();
        this.adId = this.genUUID();
        this.androidId = this.genAndroidId();
        effectiveToken = null;
      }

      const configUrl = this.hosts.config + "/api/v1/config?" +
        this._buildQuery({ client_diamonds: 0 });
      const config = await this._request(configUrl, "GET", null, {}, effectiveToken);
      const diamonds = config?.account_info?.diamonds ?? 0;

      let imageUrl = null;
      if (image) imageUrl = await this._uploadImage(image, effectiveToken);

      let payload;
      let endpoint;
      let hostKey;

      switch (mode) {
        case "image": {
          const modelId = rest.modelId || "flux2_klein_fast";
          let workType = rest.workType;
          if (!workType) {
            const model = this.imageModels.find((item) => item.id === modelId);
            workType = model?.work_type || "text2img";
          }

          payload = {
            device_id: this.deviceId,
            prompt,
            prompt_translated: prompt,
            negative_prompt: rest.negativePrompt || "",
            model_id: modelId,
            work_type: workType,
            width: rest.width || 756,
            height: rest.height || 1344,
            seed: rest.seed || Math.floor(Math.random() * 1e12),
            priority: 0,
            has_face: rest.hasFace || false,
            batch_size: 1,
            steps: rest.steps || 40,
            cfg_scale: rest.cfgScale || 7,
            is4k: rest.is4k || false,
            client_diamonds: diamonds,
            ratio: rest.ratio || "9:16",
            style: rest.style || "base",
            ...(imageUrl ? { prompt_image: imageUrl } : {}),
          };
          endpoint = "/api/v1/sync_task/add";
          hostKey = "sync";
          break;
        }

        case "video": {
          const workType = rest.workType ||
            (imageUrl ? "image2video_wan" : "text2video_wan");
          const duration = rest.videoDuration || 5;

          payload = {
            device_id: this.deviceId,
            prompt,
            prompt_translated: prompt,
            negative_prompt: rest.negativePrompt || "",
            model_id: "static",
            work_type: workType,
            width: 1024,
            height: 1024,
            seed: rest.seed || Math.floor(Math.random() * 1e12),
            priority: 0,
            has_face: rest.hasFace || false,
            batch_size: 1,
            steps: rest.steps || 40,
            cfg_scale: rest.cfgScale || 7,
            is4k: rest.is4k || false,
            client_diamonds: diamonds,
            ratio: rest.ratio || "9:16",
            style: rest.style || "",
            video_width: rest.videoWidth || 720,
            video_height: rest.videoHeight || 1280,
            video_duration: duration,
            duration,
            ...(imageUrl ? { prompt_image: imageUrl } : {}),
          };
          endpoint = "/api/v1/async_task/add";
          hostKey = "async";
          break;
        }

        default:
          throw new Error("Unsupported mode: " + mode);
      }

      const url = this.hosts[hostKey] + endpoint + "?" + this._buildQuery();
      const response = await this._request(url, "POST", payload, {}, effectiveToken);
      if (response?.task_id) this.taskId = response.task_id;

      return {
        status: response?.success === true || !!response?.task_id,
        result: response,
        state: this._buildState(effectiveToken),
      };
    } catch (error) {
      return {
        status: false,
        result: {
          error: error.message,
          ...(error.status ? { http_status: error.status } : {}),
          ...(error.responseData !== undefined ? { response: error.responseData } : {}),
        },
        state: null,
      };
    }
  }

  async status({ state, token, mode = "image", task_id } = {}) {
    try {
      if (state) this._applyState(state);
      task_id = task_id || this.taskId;
      if (!task_id) throw new Error("task_id is required.");

      const effectiveToken = this._getEffectiveToken(token, state);
      let url;
      let method = "GET";
      let body = null;

      if (mode === "image") {
        url = this.hosts.sync + "/api/v1/sync_task/status/" +
          encodeURIComponent(task_id) + "?" + this._buildQuery();
      } else if (mode === "video") {
        url = this.hosts.async + "/api/v1/async_task/batch-status?" + this._buildQuery();
        method = "POST";
        body = { task_ids: [task_id] };
      } else {
        throw new Error("Unsupported mode: " + mode);
      }

      const response = await this._request(url, method, body, {}, effectiveToken);
      let result = response;

      if (mode === "video") {
        const tasks = Array.isArray(response) ? response : (response?.tasks ?? []);
        result = tasks.find((task) => task.task_id === task_id) || response;
      }

      if (result && (result.status === "completed" || result.progress === 100)) {
        return this.getResult({
          state: this._buildState(effectiveToken),
          token: effectiveToken,
          mode,
          task_id,
        });
      }

      return {
        status: result !== null && result !== undefined,
        result,
        state: this._buildState(effectiveToken),
      };
    } catch (error) {
      return {
        status: false,
        result: {
          error: error.message,
          ...(error.status ? { http_status: error.status } : {}),
          ...(error.responseData !== undefined ? { response: error.responseData } : {}),
        },
        state: null,
      };
    }
  }

  async getResult({ state, token, mode = "image", task_id } = {}) {
    try {
      if (state) this._applyState(state);
      const effectiveToken = this._getEffectiveToken(token, state);
      if (!task_id) throw new Error("task_id is required.");

      let result;
      if (mode === "image") {
        const url = this.hosts.sync + "/api/v1/sync_task/result/" +
          encodeURIComponent(task_id) + "?" + this._buildQuery();
        result = await this._request(url, "GET", null, {}, effectiveToken);
      } else if (mode === "video") {
        const url = this.hosts.async + "/api/v1/async_task/batch-status?" + this._buildQuery();
        const response = await this._request(
          url, "POST", { task_ids: [task_id] }, {}, effectiveToken
        );
        const tasks = Array.isArray(response) ? response : (response?.tasks ?? []);
        result = tasks.find((task) => task.task_id === task_id) || response;
      } else {
        throw new Error("Unsupported mode: " + mode);
      }

      return {
        status: result !== null && result !== undefined,
        result,
        state: this._buildState(effectiveToken),
      };
    } catch (error) {
      return {
        status: false,
        result: {
          error: error.message,
          ...(error.status ? { http_status: error.status } : {}),
          ...(error.responseData !== undefined ? { response: error.responseData } : {}),
        },
        state: null,
      };
    }
  }
}

module.exports = AIArtGenClient;
module.exports.AIArtGenClient = AIArtGenClient;
