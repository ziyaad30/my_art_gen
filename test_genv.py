#!/usr/bin/env python3
"""
Minimal Python test client for the GeminiGen API used by:
https://github.com/AyGemuy/api-wudysoft/blob/6cf326f55f393388b9a3f8ef382074102e82cbb6/src/pages/api/ai/genv.js

Install:
    py -m pip install requests

Examples:
    py test_genv.py --mode free --prompt "A cinematic ocean sunset"
    py test_genv.py --mode premium --prompt "A cinematic ocean sunset"
    py test_genv.py --mode premium --image "https://example.com/input.jpg" --prompt "Animate this scene"

This talks directly to api.geminigen.ai; it does not call the Netlify AIArtGen API.
"""

import argparse
import base64
import hashlib
import json
import os
import time
import uuid
from pathlib import Path
from urllib.parse import urlparse

import requests

BASE_URL = "https://api.geminigen.ai"
# This is the same application signing secret hardcoded in the referenced public client.
APP_SECRET = "dm1dyxu11up17ana6pqvuaufkyijigdq"
TIMEOUT = 90


def signed_headers(token=None):
    timestamp = str(int(time.time()))
    timestamp_b64 = base64.b64encode(timestamp.encode("utf-8")).decode("ascii")
    signature = hashlib.md5((APP_SECRET + timestamp_b64).encode("utf-8")).hexdigest()
    headers = {
        "x-timestamp": timestamp,
        "x-token": signature,
        "Accept": "application/json",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def request_json(session, method, path, token=None, **kwargs):
    response = session.request(
        method,
        BASE_URL + path,
        headers=signed_headers(token),
        timeout=TIMEOUT,
        **kwargs,
    )
    print(f"{method} {path} -> HTTP {response.status_code}")
    try:
        data = response.json()
    except ValueError:
        print(response.text[:3000])
        response.raise_for_status()
        raise
    if not response.ok:
        print(json.dumps(data, indent=2)[:5000])
        response.raise_for_status()
    return data


def activate(session):
    payload = {
        "mobile_device_uuid": str(uuid.uuid4()),
        "platform": "GenV-APP",
        "device_token": os.urandom(32).hex(),
        "device_type": "android",
    }
    data = request_json(
        session, "POST", "/mobile/v1/uuid/activate-account", json=payload
    )
    token = data.get("access_token")
    if not token:
        raise RuntimeError(
            "Activation response did not contain access_token: "
            + json.dumps(data)[:3000]
        )
    print("Account activation: successful (token hidden)")
    return token


def resolve_image(image):
    if not image:
        return None
    if image.startswith(("http://", "https://")):
        response = requests.get(image, timeout=TIMEOUT)
        response.raise_for_status()
        name = Path(urlparse(image).path).name or "image.jpg"
        return name, response.content
    if image.startswith("data:") and ";base64," in image:
        metadata, encoded = image.split(",", 1)
        mime = metadata[5:].split(";", 1)[0]
        ext = mime.split("/")[-1] if "/" in mime else "jpg"
        return f"image.{ext}", base64.b64decode(encoded)
    path = Path(image)
    if path.is_file():
        return path.name, path.read_bytes()
    raise ValueError("Image must be an HTTP(S) URL, data URL, or local file path.")


def generate(session, token, args):
    if args.mode == "free":
        endpoint = "/mobile/v1/video-gen/free"
        model = args.model or "free-video"
        aspect_ratio = args.aspect_ratio or "landscape"
        # These are the fields the reference client's _free() helper submits.
        fields = {
            "prompt": args.prompt,
            "model": model,
            "duration": args.duration or "",
            "resolution": args.resolution or "",
            "aspect_ratio": aspect_ratio,
            "service_mode": args.service_mode or "",
        }
    else:
        endpoint = "/mobile/v3/video-gen"
        model = args.model or "veo-3.1"
        aspect_ratio = args.aspect_ratio or "16:9"
        duration = args.duration or "8"
        resolution = args.resolution or "720p"
        if model not in {"veo-3.1", "veo-3.1-lite", "veo-3.1-fast"}:
            raise ValueError("Premium model must be veo-3.1, veo-3.1-lite, or veo-3.1-fast.")
        if aspect_ratio not in {"9:16", "16:9"}:
            raise ValueError("Premium aspect ratio must be 9:16 or 16:9.")
        if resolution not in {"720p", "1080p"}:
            raise ValueError("Premium resolution must be 720p or 1080p.")
        if duration != "8":
            raise ValueError("Premium duration is fixed at 8 seconds in the referenced client.")
        fields = {
            "prompt": args.prompt,
            "model": model,
            "duration": duration,
            "resolution": resolution,
            "aspect_ratio": aspect_ratio,
            "service_mode": args.service_mode or "stable",
        }

    image = resolve_image(args.image)
    files = None
    if image:
        filename, image_bytes = image
        files = {"image": (filename, image_bytes, "image/jpeg")}

    print("Submitting generation:")
    print(json.dumps({
        "endpoint": endpoint,
        "mode": args.mode,
        "fields": fields,
        "image_attached": bool(files),
    }, indent=2))

    # requests only emits multipart/form-data when the fields are passed via files.
    # Use (None, value) parts to match the reference client's FormData request.
    multipart = [(key, (None, value)) for key, value in fields.items()]
    if files:
        multipart.extend(files.items())

    response = session.post(
        BASE_URL + endpoint,
        headers=signed_headers(token),
        files=multipart,
        timeout=TIMEOUT,
    )
    print(f"POST {endpoint} -> HTTP {response.status_code}")
    try:
        result = response.json()
    except ValueError:
        print(response.text[:5000])
        response.raise_for_status()
        return

    print(json.dumps(result, indent=2)[:10000])
    response.raise_for_status()


def main():
    parser = argparse.ArgumentParser(description="Test GeminiGen video generation directly.")
    parser.add_argument("--mode", choices=("free", "premium"), default="free")
    parser.add_argument("--prompt", default="A cinematic sunset over the ocean, slow camera movement")
    parser.add_argument("--image", help="Optional image URL, data URL, or local file for image-to-video")
    parser.add_argument("--model")
    parser.add_argument("--aspect-ratio")
    parser.add_argument("--resolution")
    parser.add_argument("--duration")
    parser.add_argument("--service-mode")
    parser.add_argument("--token", default=os.getenv("GENV_TOKEN"), help="Existing access token (or set GENV_TOKEN)")
    parser.add_argument("--dry-run", action="store_true", help="Validate and display settings without activating or generating")
    args = parser.parse_args()

    if args.dry_run:
        print("Dry run only; no API request sent.")
        print(json.dumps(vars(args), indent=2))
        return

    with requests.Session() as session:
        token = args.token or activate(session)
        generate(session, token, args)


if __name__ == "__main__":
    main()
