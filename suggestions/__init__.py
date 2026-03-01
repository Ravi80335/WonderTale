"""
suggestions — Autonomous story suggestion agent.

Public surface:
  load_cache()       — restore persisted suggestions on startup
  start_scheduler()  — start three daily cron jobs (+ warmup)
  stop_scheduler()   — graceful shutdown
  get_suggestions()  — read-only access for the REST endpoint
  get_metadata()     — {region: last_generated_at} for diagnostics
"""

from .store import get_suggestions, set_suggestions, load_cache, get_metadata
from .scheduler import start_scheduler, stop_scheduler

__all__ = [
    "load_cache",
    "start_scheduler",
    "stop_scheduler",
    "get_suggestions",
    "set_suggestions",
    "get_metadata",
]
