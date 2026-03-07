"""
WonderTale — Audio Mode Session

Handles run_live() bidi streaming via the Gemini Live API (native audio).
Active when AUDIO_MODE=true.

Four concurrent tasks per connection:
  upstream_loop   — client audio/text/profile → LiveRequestQueue
  downstream_loop — ADK run_live() events → client WebSocket
  drain_loop      — per-session asyncio.Queue → client (illustrations, text, choices, quiz)
  timeout_task    — fires after SESSION_TIMEOUT_SECONDS; closes live_queue cleanly

downstream_loop emits these message types to the client:
  Binary              — raw PCM audio (24 kHz, 16-bit, mono)
  {type:"user_transcription"} — child's speech → text (input_audio_transcription, finished only)
  {type:"transcription"}  — agent speech → text (output_audio_transcription, finished only)
  {type:"tool_call"}      — agent started calling a tool (triggers loading state in UI)
  {type:"tool_result"}    — tool returned (needed for CONNECTING→ACTIVE transition)
  {type:"turn_complete"}  — agent turn finished
  {type:"interrupted"}    — barge-in detected; client should stop audio rendering
  {type:"session_resumption"} — new resumption handle to persist
  {type:"session_timeout"}   — session ended after 10 minutes
  {type:"error"}          — fatal downstream error
"""

import asyncio
import json
import logging
import traceback
import uuid

from datetime import datetime, timezone

from fastapi import WebSocket, WebSocketDisconnect
from google.adk.agents import RunConfig
from google.adk.agents.live_request_queue import LiveRequestQueue
from google.genai import types

from core import RUN_CONFIG
from core import audio_runner
from db import get_db, crud
from sessions.context import current_session_id
from sessions.helpers import apply_profile
from sessions.media_queue import create_queue, destroy_queue, drain_loop
from sessions.session_timeout import SESSION_TIMEOUT_SECONDS, session_timeout_task
from subscriptions.models import TIER_CONFIG, SubscriptionTier
from subscriptions.service import SubscriptionService

