# My Art Gen

A CommonJS / Netlify Functions port of the AIArtGen client.

## Porting rule

The original client request structure, endpoints, headers, device-ID handling,
state handling, and generation payload fields are retained. The Netlify
adapter exposes the client through HTTP.

Video generation now has a provider-backed preflight check before any image
upload or generation submission. It validates availability, feature flags,
duration, resolution, pricing, and the current diamond balance. It does not
change the upstream generation endpoint or silently substitute another model.

## Install and run

```bash
npm install
npm run build
npm test
npm run dev
```

`npm test` runs offline checks only. It does not call the upstream API or
spend diamonds.

## Netlify endpoint

The function is available at `/.netlify/functions/api` and through the
`/api` redirect.

Supported actions:

- `models` — fetches the provider's current model configuration, feature
  flags, image costs, video pricing, and account diamond balance.
- `generate` — submits image or video generation.
- `status` — checks a submitted task.

Requests can use GET query parameters or a JSON POST body.

### Inspect models and pricing

```text
GET /api?action=models
```

Use the returned `video_work_type_status` and `video_pricing` as the
provider-backed source of truth. A work type without a pricing entry is
rejected. A work type with a mapped feature flag set to `false` is also
rejected.

### Generate video

Example Sulphur request:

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

The video preflight calculates the expected cost from the provider's
`async_task_cost_info.costs`:

`base_cost × duration_multiplier × resolution_multiplier`

It checks that the selected work type has pricing, that its mapped feature
flag is enabled, that the duration and resolution are priced, and that the
current balance covers the expected cost. If any check fails, generation is
stopped before an image upload or task submission.

For video requests:

- An explicit `workType` takes precedence.
- If `modelId` is supplied without `workType`, it is resolved through the
  configured video engines. For example, `modelId=ltx2` resolves to
  `text2video_ltx2`; it is rejected while the provider has no pricing entry.
- If neither is supplied, the original Wan default is retained.
- Resolution is inferred from `videoWidth` and `videoHeight`, or can be
  specified with `videoResolution` (for example `480p`). When only
  `videoResolution` is supplied, dimensions are generated using `ratio`.
- A successful video response includes a `preflight` object with the
  selected work type, expected diamond cost, available balance, and estimated
  remaining balance.

The preflight is an estimate based on the latest configuration response;
the provider remains authoritative for the final task acceptance and charge.

Keep the returned `state` and pass it to the `status` action when checking a
task.
==============================================================================
