"""
suggestions/store.py — In-memory suggestion store with JSON file persistence.

Keyed by region: "america" | "europe" | "asia".
Persisted to suggestions_cache.json at the project root so suggestions
survive server restarts without waiting for the next scheduled fetch.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path

logger = logging.getLogger(__name__)

_REGIONS = ("america", "europe", "asia")
_CACHE_FILE = Path("suggestions_cache.json")

# In-memory store — populated from cache on startup, updated by scheduler
_store: dict[str, list[dict]] = {r: [] for r in _REGIONS}
_generated_at: dict[str, str] = {}


# ── Public API ────────────────────────────────────────────────────────────────

def load_cache() -> None:
    """
    Read suggestions_cache.json on startup.
    Populates _store and _generated_at without blocking the event loop.
    Safe to call even if the file doesn't exist yet.
    """
    if not _CACHE_FILE.exists():
        logger.info("[Suggestions] No cache file found — will populate after warmup.")
        return
    try:
        data = json.loads(_CACHE_FILE.read_text(encoding="utf-8"))
        for region in _REGIONS:
            suggestions = data.get("suggestions", {}).get(region)
            if isinstance(suggestions, list):
                _store[region] = suggestions
            gen = data.get("generated_at", {}).get(region)
            if gen:
                _generated_at[region] = gen
        total = sum(len(_store[r]) for r in _REGIONS)
        logger.info("[Suggestions] Loaded %d cached suggestions from %s", total, _CACHE_FILE)
    except Exception as exc:
        logger.warning("[Suggestions] Could not load cache: %s", exc)


def get_suggestions(region: str | None = None) -> list[dict]:
    """
    Return suggestions for a specific region, or a merged deduplicated list
    from all regions if region is None or the requested region is empty.
    """
    if region and region in _REGIONS:
        result = _store.get(region, [])
        if result:
            return result
    # Merge all regions, deduplicate by topic
    seen: set[str] = set()
    merged: list[dict] = []
    for r in _REGIONS:
        for s in _store.get(r, []):
            topic = s.get("topic", "")
            if topic not in seen:
                seen.add(topic)
                merged.append(s)
    return merged


def set_suggestions(region: str, suggestions: list[dict]) -> None:
    """Store suggestions for a region and persist to disk."""
    _store[region] = suggestions
    _generated_at[region] = datetime.now(timezone.utc).isoformat()
    _persist()
    logger.info("[Suggestions] Stored %d suggestions for %s", len(suggestions), region)


def get_metadata() -> dict[str, str]:
    """Return {region: iso_timestamp} of last successful fetch per region."""
    return dict(_generated_at)


# ── Internal ──────────────────────────────────────────────────────────────────

def _persist() -> None:
    try:
        _CACHE_FILE.write_text(
            json.dumps(
                {"suggestions": dict(_store), "generated_at": dict(_generated_at)},
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
    except Exception as exc:
        logger.warning("[Suggestions] Could not write cache: %s", exc)
