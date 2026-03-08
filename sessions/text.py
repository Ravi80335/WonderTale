"""
WonderTale — Text Mode Session

Handles run_async() per-message loop via gemini-2.5-flash.
Active when AUDIO_MODE=false (debug/development mode).

StreamingMode.SSE is passed to run_async() so ADK calls Gemini with stream=True.
This yields real partial=True chunk events followed by one final non-partial event
that is a full duplicate of all chunks. We:
  - Forward partial=True events as streaming chunks
  - Skip text on the non-partial event (it's a duplicate)
  - Use is_final_response() on that same non-partial event to send turn_complete

Event stream emitted to client:
  {"type": "thinking"}                                       — processing started
  {"type": "tool_call",   "name": "<tool>"}                 — agent calling a tool
  {"type": "tool_result", "name": "<tool>"}                 — tool returned, synthesizing
  {"type": "transcription", "text": "...", "partial": true} — real streaming chunk
  {"type": "turn_complete"}                                  — agent turn finished
  {"type": "error", "message": "..."}                       — error
  {"type": "illustration", ...}                             — Phase 3: story illustration
  {"type": "accessibility_text", ...}                       — Phase 3: formatted segment
  {"type": "session_timeout"}                               — session ended after 10 min

Phase 3 additions:
- Registers a per-session media queue for illustration + accessibility messages.
- Sets current_session_id context var so tool functions can find the queue.
- Runs a background drain_loop task that forwards media messages to the client.

Hardening (Phase 6):
- 10-minute wall-clock session timeout via session_timeout_task.
- 120-second per-turn LLM timeout (hung Gemini call doesn't lock the session).
- 90-second ws.receive() silence timeout (catches silent TCP disconnects).
- drain_loop: breaks on repeated send failures + bounded queue size.
"""

import asyncio
import json
import logging
import traceback
import uuid
from datetime import datetime, timezone
from json import dumps as _json_dumps

from fastapi import WebSocket, WebSocketDisconnect
from google.adk.agents import RunConfig
from google.adk.agents.run_config import StreamingMode
from google.genai import types

from core import text_runner
from db import get_db
from sessions.context import current_session_id
from sessions.helpers import apply_profile
from sessions.media_queue import create_queue, destroy_queue, drain_loop
from sessions.session_timeout import SESSION_TIMEOUT_SECONDS, session_timeout_task
from subscriptions.models import TIER_CONFIG, SubscriptionTier
from subscriptions.service import SubscriptionService

logger = logging.getLogger(__name__)

_SSE_RUN_CONFIG = RunConfig(streaming_mode=StreamingMode.SSE)

# Per-turn LLM timeout: if a single run_async() call takes longer than this
# the turn is abandoned and the client receives an error. The session continues.
_TURN_TIMEOUT_SECONDS = 120

# Silence timeout on ws.receive(): if the client sends nothing for this long
# we assume the TCP connection died silently and end the session.
_RECV_SILENCE_TIMEOUT = 90


async def _stream_to_client(ws: WebSocket, user_id: str, session_id: str, content: types.Content) -> None:
    """Run run_async() with SSE streaming and forward events to the client."""
    logger.debug("Streaming to client [user=%s session=%s]", user_id[:8], session_id[:8])
    await ws.send_json({"type": "thinking"})

    # SSE mode (with PROGRESSIVE_SSE_STREAMING) emits function_call events on
    # BOTH the streaming partial event AND the final non-partial event, each with
    # a different `fc.id`.  Dedup by name+args so the client sees each call once
    # regardless of how many event copies ADK produces.
    seen_tool_calls: set[str] = set()

    async for event in text_runner.run_async(
        user_id=user_id,
        session_id=session_id,
        new_message=content,
        run_config=_SSE_RUN_CONFIG,
    ):
        # ── Tool calls ────────────────────────────────────────────────
        for fc in event.get_function_calls():
            dedup_key = f"{fc.name}|{_json_dumps(fc.args, sort_keys=True) if fc.args else ''}"
            if dedup_key in seen_tool_calls:
                continue
            seen_tool_calls.add(dedup_key)
            logger.info("Tool call: %s", fc.name)
            await ws.send_json({"type": "tool_call", "name": fc.name})

        # ── Tool responses ────────────────────────────────────────────
        for fr in event.get_function_responses():
            logger.info("Tool result: %s", fr.name)
            await ws.send_json({"type": "tool_result", "name": fr.name})

        # ── Text content ──────────────────────────────────────────────
        if event.content and event.content.parts:
            for part in event.content.parts:
                if part.text:
                    if event.partial:
                        # Real streaming chunk — forward to client
                        await ws.send_json({
                            "type": "transcription",
                            "text": part.text,
                            "partial": True,
                        })
                    # Non-partial text is the aggregated duplicate of all chunks — skip it.
                    # turn_complete is sent below via is_final_response().

        # ── Turn complete ─────────────────────────────────────────────
        if event.is_final_response():
            await ws.send_json({"type": "turn_complete"})