# Silence timeout for upstream ws.receive() in audio mode.
# Audio sessions have natural quiet periods so we use a longer window than text mode.
# After this duration with no client message we log a warning but do NOT disconnect —
# the downstream_loop / timeout_task handle the actual session lifecycle.
_UPSTREAM_RECV_SILENCE_TIMEOUT = 120  # seconds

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
        # Rebuild RunConfig with the resume handle, copying all fields from RUN_CONFIG
        # so transcription and affective-dialog settings are preserved on resume.
        run_config = RunConfig(
            response_modalities=RUN_CONFIG.response_modalities,
            speech_config=RUN_CONFIG.speech_config,
            streaming_mode=RUN_CONFIG.streaming_mode,
            input_audio_transcription=types.AudioTranscriptionConfig(),
            output_audio_transcription=types.AudioTranscriptionConfig(),
            enable_affective_dialog=True,
            context_window_compression=RUN_CONFIG.context_window_compression,
            session_resumption=types.SessionResumptionConfig(
                handle=resume_token,
            ),
        )
        logger.info("Resuming audio session [token=%s...]", resume_token[:20])

    live_queue = LiveRequestQueue()

    # Gate that drain_loop waits on before sending media messages.
    # Set by downstream_loop after tool_result:generate_story is sent to the client,
    # guaranteeing tool_call/tool_result frames arrive at the frontend before
    # illustration / accessibility_text / story_choices / quiz_data.
    story_ready_event = asyncio.Event()

    # State for verbal choice injection at chapter boundaries.
    # After each chapter narration ends (is_final_response fires post-generate_story),
    # the next user_transcription is injected as "STORY_CHOICE: <text>" so the model
    # calls generate_story immediately without entering teacher mode.
    # Cleared on: injection fire, interrupted, new generate_story tool_call.
    choice_state = {
        "chapter_done_pending_final": False,  # generate_story returned; awaiting is_final_response
        "injection_enabled": False,           # is_final_response fired; ready to inject next speech
    }

    async def upstream_loop():
        """Client → LiveRequestQueue (audio + text + profile)."""
        try:
            while True:
                # ── Silence guard ─────────────────────────────────────────────
                # ws.receive() can hang indefinitely when a TCP connection dies
                # silently (phone screen off, network drop, etc.). We cap it so
                # the coroutine doesn't leak. We do NOT close the session here —
                # just log a warning and keep waiting. The timeout_task and
                # downstream_loop handle the actual session lifecycle.
                try:
                    data = await asyncio.wait_for(
                        ws.receive(), timeout=_UPSTREAM_RECV_SILENCE_TIMEOUT
                    )
                except asyncio.TimeoutError:
                    logger.debug(
                        "Upstream silence (%ds) — client quiet but still connected [user=%s]",
                        _UPSTREAM_RECV_SILENCE_TIMEOUT, user_id[:8],
                    )
                    # In audio mode this is normal (child is listening). Continue.
                    continue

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
                        # ── Early limit check ───────────────────────────────────
                        # Check the daily story limit before the LLM greets the
                        # child, so the client is notified immediately rather than
                        # after research + story generation API calls are spent.
                        _limit_hit = False
                        try:
                            async with get_db() as sub_db:
                                sub = await SubscriptionService.get_or_create_trial(sub_db, user_id)
                                if sub is not None:
                                    tier = SubscriptionTier(sub.tier)
                                    max_stories = TIER_CONFIG[tier]["max_stories_per_day"]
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
                        except Exception as e:
                            logger.warning("Early limit pre-check failed (non-fatal): %s", e)

                        if _limit_hit:
                            # Close the Gemini Live stream — this ends run_live() iteration,
                            # causing downstream_loop to finish → asyncio.wait fires → all
                            # remaining tasks are cancelled and the session tears down.
                            logger.info("Ending audio session due to story limit [user=%s]", user_id[:8])
                            live_queue.close()
                            break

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

                            # Fix 1: Unblock drain_loop immediately for continuation sessions.
                            # Each new WebSocket connection resets story_ready_event to unset,
                            # but for chapters_done >= 1 the drain gate was already open in the
                            # previous session — accessibility_text/illustration messages must
                            # flow through as soon as generate_story completes, without waiting
                            # for the BIDI tool_result event (which arrives ~13 s late).
                            if chapters_done >= 1:
                                story_ready_event.set()

                            # Fix 2: Re-inject research facts into the agent's context window.
                            # After session resume + context-window compression the model may no
                            # longer have the original research_topic result. Without these facts
                            # it responds with excitement but cannot form a generate_story call.
                            if story_id_str and chapters_done >= 1:
                                try:
                                    async with get_db() as res_db:
                                        if res_db is not None:
                                            story = await crud.get_story(res_db, uuid.UUID(story_id_str))
                                            if story and story.research and story.research.facts:
                                                facts_lines = "\n".join(
                                                    f"- {f}" for f in story.research.facts
                                                )
                                                topic = story.research.topic or story.title
                                                injection = (
                                                    f"[SYSTEM CONTEXT — do not speak this aloud]\n"
                                                    f"Resuming a story you already started. "
                                                    f"Research topic: {topic}\n"
                                                    f"Research facts you gathered earlier:\n"
                                                    f"{facts_lines}\n"
                                                    f"Use these SAME facts when calling "
                                                    f"generate_story for the next chapter."
                                                )
                                                live_queue.send_content(
                                                    types.Content(
                                                        role="user",
                                                        parts=[types.Part(text=injection)],
                                                    )
                                                )
                                                logger.info(
                                                    "Re-injected %d research facts for story=%s",
                                                    len(story.research.facts), story_id_str[:8],
                                                )
                                except Exception as re_err:
                                    logger.warning(
                                        "Research re-injection failed (non-fatal): %s", re_err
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
        """ADK Runner events → Client WebSocket.

        Handles all event types from run_live():
        - Audio inline data  → binary WebSocket frame (PCM 24 kHz)
        - output_transcription (finished=True) → {type:"transcription"} JSON
        - get_function_calls() → {type:"tool_call"} JSON (deduped per turn)
        - get_function_responses() → {type:"tool_result"} JSON
        - is_final_response() → {type:"turn_complete"} JSON
        - interrupted → {type:"interrupted"} JSON
        - live_session_resumption_update → {type:"session_resumption"} JSON
        """
        # Track active tool calls within a turn to avoid duplicate signals.
        # Cleared on turn_complete and interrupted.
        seen_tool_calls: set[str] = set()
        # Guards for text-injection: once research_topic has been called we stop
        # injecting, and we only ever inject once (first finished transcription).
        research_started = False
        topic_text_injected = False

        try:
            async for event in audio_runner.run_live(
                user_id=user_id,
                session_id=session.id,
                live_request_queue=live_queue,
                run_config=run_config,
            ):
                # ── Audio data ────────────────────────────────────────────────
                if event.content and event.content.parts:
                    for part in event.content.parts:
                        if (
                            part.inline_data
                            and part.inline_data.data
                            and part.inline_data.mime_type
                            and "audio" in part.inline_data.mime_type
                        ):
                            await ws.send_bytes(part.inline_data.data)

                # ── Input transcription (user speech → text) ─────────────────
                # Gemini Live produces these when input_audio_transcription is set.
                # Forwarding to the client lets the UI show what the child said.
                if event.input_transcription:
                    if event.input_transcription.finished and event.input_transcription.text:
                        text = event.input_transcription.text.strip()
                        logger.debug("User said: %s", text)
                        await ws.send_json({
                            "type": "user_transcription",
                            "text": text,
                        })
                        # Text-injection: if the child has spoken but research hasn't
                        # started yet, reinforce the topic as a text turn.
                        # The native audio model is unreliable at triggering function
                        # calls from audio alone — a matching text turn ensures the
                        # text-based function-calling path fires immediately.
                        # Guard: inject once only (topic_text_injected) and stop once
                        # research_topic has been called (research_started).
                        if not research_started and not topic_text_injected and text:
                            topic_text_injected = True
                            logger.debug("Injecting text turn for topic: %s", text)
                            live_queue.send_content(
                                types.Content(
                                    role="user",
                                    parts=[types.Part(text=f"Tell me a story about {text}")],
                                )
                            )
                        elif research_started and choice_state["injection_enabled"] and text:
                            # Chapter boundary: narration + wonder question finished.
                            # Inject the verbal response as STORY_CHOICE so the model
                            # calls generate_story immediately rather than entering teacher mode.
                            choice_state["injection_enabled"] = False
                            logger.info("Verbal choice injection at chapter boundary: %s", text)
                            live_queue.send_content(
                                types.Content(
                                    role="user",
                                    parts=[types.Part(text=f"STORY_CHOICE: {text}")],
                                )
                            )

                # ── Output transcription (agent speech → text) ────────────────
                # Only emit the *finished* transcription (not intermediate partials)
                # so the client accumulates one clean sentence per utterance rather
                # than a sequence of progressive rewrites.
                if event.output_transcription:
                    if event.output_transcription.finished and event.output_transcription.text:
                        await ws.send_json({
                            "type": "transcription",
                            "text": event.output_transcription.text.strip(),
                        })

                # ── Tool calls ────────────────────────────────────────────────
                # Needed so the frontend can:
                #   1. Show the loading crystal while research/story are running
                #   2. Transition from CONNECTING → ACTIVE when research_topic returns
                for fc in event.get_function_calls():
                    _fc_name: str = fc.name or ""
                    if _fc_name and _fc_name not in seen_tool_calls:
                        seen_tool_calls.add(_fc_name)
                        logger.info("Audio tool call: %s", _fc_name)
                        await ws.send_json({"type": "tool_call", "name": _fc_name})
                        if _fc_name == "research_topic":
                            research_started = True  # Stop text injection
                        elif _fc_name == "generate_story":
                            # New chapter starting — disable injection until this chapter ends
                            choice_state["chapter_done_pending_final"] = False
                            choice_state["injection_enabled"] = False
                            if not research_started:
                                logger.warning(
                                    "generate_story called without research_topic — "
                                    "model skipped research (prompt instruction not followed)"
                                )

                # ── Tool responses ────────────────────────────────────────────
                for fr in event.get_function_responses():
                    _fr_name: str = fr.name or ""
                    if _fr_name:
                        seen_tool_calls.discard(_fr_name)
                    logger.info("Audio tool result: %s", _fr_name)
                    await ws.send_json({"type": "tool_result", "name": _fr_name})
                    # Unblock drain_loop once generate_story result is confirmed sent.
                    # This ensures illustration/accessibility_text/choices/quiz arrive
                    # at the client AFTER the tool_call/tool_result ordering is complete.
                    if _fr_name == "generate_story":
                        story_ready_event.set()
                        # Mark that a chapter just completed — arm the injection gate.
                        # injection_enabled is set True by is_final_response() below once
                        # the model finishes narrating and asking its wonder question.
                        choice_state["chapter_done_pending_final"] = True
                        choice_state["injection_enabled"] = False

                # ── Turn complete ─────────────────────────────────────────────
                if event.is_final_response():
                    seen_tool_calls.clear()
                    # await ws.send_json({"type": "turn_complete"})  # disabled — frontend UX test
                    # If a chapter just finished narrating (wonder question included),
                    # enable verbal choice injection for the child's next utterance.
                    if choice_state["chapter_done_pending_final"]:
                        choice_state["chapter_done_pending_final"] = False
                        choice_state["injection_enabled"] = True
                        logger.debug("Chapter boundary reached — verbal STORY_CHOICE injection armed")

                # ── Barge-in / interrupted ────────────────────────────────────
                if event.interrupted:
                    seen_tool_calls.clear()
                    # Barge-in during narration: cancel chapter boundary detection so
                    # we don't inject STORY_CHOICE for a mid-chapter question.
                    choice_state["chapter_done_pending_final"] = False
                    choice_state["injection_enabled"] = False
                    await ws.send_json({"type": "interrupted"})

                # ── Session resumption handle ─────────────────────────────────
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
                await ws.close(code=1011, reason="Internal Error")
            except Exception:
                pass
        finally:
            # Always unblock drain_loop so it doesn't hang on error or disconnect.
            story_ready_event.set()

    try:
        upstream_task = asyncio.create_task(upstream_loop())
        downstream_task = asyncio.create_task(downstream_loop())
        # Phase 3: drain illustration/accessibility messages to client.
        # gate=story_ready_event ensures media messages are sent AFTER
        # tool_call/tool_result frames so the frontend state machine sees
        # correct ordering regardless of ADK stream delivery timing.
        media_task = asyncio.create_task(
            drain_loop(session.id, ws.send_json, gate=story_ready_event)
        )
        # 10-minute wall-clock session limit.
        # kill_fn=live_queue.close ends the Gemini Live stream gracefully, which
        # causes downstream_loop's run_live() iteration to finish → FIRST_COMPLETED
        # fires → all remaining tasks are cancelled.
        _timeout_task = asyncio.create_task(
            session_timeout_task(
                send_fn=ws.send_json,
                kill_fn=live_queue.close,
                user_id=user_id,
            )
        )

        _done, pending = await asyncio.wait(
            [upstream_task, downstream_task, media_task, _timeout_task],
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
        # Idempotent — safe to call even if timeout_task already closed it.
        live_queue.close()
        destroy_queue(session.id)
        logger.info("Audio session ended [session_id=%s user=%s]", session.id, user_id[:8])
