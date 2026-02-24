"""
WonderTale — FastAPI WebSocket Server

Phase 0: Establishes a bidirectional audio pipeline between:
  Browser (mic) → WebSocket → ADK LiveRequestQueue → Gemini Live API
  Gemini Live API → ADK Runner → WebSocket → Browser (speaker)
"""

import asyncio
import json
import os
import traceback

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.adk.agents.live_request_queue import LiveRequestQueue
from google.genai import types

from agent import root_agent

load_dotenv()

app = FastAPI(title="WonderTale Server", version="0.1.0")

# Allow the Vite dev server to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ADK session service — in-memory for hackathon (no persistence needed)
session_service = InMemorySessionService()

# ADK Runner — manages agent execution
runner = Runner(
    agent=root_agent,
    app_name="wondertale",
    session_service=session_service,
)


@app.get("/health")
async def health():
    """Health check endpoint for Cloud Run."""
    return {"status": "ok", "service": "wondertale"}


@app.websocket("/ws/session")
async def websocket_session(ws: WebSocket):
    """
    Bidirectional audio streaming WebSocket endpoint.

    Protocol:
    - Binary messages from client: raw PCM audio (16kHz, 16-bit, mono)
    - Binary messages to client: raw PCM audio (24kHz, 16-bit, mono)
    - JSON messages to client: { type: "transcription", text: "..." }
    - JSON messages to client: { type: "turn_complete" }
    - JSON messages to client: { type: "interrupted" }
    - JSON messages to client: { type: "error", message: "..." }
    """
    await ws.accept()
    print("[WS] Client connected")

    # Create a new ADK session for this WebSocket connection
    session = await session_service.create_session(
        app_name="wondertale",
        user_id="anonymous",  # Phase 0: no auth
    )

    # LiveRequestQueue — thread-safe async buffer for sending data to the agent
    live_queue = LiveRequestQueue()

    # Track tasks for cleanup
    upstream_task = None
    downstream_task = None

    async def upstream_loop():
        """Read audio from client WebSocket → push into LiveRequestQueue."""
        try:
            while True:
                data = await ws.receive()

                if data.get("type") == "websocket.disconnect":
                    break

                if "bytes" in data:
                    # Raw PCM audio from the browser microphone
                    audio_blob = types.Blob(
                        mime_type="audio/pcm;rate=16000",
                        data=data["bytes"],
                    )
                    live_queue.send_realtime(audio_blob)

                elif "text" in data:
                    # Text messages from client (e.g. control commands)
                    msg = json.loads(data["text"])
                    if msg.get("type") == "text":
                        # Send as text content for turn-based interaction
                        content = types.Content(
                            role="user",
                            parts=[types.Part(text=msg["text"])],
                        )
                        live_queue.send_content(content)

        except WebSocketDisconnect:
            print("[WS] Client disconnected (upstream)")
        except Exception as e:
            print(f"[WS] Upstream error: {e}")
            traceback.print_exc()
        finally:
            live_queue.close()

    async def downstream_loop():
        """Read events from ADK agent → push to client WebSocket."""
        try:
            async for event in runner.run_live(
                session=session,
                live_request_queue=live_queue,
            ):
                # Handle different event types from the Live API
                if event.content and event.content.parts:
                    for part in event.content.parts:
                        # Audio output — send as binary to client
                        if part.inline_data and part.inline_data.mime_type and "audio" in part.inline_data.mime_type:
                            await ws.send_bytes(part.inline_data.data)

                        # Text output (transcription or text response)
                        elif part.text:
                            await ws.send_json({
                                "type": "transcription",
                                "text": part.text,
                            })

                # Server content metadata (turn complete, interrupted, etc.)
                if event.is_final_response():
                    await ws.send_json({"type": "turn_complete"})

                if event.interrupted:
                    await ws.send_json({"type": "interrupted"})

        except WebSocketDisconnect:
            print("[WS] Client disconnected (downstream)")
        except Exception as e:
            print(f"[WS] Downstream error: {e}")
            traceback.print_exc()
            try:
                await ws.send_json({"type": "error", "message": str(e)})
            except Exception:
                pass

    try:
        # Run upstream and downstream concurrently
        upstream_task = asyncio.create_task(upstream_loop())
        downstream_task = asyncio.create_task(downstream_loop())

        # Wait for either to complete (usually upstream on disconnect)
        done, pending = await asyncio.wait(
            [upstream_task, downstream_task],
            return_when=asyncio.FIRST_COMPLETED,
        )

        # Cancel the remaining task
        for task in pending:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass

    except Exception as e:
        print(f"[WS] Session error: {e}")
        traceback.print_exc()
    finally:
        live_queue.close()
        print("[WS] Session ended")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
