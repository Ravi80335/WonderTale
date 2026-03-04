"""
suggestions/scheduler.py — APScheduler setup for the autonomous suggestion agent.

Schedule (all UTC):
  02:30 — Asia / India   (morning IST 08:00)
  06:00 — Europe         (morning CET 07:00, GMT 06:00)
  12:00 — America        (morning EST 07:00, PST 04:00)

On server startup a warmup coroutine fires after 10 seconds to pre-populate
all three regions so the GET /api/suggestions endpoint never returns empty.
"""

from __future__ import annotations

import asyncio
import logging

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from .fetcher import fetch_and_store

logger = logging.getLogger(__name__)

_scheduler: AsyncIOScheduler | None = None


# ── Internal helpers ──────────────────────────────────────────────────────────

async def _run_region(region: str) -> None:
    """Wrapper that catches exceptions so a failed fetch never kills the scheduler."""
    try:
        await fetch_and_store(region)
    except Exception as exc:
        logger.error("[Suggestions] Scheduled run failed for '%s': %s", region, exc)


async def _warmup() -> None:
    """Pre-populate all regions shortly after server startup."""
    logger.info("[Suggestions] Warmup begins in 10 s…")
    await asyncio.sleep(10)
    for region in ("asia", "europe", "america"):
        await _run_region(region)
    logger.info("[Suggestions] Warmup complete — all regions populated.")


# ── Public API ────────────────────────────────────────────────────────────────

def start_scheduler() -> None:
    """
    Create and start the AsyncIOScheduler with three daily cron jobs.
    Also launches the warmup coroutine to pre-populate suggestions.
    Call once from the FastAPI lifespan startup.
    """
    global _scheduler

    _scheduler = AsyncIOScheduler(timezone="UTC")

    # Asia/India — 02:30 UTC
    _scheduler.add_job(
        lambda: asyncio.ensure_future(_run_region("asia")),
        CronTrigger(hour=2, minute=30),
        id="suggest_asia",
        name="Suggestions — Asia/India",
    )
    # Europe — 06:00 UTC
    _scheduler.add_job(
        lambda: asyncio.ensure_future(_run_region("europe")),
        CronTrigger(hour=6, minute=0),
        id="suggest_europe",
        name="Suggestions — Europe",
    )
    # America — 12:00 UTC
    _scheduler.add_job(
        lambda: asyncio.ensure_future(_run_region("america")),
        CronTrigger(hour=12, minute=0),
        id="suggest_america",
        name="Suggestions — America",
    )

    _scheduler.start()
    logger.info(
        "[Suggestions] Scheduler started — 3 daily jobs: Asia 02:30 UTC, Europe 06:00 UTC, America 12:00 UTC"
    )

    # Fire warmup in the background (non-blocking)
    asyncio.ensure_future(_warmup())


def stop_scheduler() -> None:
    """Gracefully stop the scheduler. Call from FastAPI lifespan shutdown."""
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown(wait=False)
        logger.info("[Suggestions] Scheduler stopped.")
