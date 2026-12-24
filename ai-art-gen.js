"use strict";

const axios = require("axios");
const FormData = require("form-data");
const crypto = require("crypto");

class AIArtGenClient {
  constructor() {
    this.appVersionCode = "831";
    this.appVersionName = "9.6.1";
    this.platform = "android";
    this.deviceId = this.genUUID();
    this.adId = this.genUUID();
    this.androidId = this.genAndroidId();
    this.bearerToken = null;
    this.taskId = null;
    this.hosts = {
      config: "https://config.production.aiartgen.net",
      account: "https://account.production.aiartgen.net",
      sync: "https://sync-task.production.aiartgen.net",
      async: "https://async-task.production.aiartgen.net",
      upload: "https://upload.production.aiartgen.net",
    };
    this.imageModels = [
      {
        id: "dream_shape_lighting",
        name: "General",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "juggernaut_lighting",
        name: "Realistic",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "redcraft_illustrious",
        name: "Realistic 2",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "ilustreal_illustrious",
        name: "Realistic 3",
        cost: 2,
        work_type: "text2img",
      },
      {
        id: "babes_illustrious",
        name: "Realistic 4",
        cost: 2,
        work_type: "text2img",
      },
      {
        id: "raemu_lighting",
        name: "Anime",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "wai_Illustrious",
        name: "Anime 2",
        cost: 2,
        work_type: "text2img",
      },
      {
        id: "illustrij_Illustrious",
        name: "Anime 2.5D",
        cost: 2,
        work_type: "text2img",
      },
      {
        id: "prefect_illustrious",
        name: "Anime 3",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "goddess_illustrious",
        name: "Realistic 6",
        cost: 2,
        work_type: "text2img",
      },
      {
        id: "perfectdeliberate_illustrious",
        name: "Anime 2.5D 2",
        cost: 2,
        work_type: "text2img",
      },
      {
        id: "guofeng_sdxl",
        name: "GuoFeng",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "disney_cartoon_sdxl",
        name: "Disney Cartoon",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "samaritan_sdxl",
        name: "Samaritan",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "prefectious_illustrious",
        name: "Anime 4",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "realvis_lighting",
        name: "Realistic 5",
        cost: 1,
        work_type: "text2img",
      },
      {
        id: "flux2_klein_fast",
        name: "Flux 2 Klein Fast",
        cost: 2.5,
        work_type: "flux2_text2img",
      },
      {
        id: "flux2_klein",
        name: "Flux 2 Klein",
        cost: 2.5,
        work_type: "flux2_text2img",
      },
      {
        id: "redzimage_zimg",
        name: "ZImage",
        cost: 2,
        work_type: "zimg_text2img",
      },
      {
        id: "qwen_text2img",
        name: "Qwen Text2Img",
        cost: 1,
        work_type: "qwen_text2img",
      },
      {
        id: "hidream_text2img",
        name: "HiDream Qwen",
        cost: 2,
        work_type: "hidream_text2img",
      },
    ];
    this.config = {
      image: {
        ratio: ["1:1", "9:16", "16:9", "3:4", "4:3", "2:3", "3:2"],
      },
      video: {
        duration: [5, 10, 20],
        resolution: ["480p", "720p", "1080p"],
        engine: [
          {
            id: "wan2_2",
            name: "Wan 2.2",
            work_types: {
              text2video: "text2video_wan",
              image2video: "image2video_wan",
            },
          },
          {
            id: "hunyuan1_5",
            name: "Hunyuan 1.5",
            work_types: {
              text2video: "text2video_hunyuan",
              image2video: "image2video_hunyuan",
            },
          },
          {
            id: "ltx2",
            name: "LTX 2",
            work_types: {
              text2video: "text2video_ltx2",
              image2video: "image2video_ltx2",
            },
          },
        ],
        work_type: [
          "text2video_sulphur",
          "image2video_sulphur",
          "text2video_ltx2_3",
          "image2video_ltx2_3",
          "text2video_ltx2",
          "image2video_ltx2",
          "text2video_hunyuan",
          "image2video_hunyuan",
          "text2video_hunyuan_720p",
          "image2video_hunyuan_720p",
          "text2video_wan",
          "image2video_wan",
          "text2video_wan_720P",
          "image2video_wan_720P",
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
  toBase64(obj) {
    return Buffer.from(JSON.stringify(obj)).toString("base64");
  }
  fromBase64(str) {
    return JSON.parse(Buffer.from(str, "base64").toString());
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
      console.log("[state] Applied state:", data);
    } catch (e) {
      console.warn("[state] Failed to apply state:", e.message);
    }
  }
  _getEffectiveToken(tokenParam, state) {
    if (tokenParam) return tokenParam;
    if (state) {
      try {
        const data = this.fromBase64(state);
        if (data.token) return data.token;
      } catch (e) {}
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
    const base = {
      app_version_code: this.appVersionCode,
      app_version_name: this.appVersionName,
      device_id: this.deviceId,
      platform: this.platform,
      ad_id: this.adId,
      android_id: this.androidId,
      ...params,
    };
    return new URLSearchParams(base).toString();
  }
  async _request(url, method = "GET", body = null, extraHeaders = {}, token = this.bearerToken) {
    console.log(`[request] ${method} ${url}`);
    const userAgent = `AIArtGen/${this.appVersionName} (${this.platform}; ${this.deviceId})`;
    const opts = {
      method: method,
      url: url,
      headers: {
        "User-Agent": userAgent,
        "Accept-Encoding": "gzip",
        "X-Client-Version": this.appVersionName,
        ...(token && {
          Authorization: `Bearer ${token}`,
        }),
        ...extraHeaders,
      },
      timeout: 12e4,
    };
    if (body) {
      if (body instanceof FormData) {
        opts.data = body;
        opts.headers = {
          ...opts.headers,
          ...body.getHeaders(),
        };
      } else {
        opts.data = body;
        opts.headers["Content-Type"] = "application/json";
      }
    }
    try {
      const resp = await axios(opts);
      console.log(`[request] Response status: ${resp.status}`);
      return resp.data;
    } catch (err) {
      console.error(`[request] Error: ${err.message}`);
      throw err;
    }
  }
  async _uploadImage(imageInput, token) {
    console.log("[upload] Processing image input...");
    let buffer;
    let filename = "upload.jpg";
    let contentType = "image/jpeg";
    if (typeof imageInput === "string") {
      if (imageInput.startsWith("data:")) {
        const matches = imageInput.match(/^data:([^;]+);base64,(.+)$/);
        if (matches) {
          const mimeType = matches[1];
          contentType = mimeType;
          const ext = mimeType.split("/")[1] || "jpg";
          filename = `upload.${ext}`;
          buffer = Buffer.from(matches[2], "base64");
          console.log("[upload] Decoded data URL image");
        } else {
          throw new Error("Invalid data URL");
        }
      } else if (/^https?:\/\//.test(imageInput)) {
        console.log("[upload] Fetching image from URL...");
        const response = await axios.get(imageInput, {
          responseType: "arraybuffer",
        });
        buffer = Buffer.from(response.data);
        const contentHeader = response.headers["content-type"];
        if (contentHeader) {
          contentType = contentHeader.split(";")[0];
          const ext = contentType.split("/")[1] || "jpg";
          filename = `upload.${ext}`;
        }
        console.log("[upload] Fetched image from URL");
      } else {
        const isBase64 = /^[A-Za-z0-9+/]+={0,2}$/.test(imageInput) && imageInput.length > 100;
        if (isBase64) {
          buffer = Buffer.from(imageInput, "base64");
          filename = "upload.jpg";
          console.log("[upload] Decoded base64 string");
        } else {
          throw new Error("Unsupported image string format. Use data URL, HTTP URL, or base64 string.");
        }
      }
    } else if (Buffer.isBuffer(imageInput)) {
      buffer = imageInput;
      console.log("[upload] Received Buffer");
    } else {
      throw new Error("Image input must be a string (URL or base64) or Buffer");
    }
    if (!buffer) throw new Error("Could not extract image buffer");
    const form = new FormData();
    form.append("file", buffer, {
      filename: filename,
      contentType: contentType,
    });
    form.append("mimeType", contentType);
    const uploadUrl = `${this.hosts.upload}/api/v1/upload?${this._buildQuery()}`;
    console.log(`[upload] Sending to ${uploadUrl}`);
    const resp = await this._request(uploadUrl, "POST", form, {}, token);
    const filePath = resp?.file_path ?? resp?.data?.file_path ?? resp?.url;
    if (!filePath) throw new Error("Upload failed: no file_path returned");
    console.log(`[upload] Uploaded to: ${filePath}`);
    return filePath;
  }
  async uploadImage({ state, token, image }) {
    console.log("[uploadImage] Uploading image...");
    try {
      if (state) this._applyState(state);
      const effectiveToken = this._getEffectiveToken(token, state);
      const filePath = await this._uploadImage(image, effectiveToken);
      const newState = this._buildState(effectiveToken);
      return {
        status: true,
        result: {
          file_path: filePath,
        },
        state: newState,
      };
    } catch (err) {
      console.error("[uploadImage] Error:", err.message);
      return {
        status: false,
        result: {
          error: err.message,
        },
        state: null,
      };
    }
  }
  async getModels({ state, token } = {}) {
    try {
      if (state) this._applyState(state);
      const effectiveToken = this._getEffectiveToken(token, state);
      const configUrl = `${this.hosts.config}/api/v1/config?${this._buildQuery({
        client_diamonds: 0,
      })}`;
      const providerConfig = await this._request(
        configUrl,
        "GET",
        null,
        {},
        effectiveToken
      );
      const newState = this._buildState(effectiveToken);

      const providerImageGroups = [
        ["generate_model_info", providerConfig?.generate_model_info?.models],
        ["flux_model_info", providerConfig?.flux_model_info?.models],
        ["hidream_qwen_model_info", providerConfig?.hidream_qwen_model_info?.models],
      ];
      const providerImageModels = [];
      const seenImageModelIds = new Set();

      for (const [group, models] of providerImageGroups) {
        for (const model of Array.isArray(models) ? models : []) {
          if (!model?.id || seenImageModelIds.has(model.id)) continue;
          seenImageModelIds.add(model.id);
          providerImageModels.push({
            ...model,
            source_group: group,
            available: true,
          });
        }
      }

      const localImageModels = this.imageModels.map((model) => ({
        ...model,
        provider_available: seenImageModelIds.has(model.id),
      }));

      const costConfig = providerConfig?.async_task_cost_info?.costs || {};
      const functionFlags = providerConfig?.function_config_info || {};
      const durationOptions = this.videoDurations;
      const resolutionOptions = this.videoResolutions;

      const featureFlagForWorkType = {
        text2video_sulphur: "enable_video_sulphur",
        image2video_sulphur: "enable_video_sulphur",
        text2video_ltx2_3: "enable_video_ltx_2_3",
        image2video_ltx2_3: "enable_video_ltx_2_3",
        text2video_h3: "enable_h3",
        image2video_h3: "enable_h3",
        text2video_10eros_v3: "enable_video_10eros_v3",
        image2video_10eros_v3: "enable_video_10eros_v3",
      };

      const videoPricing = Object.entries(costConfig).map(([workType, pricing]) => {
        const durationMultipliers = pricing?.duration_multiplier || {};
        const resolutionMultipliers = pricing?.resolution_multiplier || {};
        const durations = Object.keys(durationMultipliers).length
          ? Object.keys(durationMultipliers).map(Number)
          : [null];
        const resolutions = Object.keys(resolutionMultipliers).length
          ? Object.keys(resolutionMultipliers)
          : [null];
        const featureFlag = featureFlagForWorkType[workType];

        const combinations = [];
        for (const duration of durations) {
          for (const resolution of resolutions) {
            const durationMultiplier = duration === null
              ? 1
              : Number(durationMultipliers[String(duration)] ?? 1);
            const resolutionMultiplier = resolution === null
              ? 1
              : Number(resolutionMultipliers[resolution] ?? 1);

            combinations.push({
              duration_seconds: duration,
              resolution,
              duration_multiplier: durationMultiplier,
              resolution_multiplier: resolutionMultiplier,
              diamond_cost: Number(pricing.base_cost) * durationMultiplier * resolutionMultiplier,
            });
          }
        }

        return {
          work_type: workType,
          base_cost: pricing.base_cost ?? null,
          base_eta_seconds: pricing.base_eta ?? null,
          default_resolution: pricing.default_resolution ?? null,
          feature_flag: featureFlag || null,
          enabled: featureFlag ? functionFlags[featureFlag] === true : null,
          combinations,
        };
      });

      const pricedWorkTypes = new Set(Object.keys(costConfig));
      const videoWorkTypeStatus = this.videoWorkTypes.map((workType) => {
        const featureFlag = featureFlagForWorkType[workType] || null;
        return {
          work_type: workType,
          has_pricing: pricedWorkTypes.has(workType),
          feature_flag: featureFlag,
          enabled: featureFlag ? functionFlags[featureFlag] === true : null,
          warning: !pricedWorkTypes.has(workType)
            ? "No pricing entry returned by provider"
            : featureFlag && functionFlags[featureFlag] !== true
              ? "Provider feature flag is disabled"
              : null,
        };
      });

      const videoEngines = this.videoEngines.map((engine) => ({
        ...engine,
        text2video: videoWorkTypeStatus.find(
          (item) => item.work_type === engine.work_types.text2video
        ) || {
          work_type: engine.work_types.text2video,
          has_pricing: pricedWorkTypes.has(engine.work_types.text2video),
          enabled: null,
          warning: pricedWorkTypes.has(engine.work_types.text2video)
            ? null
            : "No pricing entry returned by provider",
        },
        image2video: videoWorkTypeStatus.find(
          (item) => item.work_type === engine.work_types.image2video
        ) || {
          work_type: engine.work_types.image2video,
          has_pricing: pricedWorkTypes.has(engine.work_types.image2video),
          enabled: null,
          warning: pricedWorkTypes.has(engine.work_types.image2video)
            ? null
            : "No pricing entry returned by provider",
        },
      }));

      const warnings = [];
      for (const item of videoWorkTypeStatus) {
        if (item.warning) warnings.push({
          work_type: item.work_type,
          warning: item.warning,
        });
      }

      return {
        status: true,
        result: {
          image_models: providerImageModels,
          local_image_models: localImageModels,
          video_engines: videoEngines,
          video_work_types: this.videoWorkTypes,
          video_work_type_status: videoWorkTypeStatus,
          video_pricing: videoPricing,
          video_durations: durationOptions,
          video_resolutions: resolutionOptions,
          feature_flags: functionFlags,
          diamonds: providerConfig?.account_info?.diamonds ?? null,
          warnings,
          provider_config: providerConfig,
          pricing_note: "Image model costs and video task pricing are read from the provider configuration. Video diamond costs are calculated from base_cost × duration_multiplier × resolution_multiplier. A null enabled value means this client has no known feature-flag mapping for that work type.",
        },
        state: newState,
      };
    } catch (err) {
      console.error("[getModels] Error:", err.message);
      return {
        status: false,
        result: {
          error: err.message,
        },
        state: null,
      };
    }
  }
  _validateVideoRequest(providerConfig, params = {}, hasImage = false) {
    const requestedWorkType = params.workType || (() => {
      if (params.modelId) {
        const engine = this.videoEngines.find((item) => item.id === params.modelId);
        if (!engine) {
          throw new Error(`Unknown video modelId: ${params.modelId}. Use a supported modelId or workType.`);
        }
        return engine.work_types[hasImage ? "image2video" : "text2video"];
      }
      return hasImage ? "image2video_wan" : "text2video_wan";
    })();

    const costs = providerConfig?.async_task_cost_info?.costs || {};
    const pricing = costs[requestedWorkType];
    if (!pricing) {
      throw new Error(`Video workType '${requestedWorkType}' is unavailable: the provider returned no pricing entry.`);
    }

    const featureFlags = providerConfig?.function_config_info || {};
    const featureFlagForWorkType = {
      text2video_sulphur: "enable_video_sulphur",
      image2video_sulphur: "enable_video_sulphur",
      text2video_ltx2_3: "enable_video_ltx_2_3",
      image2video_ltx2_3: "enable_video_ltx_2_3",
      text2video_10eros: "enable_video_10eros",
      image2video_10eros: "enable_video_10eros",
      text2video_h3: "enable_h3",
      image2video_h3: "enable_h3",
      text2video_10eros_v3: "enable_video_10eros_v3",
      image2video_10eros_v3: "enable_video_10eros_v3",
    };
    const featureFlag = featureFlagForWorkType[requestedWorkType] || null;
    if (featureFlag && featureFlags[featureFlag] !== true) {
      throw new Error(
        `Video workType '${requestedWorkType}' is disabled by provider feature flag '${featureFlag}'.`
      );
    }

    // Match the provider UI defaults: shortest duration and lowest priced resolution.
    const duration = Number(params.videoDuration ?? params.duration ?? 5);
    const durationMultipliers = pricing.duration_multiplier || {};
    const hasDurationPricing = Object.keys(durationMultipliers).length > 0;
    if (hasDurationPricing && !Object.prototype.hasOwnProperty.call(durationMultipliers, String(duration))) {
      throw new Error(
        `Duration ${duration}s is not supported for video workType '${requestedWorkType}'. Supported durations: ${Object.keys(durationMultipliers).join(", ")}.`
      );
    }

    const resolutionMultipliers = pricing.resolution_multiplier || {};
    const hasResolutionPricing = Object.keys(resolutionMultipliers).length > 0;
    let resolution = null;
    let videoWidth = Number(params.videoWidth || 720);
    let videoHeight = Number(params.videoHeight || 1280);

    if (hasResolutionPricing) {
      const explicitDimensions = params.videoWidth != null || params.videoHeight != null;
      if (explicitDimensions && (params.videoWidth == null || params.videoHeight == null)) {
        throw new Error("Both videoWidth and videoHeight must be provided together.");
      }
      if (
        !Number.isFinite(videoWidth) ||
        !Number.isFinite(videoHeight) ||
        videoWidth <= 0 ||
        videoHeight <= 0
      ) {
        throw new Error("videoWidth and videoHeight must be positive numbers.");
      }
      const requestedResolution = params.videoResolution ?? params.resolution ?? null;
      const explicitResolution = requestedResolution
        ? (String(requestedResolution).endsWith("p")
          ? String(requestedResolution)
          : `${requestedResolution}p`)
        : null;

      const inferResolution = (width, height) => {
        const longestSide = Math.max(width, height);
        if (longestSide <= 854) return "480p";
        if (longestSide <= 1280) return "720p";
        if (longestSide <= 1920) return "1080p";
        throw new Error("Video dimensions exceed the provider's priced resolutions.");
      };

      if (explicitResolution && !Object.prototype.hasOwnProperty.call(resolutionMultipliers, explicitResolution)) {
        throw new Error(
          `Resolution '${explicitResolution}' is not supported for video workType '${requestedWorkType}'. Supported resolutions: ${Object.keys(resolutionMultipliers).join(", ")}.`
        );
      }

      if (explicitDimensions) {
        const dimensionResolution = inferResolution(videoWidth, videoHeight);
        if (explicitResolution && explicitResolution !== dimensionResolution) {
          throw new Error(
            `videoResolution '${explicitResolution}' conflicts with video dimensions (${videoWidth}x${videoHeight}, detected as ${dimensionResolution}).`
          );
        }
        resolution = explicitResolution || dimensionResolution;
      } else if (explicitResolution) {
        resolution = explicitResolution;
        const longestSide = resolution === "480p" ? 854 : resolution === "720p" ? 1280 : 1920;
        const ratioParts = String(params.ratio || "9:16").split(":").map(Number);
        const ratio = ratioParts.length === 2 && ratioParts.every(Number.isFinite) && ratioParts[1] !== 0
          ? ratioParts[0] / ratioParts[1]
          : 9 / 16;
        if (ratio <= 1) {
          videoHeight = longestSide;
          videoWidth = Math.max(2, Math.round((longestSide * ratio) / 2) * 2);
        } else {
          videoWidth = longestSide;
          videoHeight = Math.max(2, Math.round((longestSide / ratio) / 2) * 2);
        }
      } else {
        // The provider UI starts at 480p. Do not silently default to 720p
        // just because the internal fallback dimensions happen to be 720x1280.
        const availableResolutions = Object.keys(resolutionMultipliers);
        const lowestResolution = availableResolutions
          .slice()
          .sort((a, b) => {
            const aValue = Number.parseInt(a, 10);
            const bValue = Number.parseInt(b, 10);
            return (Number.isFinite(aValue) ? aValue : Number.MAX_SAFE_INTEGER) -
              (Number.isFinite(bValue) ? bValue : Number.MAX_SAFE_INTEGER);
          })[0];
        resolution = lowestResolution || pricing.default_resolution || inferResolution(videoWidth, videoHeight);

        const longestSide = resolution === "480p" ? 854
          : resolution === "720p" ? 1280
          : resolution === "1080p" ? 1920
          : null;
        if (longestSide) {
          const ratioParts = String(params.ratio || "9:16").split(":").map(Number);
          const ratio = ratioParts.length === 2 && ratioParts.every(Number.isFinite) && ratioParts[1] !== 0
            ? ratioParts[0] / ratioParts[1]
            : 9 / 16;
          if (ratio <= 1) {
            videoHeight = longestSide;
            videoWidth = Math.max(2, Math.round((longestSide * ratio) / 2) * 2);
          } else {
            videoWidth = longestSide;
            videoHeight = Math.max(2, Math.round((longestSide / ratio) / 2) * 2);
          }
        }
      }

      if (!Object.prototype.hasOwnProperty.call(resolutionMultipliers, resolution)) {
        throw new Error(
          `Resolution '${resolution}' is not priced for video workType '${requestedWorkType}'.`
        );
      }
    }

    const durationMultiplier = hasDurationPricing
      ? Number(durationMultipliers[String(duration)])
      : 1;
    const resolutionMultiplier = hasResolutionPricing
      ? Number(resolutionMultipliers[resolution])
      : 1;
    const baseCost = Number(pricing.base_cost);
    const diamondCost = baseCost * durationMultiplier * resolutionMultiplier;

    if (![baseCost, durationMultiplier, resolutionMultiplier, diamondCost].every(Number.isFinite) || diamondCost <= 0) {
      throw new Error(`Provider returned invalid pricing for video workType '${requestedWorkType}'.`);
    }

    const diamondsAvailable = Number(providerConfig?.account_info?.diamonds);
    if (!Number.isFinite(diamondsAvailable)) {
      throw new Error("Could not verify the available diamond balance; generation was not submitted.");
    }
    if (diamondsAvailable < diamondCost) {
      throw new Error(
        `Insufficient diamonds for '${requestedWorkType}': this request costs ${diamondCost}, but the account has ${diamondsAvailable}.`
      );
    }

    return {
      work_type: requestedWorkType,
      duration_seconds: duration,
      resolution,
      video_width: videoWidth,
      video_height: videoHeight,
      diamond_cost: diamondCost,
      diamonds_available: diamondsAvailable,
      diamonds_remaining_estimate: diamondsAvailable - diamondCost,
      feature_flag: featureFlag,
    };
  }
  async generate({ state, token, mode = "image", prompt, image = null, ...rest }) {
    console.log(`[generate] Starting ${mode} generation with prompt: "${prompt}"`);
    let videoPreflight = null;
    let submittedPayload = null;
    try {
      if (state) this._applyState(state);
      const effectiveToken = this._getEffectiveToken(token, state);

      // Every generation is a new provider session. Keep the supplied state/token
      // for authentication and status polling, but never reuse its device identity.
      this.deviceId = this.genUUID();
      this.adId = this.genUUID();
      this.androidId = this.genAndroidId();
      this.taskId = null;
      console.log("[generate] New generation session: device IDs refreshed");
      console.log("[generate] Fetching account config...");
      const configUrl = `${this.hosts.config}/api/v1/config?${this._buildQuery({
        client_diamonds: 0,
      })}`;
      const config = await this._request(configUrl, "GET", null, {}, effectiveToken);
      const diamonds = config?.account_info?.diamonds ?? 0;
      console.log(`[generate] Current diamonds: ${diamonds}`);

      if (mode === "video") {
        videoPreflight = this._validateVideoRequest(config, rest, Boolean(image));
        rest.workType = videoPreflight.work_type;
        rest.videoDuration = videoPreflight.duration_seconds;
        // Always submit the exact dimensions used by preflight pricing.
        // Otherwise the payload's 720x1280 fallback can override the 480p default.
        rest.videoWidth = videoPreflight.video_width;
        rest.videoHeight = videoPreflight.video_height;
        console.log(
          `[generate] Video preflight: ${videoPreflight.work_type}, ${videoPreflight.duration_seconds}s, ${videoPreflight.resolution || "provider default"}, ${videoPreflight.diamond_cost} diamonds`
        );
      }

      let imageUrl = null;
      if (image) {
        console.log("[generate] Uploading image...");
        imageUrl = await this._uploadImage(image, effectiveToken);
        console.log(`[generate] Image uploaded: ${imageUrl}`);
      }
      let payload, endpoint, hostKey;
      switch (mode) {
        case "image": {
          const modelId = rest.modelId || "flux2_klein_fast";
          // Accept both camelCase API parameters and snake_case provider-style parameters.
          let workType = rest.workType || rest.work_type;
          if (!workType) {
            const model = this.imageModels.find(function (m) {
              return m.id === modelId;
            });
            workType = model?.work_type || "text2img";
          }
          const ratioParts = String(rest.ratio || "9:16").split(":").map(Number);
          const ratio = ratioParts.length === 2 && ratioParts.every(Number.isFinite) && ratioParts[0] > 0 && ratioParts[1] > 0
            ? ratioParts[0] / ratioParts[1]
            : 9 / 16;
          const imageLongSide = 1344;
          const defaultImageWidth = ratio >= 1
            ? imageLongSide
            : Math.max(2, Math.round((imageLongSide * ratio) / 2) * 2);
          const defaultImageHeight = ratio >= 1
            ? Math.max(2, Math.round((imageLongSide / ratio) / 2) * 2)
            : imageLongSide;
          payload = {
            device_id: this.deviceId,
            prompt: prompt,
            prompt_translated: prompt,
            negative_prompt: rest.negativePrompt || "",
            model_id: modelId,
            work_type: workType,
            width: rest.width || defaultImageWidth,
            height: rest.height || defaultImageHeight,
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
            ...(imageUrl && {
              prompt_image: imageUrl,
            }),
          };
          endpoint = "/api/v1/sync_task/add";
          hostKey = "sync";
          break;
        }
        case "video": {
          const workType = rest.workType || (imageUrl ? "image2video_wan" : "text2video_wan");
          const duration = rest.videoDuration || 5;
          payload = {
            device_id: this.deviceId,
            prompt: prompt,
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
            // Match the provider Android video client default; image generation remains at 40.
            steps: rest.steps || 20,
            cfg_scale: rest.cfgScale || 7,
            is4k: rest.is4k || false,
            client_diamonds: diamonds,
            ratio: rest.ratio || "9:16",
            style: rest.style || "",
            video_width: rest.videoWidth || videoPreflight?.video_width || 720,
            video_height: rest.videoHeight || videoPreflight?.video_height || 1280,
            video_duration: duration,
            duration: duration,
            ...(imageUrl && {
              prompt_image: imageUrl,
            }),
          };
          endpoint = "/api/v1/async_task/add";
          hostKey = "async";
          break;
        }
        default:
          throw new Error(`Unsupported mode: ${mode}`);
      }
      const url = `${this.hosts[hostKey]}${endpoint}?${this._buildQuery()}`;
      submittedPayload = payload;
      if (mode === "video") {
        console.log("[generate] Provider video request:", JSON.stringify({
          endpoint: url,
          payload: submittedPayload,
          preflight: videoPreflight,
        }));
      }
      console.log(`[generate] Sending ${mode} task to ${url}`);
      const resp = await this._request(url, "POST", payload, {}, effectiveToken);
      console.log("[generate] Task submitted:", resp);
      if (resp?.task_id) {
        this.taskId = resp.task_id;
      }
      const newState = this._buildState(effectiveToken);
      const status = resp?.success === true || !!resp?.task_id;
      return {
        status: status,
        result: resp,
        state: newState,
        ...(videoPreflight ? { preflight: videoPreflight } : {}),
      };
    } catch (err) {
      const providerError = {
        message: err.message,
        status: err.response?.status || null,
        data: err.response?.data || null,
        code: err.code || null,
      };

      console.error("[generate] Error:", JSON.stringify(providerError));

      return {
        status: false,
        result: {
          error: err.message,
          provider_error: providerError,
        },
        ...(videoPreflight ? { preflight: videoPreflight } : {}),
        ...(submittedPayload ? { submitted_payload: submittedPayload } : {}),
        state: null,
      };
    }
  }
  async status({ state, token, mode = "image", task_id, ...rest }) {
    console.log(`[status] Fetching status for ${mode} task ${task_id}`);
    try {
      // Restore the original guest device identifiers before making the provider request.
      if (state) this._applyState(state);
      if (!task_id && this.taskId) {
        task_id = this.taskId;
        console.log(`[status] Auto-loaded task_id from state: ${task_id}`);
      }
      if (!task_id) {
        throw new Error("task_id is required and not found in state");
      }
      // Keep the checked task in the returned state for subsequent status calls.
      this.taskId = task_id;
      const effectiveToken = this._getEffectiveToken(token, state);
      let url,
        method = "GET",
        body = null;
      switch (mode) {
        case "image":
          url = `${this.hosts.sync}/api/v1/sync_task/status/${task_id}?${this._buildQuery()}`;
          break;
        case "video":
          url = `${this.hosts.async}/api/v1/async_task/batch-status?${this._buildQuery()}`;
          method = "POST";
          body = {
            task_ids: [task_id],
          };
          break;
        default:
          throw new Error(`Unsupported mode: ${mode}`);
      }
      console.log(`[status] Requesting ${method} ${url}`);
      const resp = await this._request(url, method, body, {}, effectiveToken);
      let result = resp;
      if (mode === "video") {
        const tasks = Array.isArray(resp) ? resp : (resp?.tasks ?? []);
        result =
          tasks.find(function (t) {
            return t.task_id === task_id;
          }) || resp;
      }
      if (result && (result.status === "completed" || result.progress === 100)) {
        console.log("[status] Task completed, fetching result via getResult...");
        const newState = this._buildState(effectiveToken);
        const resultData = await this.getResult({
          state: newState,
          token: effectiveToken,
          mode: mode,
          task_id: task_id,
        });
        return {
          status: resultData.status,
          result: resultData.result,
          state: resultData.state,
        };
      }
      const newState = this._buildState(effectiveToken);
      const status = result !== null && result !== undefined;
      return {
        status: status,
        result: result,
        state: newState,
      };
    } catch (err) {
      console.error("[status] Error:", err.message);
      return {
        status: false,
        result: {
          error: err.message,
        },
        state: null,
      };
    }
  }
  async getResult({ state, token, mode = "image", task_id }) {
    console.log(`[getResult] Fetching result for ${mode} task ${task_id}`);
    try {
      if (state) this._applyState(state);
      const effectiveToken = this._getEffectiveToken(token, state);
      let result;
      if (mode === "image") {
        const url = `${this.hosts.sync}/api/v1/sync_task/result/${task_id}?${this._buildQuery()}`;
        result = await this._request(url, "GET", null, {}, effectiveToken);
      } else if (mode === "video") {
        const url = `${this.hosts.async}/api/v1/async_task/batch-status?${this._buildQuery()}`;
        const body = {
          task_ids: [task_id],
        };
        const resp = await this._request(url, "POST", body, {}, effectiveToken);
        const tasks = Array.isArray(resp) ? resp : (resp?.tasks ?? []);
        result =
          tasks.find(function (t) {
            return t.task_id === task_id;
          }) || resp;
      } else {
        throw new Error(`Unsupported mode: ${mode}`);
      }
      const newState = this._buildState(effectiveToken);
      const status = result !== null && result !== undefined;
      return {
        status: status,
        result: result,
        state: newState,
      };
    } catch (err) {
      console.error("[getResult] Error:", err.message);
      return {
        status: false,
        result: {
          error: err.message,
        },
        state: null,
      };
    }
  }
}

module.exports = AIArtGenClient;
module.exports.AIArtGenClient = AIArtGenClient;
