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
  return response.result?.provider_config || {};
}

function changedTopLevelKeys(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key])).sort();
}

async function main() {
  console.log("Read-only provider config comparison");
  console.log("Same test identifiers; versionCode remains 831; no generation requests.");

  const baseline = await fetchConfig("8.3.1");
  const candidate = await fetchConfig("9.6.1");
  const changed = changedTopLevelKeys(baseline, candidate);

  console.log(`8.3.1 config keys: ${Object.keys(baseline).length}`);
  console.log(`9.6.1 config keys: ${Object.keys(candidate).length}`);
  console.log(changed.length
    ? `DIFFERENCES in provider config fields: ${changed.join(", ")}`
    : "PASS: provider config responses match.");
}

main().catch((error) => {
  console.error("VERSION TEST FAILED:", error.message);
  process.exitCode = 1;
});
