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
import logging
from typing import Any

logger = logging.getLogger(__name__)

# Map session_id → asyncio.Queue
# maxsize guards against runaway background tasks OOM-ing the process when a
# session ends while illustration / choices / quiz tasks are still in flight.
_MAX_QUEUE_SIZE = 200
_queues: dict[str, asyncio.Queue] = {}

# Per-session gate events — registered by audio.py, signaled by story_tool.py.
# This bypasses the ADK BIDI event stream which can fail to deliver
# get_function_calls() / get_function_responses() for text-injected turns,
# leaving story_ready_event unset and drain_loop blocked for 120+ seconds.
_gates: dict[str, asyncio.Event] = {}


def create_queue(session_id: str) -> asyncio.Queue:
    """Create and register a media queue for a session."""
    q: asyncio.Queue = asyncio.Queue(maxsize=_MAX_QUEUE_SIZE)
    _queues[session_id] = q
    return q


def get_queue(session_id: str) -> asyncio.Queue | None:
    """Retrieve the queue for a session (None if session not registered)."""
    return _queues.get(session_id)


def register_gate(session_id: str, event: asyncio.Event) -> None:
    """Register a story_ready gate event for direct signaling from tools."""
    _gates[session_id] = event


def unregister_gate(session_id: str) -> None:
    """Remove the gate reference (cleanup on session end)."""
    _gates.pop(session_id, None)


def signal_story_ready(session_id: str) -> None:
    """Open the drain gate so media messages flow to the client.

    Called by story_tool.py after generate_story completes and queues media
    messages.  Acts as a fallback for when the ADK BIDI event stream does not
    deliver tool_result:generate_story (known quirk with text-injected turns
    in native audio mode).
    """
    ev = _gates.get(session_id)
    if ev and not ev.is_set():
        ev.set()
        logger.info(
            "[MediaQueue] Gate opened by story_tool for session %s",
            session_id[:8],
        )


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
    """Push a media message to the session's queue (no-op if session unknown).

    Uses put_nowait so background tasks never block waiting for a full queue —
    they just drop the message and log a warning if the queue is full.
    """
    q = _queues.get(session_id)
    if q is not None:
        try:
            q.put_nowait(message)
        except asyncio.QueueFull:
            logger.warning(
                "[MediaQueue] Queue full for session %s — dropping message type=%s",
                session_id[:8], message.get("type", "?"),
            )


async def drain_loop(
    session_id: str,
    send_fn,
    gate: asyncio.Event | None = None,
) -> None:
    """
    Drain the session queue and forward each message via send_fn.

    Runs until the session queue is destroyed (receives sentinel None).

    Args:
        session_id: The session whose queue to drain.
        send_fn: An async callable that accepts a dict and sends it to the client.
                 Typically: ws.send_json
        gate: Optional asyncio.Event. When provided the loop waits for the event
              to be set before draining any messages. Use this to guarantee that
              tool_call / tool_result frames (delivered via the ADK event stream)
              are sent to the client BEFORE illustration / accessibility_text /
              story_choices / quiz_data from the media queue — even though the
              tools complete and push their side-effects before the ADK stream
              delivers the corresponding function-call events.
              The gate is set by either:
              (a) downstream_loop after it sends tool_result:generate_story, or
              (b) story_tool.py via signal_story_ready() after generate_story completes.
              A 30-second timeout prevents the drain loop from hanging if neither fires.
    """
    if gate is not None:
        try:
            await asyncio.wait_for(gate.wait(), timeout=30.0)
        except asyncio.TimeoutError:
            pass  # Proceed anyway — better to send out-of-order than not at all

    q = _queues.get(session_id)
    if q is None:
        return

    consecutive_failures = 0
    _MAX_CONSECUTIVE_FAILURES = 5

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
            consecutive_failures = 0  # reset on success
        except Exception as e:
            consecutive_failures += 1
            logger.warning(
                "[MediaQueue] Failed to send media message (attempt %d/%d): %s",
                consecutive_failures, _MAX_CONSECUTIVE_FAILURES, e,
            )
            if consecutive_failures >= _MAX_CONSECUTIVE_FAILURES:
                logger.error(
                    "[MediaQueue] %d consecutive send failures — WebSocket likely dead, "
                    "stopping drain loop for session %s",
                    consecutive_failures, session_id[:8],
                )
                break
