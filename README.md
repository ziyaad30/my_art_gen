# My Art Gen

A CommonJS / Netlify Functions port of the original AIArtGen client.

## Porting rule

The client implementation in `ai-art-gen.js` is copied from the original
`src/pages/api/ai/ai-art-gen.js` class. Its request payloads, defaults,
device-ID handling, headers, endpoints, state handling, and response handling
are kept unchanged. The only client-file adaptation is the CommonJS import and
export required by this repository.

No alternative payload defaults or extra client-side model/config discovery
logic is added.

## Install and run

```bash
npm install
npm run build
npm test
npm run dev
```

`npm test` performs local checks only. It does not call the upstream API or
spend diamonds.

## Netlify endpoint

The function is available at `/.netlify/functions/api` and through the
`/api` redirect.

The original API actions are supported:

- `generate`
- `status`

Requests can use GET query parameters or a JSON POST body.

### Generate video

```json
{
  "action": "generate",
  "mode": "video",
  "prompt": "A golden retriever running across a green grassy field",
  "workType": "text2video_sulphur",
  "videoDuration": 5,
  "videoWidth": 480,
  "videoHeight": 854,
  "ratio": "9:16"
}
```

The video request payload uses the same defaults and fields as the original
client, including `width`, `height`, `steps`, `cfg_scale`, `is4k`,
`video_width`, `video_height`, `video_duration`, and `duration`.

Keep the returned `state` and pass it to the `status` action when checking a
task. The Netlify function is only an HTTP adapter; it does not change the
upstream client's generation logic.
