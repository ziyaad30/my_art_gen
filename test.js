"use strict";

// Safe by default: this file makes no paid API request unless RUN_LIVE_TEST=1.
// PowerShell:
//   $env:RUN_LIVE_TEST="1"
//   node test.js

const AIArtGenClient = require("./ai-art-gen");

async function main() {
  const api = new AIArtGenClient();

  console.log("AIArtGen CommonJS client check");
  console.log("CommonJS import: OK");
  console.log("Initial device ID:", api.deviceId);
  console.log("Image models in local catalog:", api.imageModels.length);
  console.log("Video work types in local catalog:", api.videoWorkTypes.length);
  console.log("\nLOCAL IMAGE MODEL CATALOG");
  console.table(api.imageModels.map(({ id, name, cost, work_type }) => ({ id, name, cost, work_type })));
  console.log("\nVIDEO WORK TYPES");
  console.table(api.videoWorkTypes.map((work_type) => ({ work_type })));

  if (process.env.RUN_LIVE_TEST !== "1") {
    console.log("\nNo API request made.");
    console.log("Set RUN_LIVE_TEST=1 to explicitly run the live config check.");
    return;
  }

  const config = await api.listModels({
    token: process.env.AIARTGEN_TOKEN || undefined,
    state: process.env.AIARTGEN_STATE || undefined,
  });

  console.log("\nLIVE MODEL DISCOVERY RESULT");
  console.log(JSON.stringify(config, null, 2));

  if (!config.status) process.exitCode = 1;
}

main().catch((error) => {
  console.error("Test failed:", error.stack || error);
  process.exitCode = 1;
});
