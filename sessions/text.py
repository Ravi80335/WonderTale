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

Phase 3 additions:
- Registers a per-session media queue for illustration + accessibility messages.
- Sets current_session_id context var so tool functions can find the queue.
- Runs a background drain_loop task that forwards media messages to the client.
"""

import asyncio
import json
import logging
import traceback
import uuid
from json import dumps as _json_dumps

from fastapi import WebSocket, WebSocketDisconnect
from google.adk.agents import RunConfig
from google.adk.agents.run_config import StreamingMode
from google.genai import types

from core import text_runner
from sessions.context import current_session_id
from sessions.helpers import apply_profile
from sessions.media_queue import create_queue, destroy_queue, drain_loop

logger = logging.getLogger(__name__)

_SSE_RUN_CONFIG = RunConfig(streaming_mode=StreamingMode.SSE)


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
            pass  # await ws.send_json({"type": "turn_complete"})  # disabled — frontend UX test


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

    try:
        while True:
            data = await ws.receive()

            if data.get("type") == "websocket.disconnect":
                break

            if "text" not in data:
                continue

            msg = json.loads(data["text"])
            msg_type = msg.get("type")

            if msg_type == "profile":
                logger.info("Profile received [user=%s]", user_id[:8])
                profile_content = apply_profile(session, msg, live_queue=None)
                if profile_content:
                    try:
                        await _stream_to_client(ws, user_id, session.id, profile_content)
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
                await _stream_to_client(ws, user_id, session.id, content)
            except Exception as e:
                logger.error("run_async error: %s\n%s", e, traceback.format_exc())
                await ws.send_json({"type": "error", "message": str(e)})

    except WebSocketDisconnect:
        logger.info("Client disconnected [user=%s]", user_id[:8])
    except Exception as e:
        logger.error("Session error [user=%s]: %s\n%s", user_id[:8], e, traceback.format_exc())
    finally:
        destroy_queue(session.id)
        media_task.cancel()
        try:
            await media_task
        except asyncio.CancelledError:
            pass
        logger.info("Text session ended [user=%s session=%s]", user_id[:8], session.id[:8])
