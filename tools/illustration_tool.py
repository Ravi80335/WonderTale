"""
WonderTale — Illustration Tool (Phase 3)

Generates a custom illustration for each story segment using Gemini's
image generation capability. Called as a background task from story_tool.py —
results are pushed directly to the client via the per-session media queue
rather than returned to the Orchestrator.

Image generation model is configured via IMAGE_MODEL env var.
Default: gemini-2.5-flash-image

Set MOCK_IMAGES=true to skip the Gemini API and return a colourful placeholder
PNG generated entirely in Python (no extra dependencies). Useful for local dev
when you don't have a Blaze-plan API key or want fast iteration.
"""

import asyncio
import base64
import os
import struct
import zlib

from db import get_db, crud
from storage import r2
from sessions.context import current_user_id, current_story_id
from sessions.media_queue import push

IMAGE_MODEL = os.getenv("IMAGE_MODEL", "gemini-2.5-flash-image")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY", "")
MOCK_IMAGES = os.getenv("MOCK_IMAGES", "false").lower() in ("1", "true", "yes")

# ── Palette for mock images — one colour per segment (wraps around) ──────────
_MOCK_COLOURS = [
    (138, 43, 226),   # blueviolet
    (255, 140, 0),    # darkorange
    (50, 205, 50),    # limegreen
    (220, 20, 60),    # crimson
    (30, 144, 255),   # dodgerblue
]


def _make_mock_png(segment_index: int, width: int = 512, height: int = 512) -> bytes:
    """
    Return a minimal valid PNG filled with a solid colour.
    Built with only stdlib (struct + zlib) — no Pillow required.
    """
    r, g, b = _MOCK_COLOURS[segment_index % len(_MOCK_COLOURS)]

    def _png_chunk(tag: bytes, data: bytes) -> bytes:
        length = struct.pack(">I", len(data))
        crc = struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        return length + tag + data + crc

    # PNG signature
    sig = b"\x89PNG\r\n\x1a\n"

    # IHDR — width, height, bit-depth=8, colour-type=2 (RGB), deflate, no filter, no interlace
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    ihdr = _png_chunk(b"IHDR", ihdr_data)

    # IDAT — one scanline per row: filter-byte 0 then RGB pixels
    raw_row = b"\x00" + bytes([r, g, b]) * width
    raw_data = raw_row * height
    idat = _png_chunk(b"IDAT", zlib.compress(raw_data, 6))

    iend = _png_chunk(b"IEND", b"")

    return sig + ihdr + idat + iend


async def _mock_illustration(
    session_id: str,
    topic: str,
    segment_index: int,
    total_segments: int,
    user_id: str | None,
    story_id: str | None,
) -> None:
    """Push a synthetic placeholder image. Also uploads to R2 to mock the full flow."""
    # Stagger by ~3 s per segment so each image is actually visible in the UI
    await asyncio.sleep(1.0 + segment_index * 3.0)

    image_data = _make_mock_png(segment_index)
    alt_text = f"[Mock] Colourful placeholder for {topic}, scene {segment_index + 1}"
    
    # Try R2 upload if configured
    is_r2_ok = False
    r2_key = None
    r2_url = None
    
    if r2.is_available() and user_id and story_id:
        r2_key = r2.illustration_key(user_id, str(story_id), segment_index)
        is_r2_ok = r2.upload_image(r2_key, image_data, "image/png")
        if is_r2_ok:
            r2_url = r2.get_public_url(r2_key)
            async with get_db() as db:
                if db and story_id:
                    import uuid
                    sid = uuid.UUID(story_id)
                    await crud.save_illustration(db, story_id=sid, segment_index=segment_index, r2_key=r2_key, alt_text=alt_text)
                    if segment_index == 0:
                        await crud.set_story_thumbnail(db, sid, r2_key)
                        
    media_msg = {
        "type": "illustration",
        "alt": alt_text,
        "segment_index": segment_index,
        "total_segments": total_segments,
        "mime_type": "image/png",
    }
    
    if is_r2_ok and r2_url:
        media_msg["url"] = r2_url
    else:
        # Fallback to base64 if R2 is disabled
        media_msg["data"] = base64.b64encode(image_data).decode("utf-8")

    await push(session_id, media_msg)
    print(f"[Illustrator] 🎨 Mock image pushed — segment {segment_index + 1}/{total_segments}")


def _build_image_prompt(
    topic: str,
    child_name: str,
    segment_text: str,
    segment_index: int,
) -> str:
    """Build a child-safe, illustrative prompt for this story segment."""
    # Truncate segment to 180 chars to keep prompt focused
    scene_snippet = segment_text[:180].rstrip()
    if len(segment_text) > 180:
        scene_snippet += "..."

    return (
        f"Children's book illustration in gentle watercolor style. "
        f"A young adventurer named {child_name} explores the world of {topic}. "
        f"Scene {segment_index + 1}: {scene_snippet} "
        f"Style: magical, warm colors, whimsical, age-appropriate, "
        f"no text or letters in the image, soft pastel palette, dreamlike. "
        f"Square canvas. No borders, no white margins, no padding, no vignette, "
        f"no letterboxing. Scene fills the entire image edge-to-edge, full bleed."
    )


