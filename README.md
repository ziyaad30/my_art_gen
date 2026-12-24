# My Art Gen

CommonJS AIArtGen API client with a Netlify Function wrapper.

## Runtime
- CommonJS: `require()` and `module.exports`
- Node.js 18+
- Netlify Functions

## Install and run locally
```bash
npm install
npm run build
npm test
npm run dev
```

The default test is local-only and makes no API request. It prints the bundled model/work-type catalog. The live test fetches config and attempts to discover model entries returned by the server. To opt into a live account-config request:

PowerShell:
```powershell
$env:RUN_LIVE_TEST="1"
node test.js
```

Optional environment variables: `AIARTGEN_TOKEN`, `AIARTGEN_STATE`.\n\nTo inspect models through the Netlify Function, send `POST /api` with `{"action":"models"}`. The response separates models discovered in live config from the client-side catalog; the catalog is not proof that every entry is currently enabled by the server.

## Netlify endpoint
Use `/.netlify/functions/api` or the `/api` redirect. Send JSON POST requests. Supported actions: `config`, `models`, `generate`, `status`, `result`, `upload`.

Video-generation example:
```json
{
  "action": "generate",
  "mode": "video",
  "prompt": "A golden retriever running across a green field",
  "videoDuration": 5,
  "ratio": "16:9",
  "videoWidth": 854,
  "videoHeight": 480,
  "workType": "text2video_wan"
}
```

Keep the returned `state` for subsequent status/result requests. Do not expose bearer tokens in browser code; use trusted server-side environment variables or authorization forwarding.

## API behaviour
- Guest generation refreshes device, ad, and Android IDs before config/generation calls, matching the upstream client.
- Config uses `client_diamonds=0`.
- HTTP errors preserve the target API response body and status, making 402 responses diagnosable.
- Rejected requests are never reported as successful.
