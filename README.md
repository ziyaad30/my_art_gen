# My Art Gen — Hi-AI API

A Netlify Function wrapper for the Hi-AI image-to-video endpoint.

The previous AIArtGen provider integration has been removed. This project now submits image-to-video requests to Hi-AI and polls the same request until a video URL is available.

## Install and run

```bash
npm install
npm test
npm run build
npm run dev
```

Node.js 20 or newer is required. Tests use mocked HTTP responses and do not submit real generations.

## Endpoint

The function is available at `/.netlify/functions/api` and through the `/api` redirect.

All requests use JSON query parameters or a JSON POST body.

### Inspect API information

```http
GET /api?action=models
```

### Generate an image-to-video task

Send a JSON POST to `/api`:

```json
{
  "action": "generate",
  "prompt": "A cinematic shot with gentle camera movement",
  "image": "https://example.com/initial-frame.jpg",
  "videoDuration": 15
}
```

The `image` value can be an HTTP(S) image URL, a base64 string, or a base64 data URL. For raw base64, optionally provide `imageMimeType`. Image downloads are limited to 20 MB.

The wrapper submits the multipart fields used by the working Hi-AI client:

- `user_id=0`
- `subscription=null`
- `prompt`
- `duration` (defaults to 15)
- `quality=Premium`
- `voice=true`
- `initialFrame` (the image file)

A successful submission returns `result.request_id` and a `state` value. Keep either one for polling.

### Poll an existing task

Poll every 10 seconds from the caller. Each API status request performs exactly one upstream GET; it does not submit another generation or hold a Netlify function open in a polling loop.

You can send either the returned state:

```json
{
  "action": "status",
  "state": "RETURNED_STATE"
}
```

or the request ID directly:

```json
{
  "action": "status",
  "request_id": "REQUEST_ID"
}
```

The poll is complete only when `result.video_url` is present. A response such as `queued: false` without `video_url` is still treated as pending.

A completed response can include `video_url`, `frame_url`, and `frame_url_icon`.

## Actions

- `models` — returns the Hi-AI provider details and supported request fields.
- `generate` — submits one image-to-video request.
- `status` — polls one already-submitted request.

The legacy AIArtGen models, pricing checks, diamond balance logic, Wan/LTX/Sulphur generation endpoints, and old task status handling are no longer part of this API.
