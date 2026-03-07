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
from google.adk.agents.live_request_queue import LiveRequestQueue
from google.genai import types

from core import RUN_CONFIG
from core import audio_runner
from db import get_db, crud
from sessions.context import current_session_id
from sessions.helpers import apply_profile
from sessions.media_queue import create_queue, destroy_queue, drain_loop, register_gate, unregister_gate
from sessions.session_timeout import SESSION_TIMEOUT_SECONDS, session_timeout_task
from subscriptions.models import TIER_CONFIG, SubscriptionTier
from subscriptions.service import SubscriptionService

# Silence timeout for upstream ws.receive() in audio mode.
# Audio sessions have natural quiet periods so we use a longer window than text mode.
# After this duration with no client message we log a warning but do NOT disconnect —
# the downstream_loop / timeout_task handle the actual session lifecycle.
_UPSTREAM_RECV_SILENCE_TIMEOUT = 120  # seconds

logger = logging.getLogger(__name__)


def _normalize_utterance(text: str) -> str:
    """Collapse whitespace and lowercase user speech for lightweight heuristics."""
    return " ".join(text.strip().lower().split())


def _is_story_request_text(text: str) -> bool:
    """Detect explicit text prompts that already kick off story generation."""
    normalized = _normalize_utterance(text)
    return normalized.startswith("tell me a story about ") or normalized.startswith("story_choice:")


