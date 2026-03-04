"""
WonderTale — Audio Mode Session

Handles run_live() bidi streaming via the Gemini Live API (native audio).
Active when AUDIO_MODE=true.

Phase 3 additions:
- Registers a per-session media queue for illustration + accessibility messages.
- Sets current_session_id context var so tool functions can find the queue.
- Runs a third drain_loop coroutine that forwards media messages to the client.
"""

import asyncio
import json
import logging
import traceback
import uuid

from fastapi import WebSocket, WebSocketDisconnect
from google.adk.agents import RunConfig
from google.adk.agents.live_request_queue import LiveRequestQueue
from google.genai import types

from core import RUN_CONFIG
from core import audio_runner
from sessions.context import current_session_id
from sessions.helpers import apply_profile
from sessions.media_queue import create_queue, destroy_queue, drain_loop

logger = logging.getLogger(__name__)


async def audio_mode_session(
    ws: WebSocket,
    user_id: str,
    session,
    resume_token: str | None,
) -> None:
    """Bidi streaming session via Gemini Live API (native audio)."""
    # Phase 3: Set session context and create media queue
    from sessions.context import current_user_id, current_chapter_tracker
    current_session_id.set(session.id)
    current_user_id.set(user_id)
    current_chapter_tracker.set({"count": 0, "max_chapters": 3})  # reset per session
    create_queue(session.id)

    run_config = RUN_CONFIG
    if resume_token:
        run_config = RunConfig(
            response_modalities=RUN_CONFIG.response_modalities,
            speech_config=RUN_CONFIG.speech_config,
            streaming_mode=RUN_CONFIG.streaming_mode,
            context_window_compression=RUN_CONFIG.context_window_compression,
            session_resumption=types.SessionResumptionConfig(
                handle=resume_token,
            ),
        )
        logger.info("Resuming audio session [token=%s...]", resume_token[:20])

    live_queue = LiveRequestQueue()

    async def upstream_loop():
        """Client → LiveRequestQueue (audio + text + profile)."""
        try:
            while True:
                data = await ws.receive()

                if data.get("type") == "websocket.disconnect":
                    break

                if "bytes" in data:
                    audio_blob = types.Blob(
                        mime_type="audio/pcm;rate=16000",
                        data=data["bytes"],
                    )
                    live_queue.send_realtime(audio_blob)

                elif "text" in data:
                    msg = json.loads(data["text"])
                    msg_type = msg.get("type")

                    if msg_type == "text":
                        content = types.Content(
                            role="user",
                            parts=[types.Part(text=msg["text"])],
                        )
                        live_queue.send_content(content)

                    elif msg_type == "profile":
                        apply_profile(session, msg, live_queue)

                    elif msg_type == "story_resume":
                        # Restore chapter tracker for continuation from replay mode.
                        # The tracker is a mutable dict stored in a ContextVar;
                        # we mutate it in-place so the downstream tool calls see it.
                        try:
                            from sessions.context import current_chapter_tracker
                            chapters_done = int(msg.get("chapters_done", 1))
                            story_id_str  = msg.get("story_id")
                            total_segs    = int(msg.get("total_segments", 0))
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

        except WebSocketDisconnect:
            logger.info("Client disconnected (upstream)")
        except Exception as e:
            logger.error("Upstream error: %s\n%s", e, traceback.format_exc())
        finally:
            live_queue.close()

    async def downstream_loop():
        """ADK Runner events → Client WebSocket."""
        try:
            async for event in audio_runner.run_live(
                user_id=user_id,
                session_id=session.id,
                live_request_queue=live_queue,
                run_config=run_config,
            ):
                if event.content and event.content.parts:
                    for part in event.content.parts:
                        if (
                            part.inline_data
                            and part.inline_data.data
                            and part.inline_data.mime_type
                            and "audio" in part.inline_data.mime_type
                        ):
                            await ws.send_bytes(part.inline_data.data)

                        elif part.text:
                            await ws.send_json({
                                "type": "transcription",
                                "text": part.text,
                            })

                if event.is_final_response():
                    await ws.send_json({"type": "turn_complete"})

                if event.interrupted:
                    await ws.send_json({"type": "interrupted"})

                if event.live_session_resumption_update:
                    update = event.live_session_resumption_update
                    if update.new_handle:
                        await ws.send_json({
                            "type": "session_resumption",
                            "token": update.new_handle,
                        })

        except WebSocketDisconnect:
            logger.info("Client disconnected (downstream)")
        except Exception as e:
            logger.error("Downstream error: %s\n%s", e, traceback.format_exc())
            try:
                await ws.send_json({"type": "error", "message": str(e)})
            except Exception:
                pass

    try:
        upstream_task = asyncio.create_task(upstream_loop())
        downstream_task = asyncio.create_task(downstream_loop())
        # Phase 3: drain illustration/accessibility messages to client
        media_task = asyncio.create_task(
            drain_loop(session.id, ws.send_json)
        )

        _done, pending = await asyncio.wait(
            [upstream_task, downstream_task, media_task],
            return_when=asyncio.FIRST_COMPLETED,
        )

        for task in pending:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass

    except Exception as e:
        logger.error("Session error: %s\n%s", e, traceback.format_exc())
    finally:
        live_queue.close()
        destroy_queue(session.id)
        logger.info("Audio session ended [session_id=%s]", session.id)
