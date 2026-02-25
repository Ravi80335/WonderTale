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
"""

import json
import traceback

from fastapi import WebSocket, WebSocketDisconnect
from google.adk.agents import RunConfig
from google.adk.agents.run_config import StreamingMode
from google.genai import types

from services import text_runner
from sessions.helpers import apply_profile

_SSE_RUN_CONFIG = RunConfig(streaming_mode=StreamingMode.SSE)


async def _stream_to_client(ws: WebSocket, user_id: str, session_id: str, content: types.Content) -> None:
    """Run run_async() with SSE streaming and forward events to the client."""
    await ws.send_json({"type": "thinking"})

    async for event in text_runner.run_async(
        user_id=user_id,
        session_id=session_id,
        new_message=content,
        run_config=_SSE_RUN_CONFIG,
    ):
        # ── Tool calls ────────────────────────────────────────────────
        for fc in event.get_function_calls():
            await ws.send_json({"type": "tool_call", "name": fc.name})

        # ── Tool responses ────────────────────────────────────────────
        for fr in event.get_function_responses():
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
                profile_content = apply_profile(session, msg, live_queue=None)
                if profile_content:
                    try:
                        await _stream_to_client(ws, user_id, session.id, profile_content)
                    except Exception as e:
                        print(f"[Text] Profile greeting error: {e}")
                        traceback.print_exc()
                continue

            if msg_type != "text":
                continue

            content = types.Content(
                role="user",
                parts=[types.Part(text=msg["text"])],
            )

            try:
                await _stream_to_client(ws, user_id, session.id, content)
            except Exception as e:
                print(f"[Text] run_async error: {e}")
                traceback.print_exc()
                await ws.send_json({"type": "error", "message": str(e)})

    except WebSocketDisconnect:
        print("[Text] Client disconnected")
    except Exception as e:
        print(f"[Text] Session error: {e}")
        traceback.print_exc()
    finally:
        print("[Text] Session ended")