async def text_mode_session(ws: WebSocket, user_id: str, session) -> None:
    """Per-message text session via gemini-2.5-flash (debug mode)."""
    logger.info("Text session started [user=%s session=%s]", user_id[:8], session.id[:8])
    # Phase 3: Set session context and create media queue
    from sessions.context import current_user_id, current_chapter_tracker
    current_session_id.set(session.id)
    current_user_id.set(user_id)
    current_chapter_tracker.set({"count": 0, "max_chapters": 3})  # reset per session
    create_queue(session.id)

    # Phase 3: Background drain task for illustration/accessibility messages
    media_task = asyncio.create_task(
        drain_loop(session.id, ws.send_json)
    )

    # ── Session timeout task ───────────────────────────────────────────────────
    # Fires after SESSION_TIMEOUT_SECONDS; sends session_timeout to client and
    # closes the WebSocket (which causes ws.receive() below to raise, ending the loop).
    timeout_task = asyncio.create_task(
        session_timeout_task(
            send_fn=ws.send_json,
            kill_fn=ws.close,
            user_id=user_id,
        )
    )

    try:
        while True:
            # ── Silence timeout on receive ─────────────────────────────
            # If the client disappears without a TCP close (e.g. phone goes to sleep,
            # network drops) ws.receive() will hang forever. Cap it so the session
            # can eventually self-clean.
            try:
                data = await asyncio.wait_for(ws.receive(), timeout=_RECV_SILENCE_TIMEOUT)
            except asyncio.TimeoutError:
                # No message in _RECV_SILENCE_TIMEOUT seconds.
                # Check if the WS is still alive by sending a lightweight ping.
                try:
                    await ws.send_json({"type": "ping"})
                    # If the send succeeded, the client is probably still there
                    # (just silent). Continue waiting.
                    continue
                except Exception:
                    logger.info(
                        "Silence timeout: client unreachable [user=%s] — ending session",
                        user_id[:8],
                    )
                    break

            if data.get("type") == "websocket.disconnect":
                break

            if "text" not in data:
                continue

            msg = json.loads(data["text"])
            msg_type = msg.get("type")

            if msg_type == "profile":
                logger.info("Profile received [user=%s]", user_id[:8])

                # ── Early limit check ─────────────────────────────────────────
                # Check daily story limit BEFORE starting any LLM calls so that
                # we don't waste API budget on research + story generation when
                # the user is already at their daily cap.
                _limit_hit = False
                is_resume = bool(msg.get("is_resume"))
                try:
                    if not is_resume:
                        async with get_db() as sub_db:
                            sub = await SubscriptionService.get_or_create_trial(sub_db, user_id)
                            if sub is not None:
                                tier = SubscriptionTier(sub.tier)
                                max_stories = TIER_CONFIG[tier]["max_stories_per_day"]
                                # Reset check: if it's a new UTC day the counter would
                                # be reset by check_and_consume_story — treat as available.
                                now = datetime.now(timezone.utc)
                                reset_at = sub.stories_reset_at.replace(tzinfo=timezone.utc)
                                already_reset = now.date() > reset_at.date()
                                if not already_reset and sub.stories_used_today >= max_stories:
                                    logger.info(
                                        "Early limit check: daily story limit reached [user=%s used=%d max=%d]",
                                        user_id[:8], sub.stories_used_today, max_stories,
                                    )
                                    await ws.send_json({
                                        "type": "limit_reached",
                                        "limit_type": "stories",
                                        "message": "You've reached your daily story limit. Come back tomorrow!",
                                    })
                                    _limit_hit = True
                    else:
                        logger.info(
                            "Skipping daily story pre-check for resumed text continuation [user=%s]",
                            user_id[:8],
                        )
                except Exception as e:
                    logger.warning("Early limit pre-check failed (non-fatal): %s", e)

                if _limit_hit:
                    # End the session immediately — no point holding an API slot
                    # or letting the LLM greet the child when no stories remain.
                    logger.info("Ending session due to story limit [user=%s]", user_id[:8])
                    break

                profile_content = apply_profile(session, msg, live_queue=None)
                if profile_content:
                    try:
                        await asyncio.wait_for(
                            _stream_to_client(ws, user_id, session.id, profile_content),
                            timeout=_TURN_TIMEOUT_SECONDS,
                        )
                    except asyncio.TimeoutError:
                        logger.warning(
                            "Profile greeting LLM timeout after %ds [user=%s]",
                            _TURN_TIMEOUT_SECONDS, user_id[:8],
                        )
                        await ws.send_json({
                            "type": "error",
                            "message": "Response timed out — please try again.",
                        })
                    except Exception as e:
                        logger.error("Profile greeting error: %s\n%s", e, traceback.format_exc())
                continue

            if msg_type == "story_resume":
                # Restore chapter tracker from a replayed (completed) story so the
                # next generate_story call correctly continues the existing story
                # rather than starting a brand-new one.
                try:
                    chapters_done  = int(msg.get("chapters_done", 1))
                    story_id_str   = msg.get("story_id")
                    total_segs     = int(msg.get("total_segments", 0))
                    tracker = current_chapter_tracker.get()
                    if tracker is not None:
                        tracker["count"]          = chapters_done
                        tracker["story_id"]       = uuid.UUID(story_id_str) if story_id_str else None
                        tracker["total_segments"] = total_segs
                    logger.info(
                        "Story resume context applied [story=%s chapters=%d segs=%d]",
                        story_id_str, chapters_done, total_segs,
                    )
                except Exception as e:
                    logger.error("story_resume parse error: %s", e)
                continue

            if msg_type != "text":
                logger.warning("Unknown message type ignored: %s", msg_type)
                continue

            text_body = msg.get("text", "").strip()
            if not text_body:
                logger.warning("Empty text message ignored")
                continue

            logger.info("Text message [user=%s]: %r", user_id[:8], text_body[:80])
            content = types.Content(
                role="user",
                parts=[types.Part(text=text_body)],
            )

            try:
                await asyncio.wait_for(
                    _stream_to_client(ws, user_id, session.id, content),
                    timeout=_TURN_TIMEOUT_SECONDS,
                )
            except asyncio.TimeoutError:
                logger.warning(
                    "LLM turn timeout after %ds [user=%s]",
                    _TURN_TIMEOUT_SECONDS, user_id[:8],
                )
                try:
                    await ws.send_json({
                        "type": "error",
                        "message": "Response timed out — please try again.",
                    })
                    await ws.close(code=1011, reason="Timeout")
                except Exception:
                    pass
            except Exception as e:
                logger.error("run_async error: %s\n%s", e, traceback.format_exc())
                try:
                    await ws.send_json({"type": "error", "message": str(e)})
                    await ws.close(code=1011, reason="Internal Error")
                except Exception:
                    pass

    except WebSocketDisconnect:
        logger.info("Client disconnected [user=%s]", user_id[:8])
    except Exception as e:
        logger.error("Session error [user=%s]: %s\n%s", user_id[:8], e, traceback.format_exc())
    finally:
        # Cancel the timeout task if the session ended naturally before the timer fired.
        timeout_task.cancel()
        try:
            await timeout_task
        except asyncio.CancelledError:
            pass

        destroy_queue(session.id)
        media_task.cancel()
        try:
            await media_task
        except asyncio.CancelledError:
            pass
        logger.info("Text session ended [user=%s session=%s]", user_id[:8], session.id[:8])
