"use strict";

// Read-only compatibility test. Does not modify production defaults or submit tasks.
const AIArtGenClient = require("./ai-art-gen");

const TEST_ID = {
  deviceId: "11111111-1111-4111-8111-111111111111",
  adId: "22222222-2222-4222-8222-222222222222",
  androidId: "3333333333333333",
};

async function fetchConfig(versionName) {
  const client = new AIArtGenClient();
  Object.assign(client, TEST_ID);
  client.appVersionCode = "831";
  client.appVersionName = versionName;

  const response = await client.getModels();
  if (!response.status) {
    throw new Error(`${versionName} config request failed: ${response.result?.error || "unknown error"}`);
  }

  const config = response.result?.provider_config || {};
  return {
    version: versionName,
    status: response.status,
    configKeys: Object.keys(config).sort(),
    accountDiamonds: config.account_info?.diamonds ?? null,
    imageModelCount: Array.isArray(config.image_models) ? config.image_models.length : null,
    videoPricingCount: Object.keys(config.video_task_pricing || {}).length,
    featureFlags: config.function_flags || config.feature_flags || {},
  };
}

async function main() {
  console.log("Read-only provider config comparison");
  console.log("Same test device identifiers; versionCode remains 831.");
  const baseline = await fetchConfig("8.3.1");
  const candidate = await fetchConfig("9.6.1");

  console.log("\n8.3.1 baseline:");
  console.log(JSON.stringify(baseline, null, 2));
  console.log("\n9.6.1 candidate:");
  console.log(JSON.stringify(candidate, null, 2));

  const comparable = (value) => {
    const copy = { ...value };
    delete copy.version;
    return JSON.stringify(copy);
  };
  console.log("\nComparison:");
  console.log(comparable(baseline) === comparable(candidate)
    ? "PASS: provider config responses match."
    : "DIFFERENCE: provider config responses differ; review the fields above.");
}

main().catch((error) => {
  console.error("VERSION TEST FAILED:", error.message);
  process.exitCode = 1;
});
