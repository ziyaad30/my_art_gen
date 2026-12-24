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
    ...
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
