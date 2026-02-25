"""
WonderTale — Per-Session Async Media Queue

Provides a lightweight side-channel for background tasks (illustration
generation, accessibility text formatting) to push JSON messages to the
client WebSocket without going through the main ADK event loop.

Usage:
  1. At session start: q = create_queue(session.id)
  2. In background tasks: await push(session_id, {"type": "illustration", ...})
  3. In downstream loop: drain the queue via the drain_loop() helper
  4. At session end: destroy_queue(session.id)
"""

import asyncio
from typing import Any

# Map session_id → asyncio.Queue
_queues: dict[str, asyncio.Queue] = {}


def create_queue(session_id: str) -> asyncio.Queue:
    """Create and register a media queue for a session."""
    q: asyncio.Queue = asyncio.Queue()
    _queues[session_id] = q
    return q


def get_queue(session_id: str) -> asyncio.Queue | None:
    """Retrieve the queue for a session (None if session not registered)."""
    return _queues.get(session_id)


def destroy_queue(session_id: str) -> None:
    """Remove and close the queue for a session."""
    q = _queues.pop(session_id, None)
    if q is not None:
        # Sentinel to unblock any waiting drain loop
        try:
            q.put_nowait(None)
        except asyncio.QueueFull:
            pass


async def push(session_id: str, message: dict[str, Any]) -> None:
    """Push a media message to the session's queue (no-op if session unknown)."""
    q = _queues.get(session_id)
    if q is not None:
        await q.put(message)


async def drain_loop(session_id: str, send_fn) -> None:
    """
    Drain the session queue and forward each message via send_fn.

    Runs until the session queue is destroyed (receives sentinel None).

    Args:
        session_id: The session whose queue to drain.
        send_fn: An async callable that accepts a dict and sends it to the client.
                 Typically: ws.send_json
    """
    q = _queues.get(session_id)
    if q is None:
        return

    while True:
        try:
            msg = await asyncio.wait_for(q.get(), timeout=60.0)
        except asyncio.TimeoutError:
            # Check if session is still active
            if session_id not in _queues:
                break
            continue

        if msg is None:
            # Sentinel — session ended
            break

        try:
            await send_fn(msg)
        except Exception as e:
            print(f"[MediaQueue] Failed to send media message: {e}")
