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
  - JSON: { type: "subscription_info", tier, status, audio_mode_allowed, ... } [Subscription]
  - JSON: { type: "subscription_expired" }                                      [Subscription]
  - JSON: { type: "limit_reached", limit_type, message }                       [Subscription]
"""

import logging
import traceback

from fastapi import APIRouter, WebSocket

from core import AUDIO_MODE
from core import session_service
from db import get_db
from sessions.audio import audio_mode_session
from sessions.text import text_mode_session
from subscriptions.service import SubscriptionService

logger = logging.getLogger(__name__)

router = APIRouter()


@router.websocket("/ws/session")
async def websocket_session(ws: WebSocket):
    await ws.accept()

    user_id = ws.query_params.get("user_id", "anonymous")
    resume_token = ws.query_params.get("resume_token")

    # ?mode=audio|text overrides AUDIO_MODE env var per-connection.
    # Frontend sends ?mode=audio for mic tap (Gemini Live bidi),
    # and ?mode=text for typed input (text-only agent).
    mode_param = ws.query_params.get("mode")
    use_audio = (mode_param == "audio") if mode_param in ("audio", "text") else AUDIO_MODE
    mode = "audio" if use_audio else "text"

    logger.info("Client connected [user=%s... mode=%s resume=%s]",
                user_id[:8], mode, bool(resume_token))

    # ── Subscription enforcement ─────────────────────────────────────────────
    # Auto-creates a Plus trial for new users; returns None when DB is unavailable.
    sub = None
    async with get_db() as sub_db:
        sub = await SubscriptionService.get_or_create_trial(sub_db, user_id)

    # Downgrade to text mode if the user's tier doesn't include audio
    if use_audio and not SubscriptionService.can_use_audio(sub):
        use_audio = False
        mode = "text"
        logger.info("Audio downgraded to text (Basic tier) [user=%s]", user_id[:8])

    try:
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
    except Exception as e:
        logger.error("Session creation failed: %s", e)
        try:
            await ws.send_json({"type": "error", "message": "Session creation failed"})
        except Exception:
            pass
        await ws.close(code=1011)
        return

    logger.info("Session created [session_id=%s]", session.id)

    # Send subscription status immediately so the client can update its UI
    try:
        await ws.send_json({
            "type": "subscription_info",
            **SubscriptionService.to_dict(sub),
        })
    except Exception:
        pass  # Non-fatal; session continues

    # Reject expired/cancelled subscriptions
    if not SubscriptionService.is_active(sub):
        logger.info("Session rejected: subscription inactive [user=%s]", user_id[:8])
        try:
            await ws.send_json({"type": "subscription_expired"})
        except Exception:
            pass
        await ws.close(code=1008)
        return

    try:
        if use_audio:
            await audio_mode_session(ws, user_id, session, resume_token)
        else:
            await text_mode_session(ws, user_id, session)
    except Exception as e:
        logger.error("Unhandled session error [user=%s]: %s\n%s",
                     user_id[:8], e, traceback.format_exc())
        try:
            await ws.send_json({"type": "error", "message": "Internal server error"})
        except Exception:
            pass
    finally:
        # Guarantee the WebSocket is closed even if a session handler crashes
        # without closing it. Starlette/uvicorn can otherwise hold the connection
        # in an indeterminate state, preventing reconnects or leaking file descriptors.
        try:
            await ws.close()
        except Exception:
            pass  # Already closed — normal path after a clean session end