def _should_inject_story_choice(text: str) -> bool:
    """Heuristic for chapter-boundary speech: continue story vs ask a question.

    The native audio model benefits from explicit STORY_CHOICE text injection, but
    forcing every post-chapter utterance into that path breaks genuine
    comprehension questions ("what does that mean?", "can you say that again?").
    """
    normalized = _normalize_utterance(text)
    if not normalized:
        return False

    explicit_choice_prefixes = (
        "story_choice:",
        "what about ",
        "how about ",
        "continue",
        "keep going",
        "go on",
        "go to ",
        "go with ",
        "go ",
        "let's ",
        "lets ",
        "next",
        "then ",
        "find ",
        "explore ",
        "choose ",
        "pick ",
        "try ",
        "maybe ",
        "i want ",
        "make it ",
        "have them ",
        "can it ",
        "could it ",
        "let it ",
    )
    if normalized in {"continue", "next", "more", "again", "keep going", "go on"}:
        return True
    if normalized.startswith(explicit_choice_prefixes):
        return True

    question_prefixes = (
        "what does ",
        "what is ",
        "what happened",
        "why ",
        "how ",
        "who ",
        "where ",
        "when ",
        "can you ",
        "could you ",
        "would you ",
        "will you ",
        "did ",
        "do ",
        "does ",
        "is ",
        "are ",
        "am ",
        "explain ",
        "repeat ",
        "say that again",
        "say that part again",
        "tell me again",
        "i don't understand",
        "i dont understand",
    )
    if normalized.startswith(question_prefixes):
        return False
    if text.strip().endswith("?"):
        return False
    return True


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
        # Clone the baseline RunConfig so resumed sessions keep every live-mode
        # setting (including any future additions) instead of relying on a
        # partially reconstructed config.
        run_config = RUN_CONFIG.model_copy(
            update={
                "session_resumption": types.SessionResumptionConfig(
                    handle=resume_token,
                ),
            }
        )
        logger.info("Resuming audio session [token=%s...]", resume_token[:20])

    live_queue = LiveRequestQueue()

    # Gate that drain_loop waits on before sending media messages.
    # Set by downstream_loop after tool_result:generate_story is sent to the client,
    # OR directly by story_tool.py via signal_story_ready() when ADK BIDI events
    # fail to deliver get_function_responses() (known quirk with text-injected turns).
    story_ready_event = asyncio.Event()
    register_gate(session.id, story_ready_event)

    # State for verbal choice injection at chapter boundaries.
    # After each chapter narration ends (is_final_response fires post-generate_story),
    # the next user_transcription is injected as "STORY_CHOICE: <text>" so the model
    # calls generate_story immediately without entering teacher mode.
    # Cleared on: injection fire, interrupted, new generate_story tool_call.
    choice_state = {
        "chapter_done_pending_final": False,  # generate_story returned; awaiting is_final_response
        "injection_enabled": False,           # is_final_response fired; ready to inject next speech
    }
    input_state = {
        "explicit_story_prompt_sent": False,
        "story_context_ready": False,
        "suppress_realtime_audio": False,
        # Counts how many "call research_topic now" nudges have been sent after
        # the excitement turn — prevents infinite loop if model keeps ignoring them.
        "topic_nudge_count": 0,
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
                    if input_state["suppress_realtime_audio"]:
                        logger.debug(
                            "Dropping realtime audio while explicit text turn is in flight [user=%s]",
                            user_id[:8],
                        )
                        continue
                    audio_blob = types.Blob(
                        mime_type="audio/pcm;rate=16000",
                        data=data["bytes"],
                    )
                    live_queue.send_realtime(audio_blob)

                elif "text" in data:
                    msg = json.loads(data["text"])
                    msg_type = msg.get("type")

                    if msg_type == "text":
                        text_body = (msg.get("text") or "").strip()
                        if not text_body:
                            continue
                        logger.info(
                            "Text turn received: %s [user=%s]",
                            text_body[:80], user_id[:8],
                        )
                        if _is_story_request_text(text_body):
                            input_state["explicit_story_prompt_sent"] = True
                            input_state["suppress_realtime_audio"] = True
                            if text_body.upper().startswith("STORY_CHOICE:"):
                                input_state["story_context_ready"] = True
                                choice_state["chapter_done_pending_final"] = False
                                choice_state["injection_enabled"] = False
                            else:
                                # First-topic via suggestion tap or text seed.
                                # Wrap as a system instruction (same pattern as apply_profile
                                # with pending_topic) so native audio BIDI reliably calls
                                # research_topic. Plain "tell me a story about X" user text
                                # turns are acknowledged vocally but tool calls are skipped.
                                input_state["topic_nudge_count"] = 0  # fresh request
                                prefix = "tell me a story about "
                                topic_phrase = (
                                    text_body[len(prefix):].strip()
                                    if text_body.lower().startswith(prefix)
                                    else text_body
                                )
                                text_body = (
                                    f"[SYSTEM: The child has chosen their story topic: "
                                    f"\"{topic_phrase}\". "
                                    f"Say ONE short excitement sentence (max 10 words) naming the "
                                    f"exact topic, then IMMEDIATELY call research_topic. "
                                    f"Do not say anything else before the tool call.]"
                                )
                        content = types.Content(
                            role="user",
                            parts=[types.Part(text=text_body)],
                        )
                        live_queue.send_content(content)

                    elif msg_type == "profile":
                        # ── Early limit check ───────────────────────────────────
                        # Check the daily story limit before the LLM greets the
                        # child, so the client is notified immediately rather than
                        # after research + story generation API calls are spent.
                        _limit_hit = False
                        is_resume = bool(msg.get("is_resume"))
                        try:
                            if not is_resume:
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
                            else:
                                logger.info(
                                    "Skipping daily story pre-check for resumed audio continuation [user=%s]",
                                    user_id[:8],
                                )
                        except Exception as e:
                            logger.warning("Early limit pre-check failed (non-fatal): %s", e)

                        if _limit_hit:
                            # Close the Gemini Live stream — this ends run_live() iteration,
                            # causing downstream_loop to finish → asyncio.wait fires → all
                            # remaining tasks are cancelled and the session tears down.
                            logger.info("Ending audio session due to story limit [user=%s]", user_id[:8])
                            live_queue.close()
                            break

                        pending_topic = (msg.get("pending_topic") or "").strip()
                        if pending_topic:
                            # Audio mode can be kicked off by an already-chosen suggestion
                            # or text seed. Mark it so the first user transcription is not
                            # re-injected as a duplicate opening topic turn.
                            input_state["explicit_story_prompt_sent"] = True
                            input_state["suppress_realtime_audio"] = True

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
                            input_state["story_context_ready"] = True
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
                                            story = await crud.get_story_details(
                                                res_db, uuid.UUID(story_id_str)
                                            )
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
                            # Keep mic audio suppressed while waiting for research_topic.
                            # Without this guard, the excitement-sentence audio chunk resets
                            # the flag → bypassVAD silence floods back → model enters audio-
                            # waiting mode and never calls the function.
                            if not (input_state["explicit_story_prompt_sent"] and not research_started):
                                input_state["suppress_realtime_audio"] = False
                            await ws.send_bytes(part.inline_data.data)

                # ── Input transcription (user speech → text) ─────────────────
                # Gemini Live produces these when input_audio_transcription is set.
                # Forwarding to the client lets the UI show what the child said.
                if event.input_transcription:
                    if event.input_transcription.finished and event.input_transcription.text:
                        text = event.input_transcription.text.strip()
                        if input_state["suppress_realtime_audio"]:
                            logger.debug(
                                "Ignoring input transcription while explicit text turn is in flight: %s",
                                text,
                            )
                        else:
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
                            if (
                                not research_started
                                and not topic_text_injected
                                and not input_state["explicit_story_prompt_sent"]
                                and text
                            ):
                                topic_text_injected = True
                                input_state["explicit_story_prompt_sent"] = True
                                input_state["suppress_realtime_audio"] = True
                                logger.debug("Injecting text turn for topic: %s", text)
                                live_queue.send_content(
                                    types.Content(
                                        role="user",
                                        parts=[types.Part(text=f"Tell me a story about {text}")],
                                    )
                                )
                            elif (
                                choice_state["injection_enabled"]
                                and input_state["story_context_ready"]
                                and text
                            ):
                                choice_state["injection_enabled"] = False
                                if _should_inject_story_choice(text):
                                    input_state["suppress_realtime_audio"] = True
                                    # Chapter boundary: narration + wonder question finished.
                                    # Convert likely continuation directions into explicit
                                    # STORY_CHOICE text because the native audio model is
                                    # still less reliable at tool-calling from raw audio alone.
                                    logger.info("Verbal choice injection at chapter boundary: %s", text)
                                    live_queue.send_content(
                                        types.Content(
                                            role="user",
                                            parts=[types.Part(text=f"STORY_CHOICE: {text}")],
                                        )
                                    )
                                else:
                                    logger.info(
                                        "Post-chapter utterance treated as conversation, not STORY_CHOICE: %s",
                                        text,
                                    )

                # ── Output transcription (agent speech → text) ────────────────
                # Only emit the *finished* transcription (not intermediate partials)
                # so the client accumulates one clean sentence per utterance rather
                # than a sequence of progressive rewrites.
                if event.output_transcription:
                    if event.output_transcription.finished and event.output_transcription.text:
                        if not (input_state["explicit_story_prompt_sent"] and not research_started):
                            input_state["suppress_realtime_audio"] = False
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
                            input_state["story_context_ready"] = True
                        elif _fc_name == "generate_story":
                            # New chapter starting — disable injection until this chapter ends
                            choice_state["chapter_done_pending_final"] = False
                            choice_state["injection_enabled"] = False
                            if not input_state["story_context_ready"]:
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
                        input_state["story_context_ready"] = True
                        # Mark that a chapter just completed — arm the injection gate.
                        # injection_enabled is set True by is_final_response() below once
                        # the model finishes narrating and asking its wonder question.
                        choice_state["chapter_done_pending_final"] = True
                        choice_state["injection_enabled"] = False

                # ── Turn complete ─────────────────────────────────────────────
                if event.is_final_response():
                    seen_tool_calls.clear()
                    if input_state["explicit_story_prompt_sent"] and not research_started:
                        # Model completed a turn (excitement sentence) but still hasn't
                        # called research_topic. Keep mic suppressed and inject a nudge.
                        if input_state["topic_nudge_count"] < 3:
                            input_state["topic_nudge_count"] += 1
                            logger.info(
                                "Excitement turn ended without research_topic — injecting nudge %d/3 [user=%s]",
                                input_state["topic_nudge_count"], user_id[:8],
                            )
                            live_queue.send_content(
                                types.Content(
                                    role="user",
                                    parts=[types.Part(text=(
                                        "[SYSTEM: Call research_topic RIGHT NOW for the story topic "
                                        "just stated. Do NOT speak — just call the function immediately.]"
                                    ))],
                                )
                            )
                        else:
                            logger.warning(
                                "research_topic not called after 3 nudges — releasing suppression [user=%s]",
                                user_id[:8],
                            )
                            input_state["suppress_realtime_audio"] = False
                    else:
                        input_state["suppress_realtime_audio"] = False
                    # If a chapter just finished narrating (wonder question included),
                    # enable verbal choice injection for the child's next utterance.
                    if choice_state["chapter_done_pending_final"]:
                        choice_state["chapter_done_pending_final"] = False
                        choice_state["injection_enabled"] = True
                        logger.debug("Chapter boundary reached — verbal STORY_CHOICE injection armed")
                    await ws.send_json({"type": "turn_complete"})

                # ── Barge-in / interrupted ────────────────────────────────────
                if event.interrupted:
                    seen_tool_calls.clear()
                    input_state["suppress_realtime_audio"] = False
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
        unregister_gate(session.id)
        destroy_queue(session.id)
        logger.info("Audio session ended [session_id=%s user=%s]", session.id, user_id[:8])
