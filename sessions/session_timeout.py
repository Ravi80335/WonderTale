"""
WonderTale — Session Timeout Helper

Provides a shared constant and a reusable timeout task factory used by both
text.py and audio.py to enforce a maximum session wall-clock duration.

Design:
  - A single coroutine (session_timeout_task) runs concurrently with the main
    session loop. When it fires it attempts to notify the client, then signals
    the session to stop by setting a shared asyncio.Event OR by calling a
    provided "kill" callable (e.g. live_queue.close for audio, ws.close for text).
  - It is started as an asyncio.Task at the top of each session handler alongside
    the other background tasks, and cancelled in the finally block if the session
    ends naturally before the timeout fires.
"""

import asyncio
import logging

logger = logging.getLogger(__name__)

# Hard wall-clock limit per WebSocket session.
# Gemini Live API tokens are valid for ~2 hours, but we cap at 10 minutes
# so API slots are freed and the backend stays responsive.
SESSION_TIMEOUT_SECONDS: int = 600  # 10 minutes

SESSION_TIMEOUT_MESSAGE: dict = {
    "type": "session_timeout",
    "message": (
        "Your story session has ended after 10 minutes. "
        "Start a new session to continue the adventure!"
    ),
}


async def session_timeout_task(
    send_fn,
    kill_fn,
    user_id: str,
    timeout: int = SESSION_TIMEOUT_SECONDS,
) -> None:
    """
    Sleep for `timeout` seconds, then gracefully terminate the session.

    Args:
        send_fn: Async callable that sends a dict to the client (ws.send_json).
        kill_fn: Async (or sync) callable that signals the session to end.
                 • Text mode:  ws.close()      — causes ws.receive() to raise
                 • Audio mode: live_queue.close() — ends run_live() iteration
        user_id: Used only for logging.
        timeout: Override for testing (pass a small number).
    """
    try:
        await asyncio.sleep(timeout)
    except asyncio.CancelledError:
        # Session ended naturally before the timeout fired — normal path.
        return

    logger.info(
        "Session timeout reached [user=%s timeout=%ds]", user_id[:8], timeout
    )

    # Notify the client first so the UI can show a graceful message.
    try:
        await send_fn(SESSION_TIMEOUT_MESSAGE)
    except Exception as e:
        logger.debug("session_timeout notify failed (client may already be gone): %s", e)

    # Now signal the session machinery to stop.
    try:
        if asyncio.iscoroutinefunction(kill_fn):
            await kill_fn()
        else:
            kill_fn()
    except Exception as e:
        logger.debug("session_timeout kill_fn failed: %s", e)
