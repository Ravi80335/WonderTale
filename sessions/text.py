"""
WonderTale — Text Mode Session

Handles run_async() per-message loop via gemini-2.5-flash.
Active when AUDIO_MODE=false (debug/development mode).
"""

import json
import traceback

from fastapi import WebSocket, WebSocketDisconnect
from google.genai import types

from services import text_runner
from sessions.helpers import apply_profile


async def _stream_to_client(ws: WebSocket, user_id: str, session_id: str, content: types.Content) -> None:
    """Run run_async() and forward all text parts and turn_complete to the client."""
    async for event in text_runner.run_async(
        user_id=user_id,
        session_id=session_id,
        new_message=content,
    ):
        if event.content and event.content.parts:
            for part in event.content.parts:
                if part.text:
                    await ws.send_json({"type": "transcription", "text": part.text})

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
                # apply_profile now returns the context content so we can trigger a greeting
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
