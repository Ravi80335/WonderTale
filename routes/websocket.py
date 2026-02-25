"""
WonderTale — WebSocket Session Route

Dispatches incoming connections to the appropriate session handler
based on AUDIO_MODE.

Client → Server (upstream):
  - Binary: raw PCM audio (16kHz, 16-bit, mono)     [audio mode only]
  - JSON: { type: "text", text: "..." }              — text input
  - JSON: { type: "profile", profile: {...} }        — child profile

Server → Client (downstream):
  - Binary: raw PCM audio (24kHz, 16-bit, mono)      [audio mode only]
  - JSON: { type: "text", text: "..." }              [text mode]
  - JSON: { type: "transcription", text: "..." }     [audio mode]
  - JSON: { type: "turn_complete" }
  - JSON: { type: "interrupted" }                    [audio mode]
  - JSON: { type: "session_resumption", token: "..." }
  - JSON: { type: "error", message: "..." }
"""

from fastapi import APIRouter, WebSocket

from core import AUDIO_MODE
from core import session_service
from sessions.audio import audio_mode_session
from sessions.text import text_mode_session

router = APIRouter()


@router.websocket("/ws/session")
async def websocket_session(ws: WebSocket):
    await ws.accept()
    print(f"[WS] Client connected ({'audio' if AUDIO_MODE else 'text'} mode)")

    user_id = ws.query_params.get("user_id", "anonymous")
    resume_token = ws.query_params.get("resume_token")
    print(f"[WS] User: {user_id[:8]}...")

    session = await session_service.create_session(
        app_name="wondertale",
        user_id=user_id,
        state={
            "child_profile": None,
            "current_topic": None,
            "research_results": None,
            "story_segments": [],
            "current_segment_index": 0,
            "accessibility_settings": {
                "dyslexia": False,
                "adhd": False,
                "autism": False,
                "reading_level": "auto",
            },
        },
    )

    if AUDIO_MODE:
        await audio_mode_session(ws, user_id, session, resume_token)
    else:
        await text_mode_session(ws, user_id, session)