def _trim_whitespace(image_data: bytes) -> bytes:
    """
    Auto-crop near-white borders from a generated illustration, then resize
    back to the original dimensions so the image stays full-bleed.

    Uses Pillow if installed. Gracefully returns the original bytes unchanged
    if Pillow is unavailable, if no significant padding is detected, or if any
    unexpected error occurs.
    """
    try:
        from PIL import Image, ImageChops
        import io

        img = Image.open(io.BytesIO(image_data)).convert("RGB")
        w, h = img.size

        # Diff against a pure-white background; amplify so near-white (<= 240)
        # counts as a border pixel rather than meaningful content.
        bg = Image.new("RGB", (w, h), (255, 255, 255))
        diff = ImageChops.difference(img, bg)
        diff = diff.point(lambda x: 0 if x < 15 else 255)
        bbox = diff.getbbox()  # smallest box enclosing non-zero pixels

        if not bbox:
            return image_data  # entirely white — nothing to trim

        left, top, right, bottom = bbox
        threshold_px = min(w, h) * 0.015  # ignore sub-pixel rounding noise
        has_padding = (
            left > threshold_px
            or top > threshold_px
            or (w - right) > threshold_px
            or (h - bottom) > threshold_px
        )

        if not has_padding:
            return image_data  # no significant whitespace

        cropped = img.crop(bbox)
        # Stretch back to original square — fills edge-to-edge, no white borders
        final = cropped.resize((w, h), Image.LANCZOS)
        buf = io.BytesIO()
        final.save(buf, format="PNG")
        trimmed = buf.getvalue()
        print(f"[Illustrator] ✂️  Trimmed whitespace — {len(image_data):,} → {len(trimmed):,} bytes")
        return trimmed

    except ImportError:
        pass  # Pillow not installed — return as-is
    except Exception:
        pass  # unexpected error — return original unchanged
    return image_data


async def generate_and_queue_illustration(
    session_id: str,
    topic: str,
    child_name: str,
    segment_text: str,
    segment_index: int,
    total_segments: int,
    user_id: str | None,
    story_id: str | None,
    artistic_prompt: str | None = None,
) -> None:
    """
    Generate an illustration for a story segment and push it to the media queue.

    When `artistic_prompt` is provided (from the Prompt Architect Agent) it is
    used directly — _build_image_prompt() is skipped. This allows the caller to
    pass a rich multi-segment prompt instead of a single-segment snippet.

    When MOCK_IMAGES=true, returns a colourful solid-colour PNG immediately
    without calling the Gemini API (useful for local dev / CI).

    Runs as a background asyncio task. Failures are caught and logged so the
    story narration continues uninterrupted (graceful degradation).
    """
    if MOCK_IMAGES:
        await _mock_illustration(session_id, topic, segment_index, total_segments, user_id, story_id)
        return

    try:
        # Import here so the module loads without google-genai when mocking
        from google import genai
        from google.genai import types

        prompt = artistic_prompt if artistic_prompt else _build_image_prompt(topic, child_name, segment_text, segment_index)
        print(f"[Illustrator] 🖼️  Generating image for segment {segment_index + 1}/{total_segments}")

        client = genai.Client(api_key=GOOGLE_API_KEY)

        response = await client.aio.models.generate_content(
            model=IMAGE_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_modalities=["TEXT", "IMAGE"],
            ),
        )

        image_data: bytes | None = None
        alt_text: str = f"Illustration for {topic}, scene {segment_index + 1}"

        if response.candidates and response.candidates[0].content and response.candidates[0].content.parts:
            for part in response.candidates[0].content.parts:
                if part.inline_data and part.inline_data.mime_type and part.inline_data.mime_type.startswith("image"):
                    image_data = part.inline_data.data
                elif part.text and part.text.strip():
                    alt_text = part.text.strip()

        if image_data:
            image_data = _trim_whitespace(image_data)
            is_r2_ok = False
            r2_key = None
            r2_url = None

            if r2.is_available() and user_id and story_id:
                r2_key = r2.illustration_key(user_id, str(story_id), segment_index)
                is_r2_ok = r2.upload_image(r2_key, image_data, "image/png")
                if is_r2_ok:
                    r2_url = r2.get_public_url(r2_key)
                    async with get_db() as db:
                        if db and story_id:
                            import uuid
                            sid = uuid.UUID(story_id)
                            await crud.save_illustration(db, story_id=sid, segment_index=segment_index, r2_key=r2_key, alt_text=alt_text)
                            if segment_index == 0:
                                await crud.set_story_thumbnail(db, sid, r2_key)

            media_msg = {
                "type": "illustration",
                "alt": alt_text,
                "segment_index": segment_index,
                "total_segments": total_segments,
                "mime_type": "image/png",
            }

            if is_r2_ok and r2_url:
                media_msg["url"] = r2_url
            else:
                media_msg["data"] = base64.b64encode(image_data).decode("utf-8")

            await push(session_id, media_msg)
            print(f"[Illustrator] ✅ Image ready — segment {segment_index + 1} ({len(image_data):,} bytes)")
        else:
            print(f"[Illustrator] ⚠️  No image data returned for segment {segment_index + 1}")

    except Exception as e:
        # Graceful degradation — story continues without illustration
        print(f"[Illustrator] ❌ Error for segment {segment_index + 1}: {e}")
