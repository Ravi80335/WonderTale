"""
WonderTale — Illustration Tool (Phase 3)

Generates a custom illustration for each story segment using Gemini's
image generation capability. Called as a background task from story_tool.py —
results are pushed directly to the client via the per-session media queue
rather than returned to the Orchestrator.

Image generation model is configured via IMAGE_MODEL env var.
Default: gemini-2.0-flash-preview-image-generation

Set MOCK_IMAGES=true to skip the Gemini API and return a colourful placeholder
PNG generated entirely in Python (no extra dependencies). Useful for local dev
when you don't have a Blaze-plan API key or want fast iteration.
"""

import asyncio
import base64
import os
import struct
import zlib

from sessions.media_queue import push

IMAGE_MODEL = os.getenv("IMAGE_MODEL", "gemini-2.0-flash-preview-image-generation")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY", "")
MOCK_IMAGES = os.getenv("MOCK_IMAGES", "false").lower() in ("1", "true", "yes")

# Max concurrent illustration tasks to avoid rate-limit bursts
_semaphore = asyncio.Semaphore(2)

# ── Palette for mock images — one colour per segment (wraps around) ──────────
_MOCK_COLOURS = [
    (138, 43, 226),   # blueviolet
    (255, 140, 0),    # darkorange
    (50, 205, 50),    # limegreen
    (220, 20, 60),    # crimson
    (30, 144, 255),   # dodgerblue
]


def _make_mock_png(segment_index: int, width: int = 640, height: int = 360) -> bytes:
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
) -> None:
    """Push a synthetic placeholder image without calling any external API."""
    # Stagger by ~3 s per segment so each image is actually visible in the UI
    # (real API calls take 5-10 s each; this gives a similar feel without the wait)
    await asyncio.sleep(1.0 + segment_index * 3.0)

    image_data = _make_mock_png(segment_index)
    b64 = base64.b64encode(image_data).decode("utf-8")
    alt_text = f"[Mock] Colourful placeholder for {topic}, scene {segment_index + 1}"

    await push(session_id, {
        "type": "illustration",
        "data": b64,
        "alt": alt_text,
        "segment_index": segment_index,
        "total_segments": total_segments,
        "mime_type": "image/png",
    })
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
        f"no text or letters in the image, soft pastel palette, dreamlike."
    )


async def generate_and_queue_illustration(
    session_id: str,
    topic: str,
    child_name: str,
    segment_text: str,
    segment_index: int,
    total_segments: int,
) -> None:
    """
    Generate an illustration for a story segment and push it to the media queue.

    When MOCK_IMAGES=true, returns a colourful solid-colour PNG immediately
    without calling the Gemini API (useful for local dev / CI).

    Runs as a background asyncio task. Failures are caught and logged so the
    story narration continues uninterrupted (graceful degradation).
    """
    if MOCK_IMAGES:
        await _mock_illustration(session_id, topic, segment_index, total_segments)
        return

    async with _semaphore:
        try:
            # Import here so the module loads without google-genai when mocking
            from google import genai
            from google.genai import types

            prompt = _build_image_prompt(topic, child_name, segment_text, segment_index)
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
                b64 = base64.b64encode(image_data).decode("utf-8")
                await push(session_id, {
                    "type": "illustration",
                    "data": b64,
                    "alt": alt_text,
                    "segment_index": segment_index,
                    "total_segments": total_segments,
                    "mime_type": "image/png",
                })
                print(f"[Illustrator] ✅ Image ready — segment {segment_index + 1} ({len(image_data):,} bytes)")
            else:
                print(f"[Illustrator] ⚠️  No image data returned for segment {segment_index + 1}")

        except Exception as e:
            # Graceful degradation — story continues without illustration
            print(f"[Illustrator] ❌ Error for segment {segment_index + 1}: {e}")
