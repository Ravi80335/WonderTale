"""
suggestions/fetcher.py — Trend fetching + Gemini story-seed formatting.

Pipeline per region:
  1. pytrends.trending_searches() → top 20 topics (sync, via asyncio.to_thread)
  2. Gemini Flash → filter + reformat as child-friendly story seeds (sync, via asyncio.to_thread)
  3. store.set_suggestions(region, validated_list)

Fully graceful: any error is logged and the previous store value is preserved.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re

from . import store

logger = logging.getLogger(__name__)

# ── Region config ─────────────────────────────────────────────────────────────

_REGION_CONFIG: dict[str, dict] = {
    "america": {"pn": "united_states"},
    "europe":  {"pn": "united_kingdom"},
    "asia":    {"pn": "india"},
}

# Fields every suggestion must have (matches frontend Suggestion interface)
_REQUIRED_FIELDS = ("emoji", "summary", "punchline", "topic")

# ── Gemini prompt ─────────────────────────────────────────────────────────────

_GEMINI_PROMPT = """\
You are a creative children's story idea generator. Here are today's trending topics:
{topics}

Select up to 6 of these topics that would make great story ideas for children aged 4–13.
For each selected topic, create an imaginative story pitch in this EXACT JSON format:
[
  {{"emoji":"<single emoji>","summary":"<1–2 sentence evocative story teaser>","punchline":"<3–5 word exciting hook>","topic":"<the story request a child would say aloud>"}}
]

Rules:
- Only include topics appropriate for children (no violence, politics, or adult content)
- Make the "topic" field something the child would naturally say (e.g. "a tiny dinosaur on a big adventure")
- If none of the trending topics are age-appropriate, invent 6 engaging educational or fantasy story seeds inspired by the energy and themes of what's currently popular
- Return ONLY the JSON array — no markdown, no code fences, no explanation
"""


# ── Sync helpers (called via asyncio.to_thread) ───────────────────────────────

def _fetch_trends_sync(pn: str) -> list[str]:
    """
    Call pytrends.trending_searches() synchronously.
    Returns a list of up to 20 trending topic strings.
    """
    from pytrends.request import TrendReq  # imported here to avoid import-time side effects

    pt = TrendReq(hl="en-US", tz=0, timeout=(10, 25), retries=1, backoff_factor=0.5)
    df = pt.trending_searches(pn=pn)
    return df[0].tolist()[:20]


def _call_gemini_sync(prompt: str) -> str:
    """
    Call Gemini Flash synchronously.
    Returns the raw text response.
    """
    from google import genai  # google-genai is a transitive dep of google-adk

    client = genai.Client(api_key=os.getenv("GOOGLE_API_KEY", ""))
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
    )
    return response.text or ""


# ── Response parsing ──────────────────────────────────────────────────────────

def _parse_suggestions(text: str) -> list[dict]:
    """
    Extract and validate a list of Suggestion dicts from Gemini's response.
    Handles markdown code fences and partial JSON gracefully.
    """
    # Strip markdown code fences
    text = re.sub(r"```(?:json)?", "", text).strip().rstrip("`").strip()

    items: list | None = None
    try:
        items = json.loads(text)
    except json.JSONDecodeError:
        # Fallback: find first [...] block
        match = re.search(r"\[.*\]", text, re.DOTALL)
        if match:
            try:
                items = json.loads(match.group())
            except json.JSONDecodeError:
                pass

    if not isinstance(items, list):
        return []

    validated: list[dict] = []
    for item in items:
        if isinstance(item, dict) and all(k in item for k in _REQUIRED_FIELDS):
            validated.append({k: str(item[k]) for k in _REQUIRED_FIELDS})

    return validated


# ── Main async entry point ────────────────────────────────────────────────────

async def fetch_and_store(region: str) -> None:
    """
    Fetch + format + store suggestions for one region.
    Errors are caught at each step; previous store value is preserved on failure.
    """
    config = _REGION_CONFIG.get(region)
    if not config:
        logger.warning("[Suggestions] Unknown region '%s' — skipping.", region)
        return

    pn = config["pn"]
    logger.info("[Suggestions] Fetching trends for '%s' (pn=%s)…", region, pn)

    # Step 1 — Get trending topics
    try:
        topics: list[str] = await asyncio.to_thread(_fetch_trends_sync, pn)
    except Exception as exc:
        logger.warning("[Suggestions] pytrends error for '%s': %s", region, exc)
        return

    if not topics:
        logger.warning("[Suggestions] No trending topics returned for '%s'.", region)
        return

    logger.debug("[Suggestions] Top topics for '%s': %s", region, topics[:5])

    # Step 2 — Format via Gemini
    prompt = _GEMINI_PROMPT.format(topics=", ".join(topics))
    try:
        raw_text: str = await asyncio.to_thread(_call_gemini_sync, prompt)
    except Exception as exc:
        logger.warning("[Suggestions] Gemini error for '%s': %s", region, exc)
        return

    # Step 3 — Parse + validate
    suggestions = _parse_suggestions(raw_text)
    if not suggestions:
        logger.warning(
            "[Suggestions] Could not parse Gemini response for '%s' — keeping previous suggestions.",
            region,
        )
        logger.debug("[Suggestions] Raw response: %.300s", raw_text)
        return

    # Step 4 — Store
    store.set_suggestions(region, suggestions)
    logger.info(
        "[Suggestions] '%s' updated: %d story seeds ready.",
        region,
        len(suggestions),
    )
