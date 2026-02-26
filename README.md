# ✨ WonderTale

**AI storytelling companion for neurodiverse children** — powered by Gemini Live API, Google ADK, and Google Cloud.

A child speaks a topic, and WonderTale researches real facts, weaves them into a personalized adventure where the child is the hero, generates custom illustrations, narrates with expressive character voices, and displays accessibility-formatted text — all in real-time through a continuous voice conversation.

> Built for the **Gemini Live Agent Challenge** on Devpost.

---

## Architecture

```
Browser (React)                    Cloud Run (FastAPI)
┌──────────────┐     WebSocket     ┌──────────────────────────────────────┐
│ 🎤 Mic (PCM) │ ───────────────▶ │  LiveRequestQueue                    │
│ 🔊 Speaker   │ ◀─────────────── │  ADK Runner (run_live / run_async)   │
│ 🖼️ Canvas    │ ◀── media queue ─ │  ┌──────────────────────────────┐    │
│ 📝 Text      │                   │  │ Orchestrator Agent           │    │──▶ Gemini Live API
└──────────────┘                   │  │  ├─ Research Agent           │    │──▶ Google Search
                                   │  │  ├─ Story Architect          │    │──▶ Gemini Flash
                                   │  │  ├─ Illustrator (background) │    │──▶ Gemini Image
                                   │  │  └─ Accessibility Adapter    │    │──▶ Gemini Flash
                                   │  └──────────────────────────────┘    │
                                   └──────────────────────────────────────┘
```

The session handler runs **three concurrent coroutines** per WebSocket connection:
- **upstream** — mic PCM → Gemini Live
- **downstream** — Gemini Live events → client (audio, transcription, tool signals)
- **drain** — per-session `asyncio.Queue` → client (illustrations, accessibility text)

| Pillar            | Technology                                                    | Purpose                                   |
| ----------------- | ------------------------------------------------------------- | ----------------------------------------- |
| **Voice**         | Gemini Live API (`gemini-2.5-flash-native-audio-preview`)     | Bidirectional audio with affective dialog |
| **Orchestration** | Google ADK                                                    | Multi-agent pipeline coordination         |
| **Images**        | Gemini Image Generation (`gemini-2.0-flash-preview-image-generation`) | Per-scene watercolour illustrations |
| **Delivery**      | Google Cloud Run                                              | Serverless WebSocket hosting              |

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- [Google AI API Key](https://aistudio.google.com/apikey)
  - Blaze billing plan required for image generation; set `MOCK_IMAGES=true` to skip this during local dev

### 1. Backend

```bash
cd WonderTale

# Create virtual environment (first time)
python -m venv .venv

# Activate
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — at minimum set GOOGLE_API_KEY
# Set MOCK_IMAGES=true to use placeholder images without a Blaze API key

# Run server
uvicorn main:app --reload --port 8000
```

### 2. Frontend

```bash
cd client

# Install dependencies (first time)
npm install

# Run dev server
npm run dev
```

### 3. Use

1. Open **http://localhost:5173**
2. Enter name, age, interests, and accessibility preferences on the onboarding screen
3. Tap 🎤 to start talking — or type in the text box
4. Ask about anything: _"Tell me about volcanoes!"_
5. Watch illustrations appear as the story unfolds

---

## Environment Variables

| Variable | Default | Description |
| -------- | ------- | ----------- |
| `GOOGLE_API_KEY` | — | Gemini API key (required) |
| `AUDIO_MODE` | `false` | `true` = native audio via `run_live`; `false` = text debug mode |
| `IMAGE_MODEL` | `gemini-2.0-flash-preview-image-generation` | Image generation model name |
| `MOCK_IMAGES` | `false` | `true` = colourful placeholder PNGs, no API call (local dev) |

---

## Project Structure

```
WonderTale/
├── main.py                 # FastAPI application entry point
├── requirements.txt        # google-adk, fastapi, uvicorn, python-dotenv
├── .env.example            # Environment variable template
│
├── core/                   # Central agent definitions + service singletons
│   ├── agent.py            #   Orchestrator agents (voice + text, tools, personality)
│   └── services.py         #   ADK Runner + SessionService singletons
│
├── agents/                 # Sub-agent definitions
│   ├── research.py         #   Research Agent (gemini-2.5-flash + Google Search)
│   └── story.py            #   Story Architect (gemini-2.5-flash)
│
├── tools/                  # Tool functions called by the Orchestrator
│   ├── research_tool.py    #   research_topic() — runs Research Agent
│   ├── story_tool.py       #   generate_story() — runs Story Architect + launches Phase 3 tasks
│   └── illustration_tool.py #  generate_and_queue_illustration() — Gemini image gen (background)
│
├── sessions/               # Session handlers per mode
│   ├── audio.py            #   Audio mode: run_live bidi + drain_loop coroutine
│   ├── text.py             #   Text mode: run_async + drain_loop coroutine
│   ├── helpers.py          #   Shared: profile injection
│   ├── context.py          #   ContextVar current_session_id (tool → queue bridge)
│   └── media_queue.py      #   Per-session asyncio.Queue for illustrations + accessibility text
│
├── routes/                 # FastAPI route handlers
│   ├── health.py           #   GET /health
│   └── websocket.py        #   WS /ws/session (dispatches audio/text mode)
│
├── client/                 # React 19 + TypeScript + Vite 7 + TailwindCSS v4
│   ├── src/
│   │   ├── App.tsx                        # Main app state + message routing
│   │   ├── components/
│   │   │   ├── Onboarding.tsx             # Child profile + accessibility preferences
│   │   │   ├── SessionScreen.tsx          # Session layout (canvas + transcript + controls)
│   │   │   ├── SessionControls.tsx        # Mic button, text input, end session
│   │   │   ├── TranscriptPanel.tsx        # Scrolling conversation transcript
│   │   │   ├── IllustrationCanvas.tsx     # Story image display with fade-in transitions
│   │   │   └── AccessibleText.tsx         # Formatted story text (dyslexia / ADHD modes)
│   │   ├── hooks/
│   │   │   ├── useWebSocket.ts            # WS connection, message routing, send helpers
│   │   │   ├── useAudioCapture.ts         # 16kHz PCM mic via AudioWorklet
│   │   │   └── useAudioPlayback.ts        # 24kHz PCM gapless playback
│   │   └── lib/
│   │       └── auth.ts                    # UUID-based temporary identity
│   ├── public/
│   │   └── audio-capture-worklet.js       # AudioWorklet processor
│   └── index.html
│
├── ARCHITECTURE.md         # Full technical design document
└── WonderTale.md           # Product vision & hackathon strategy
```

---

## Key Features

### Voice-First

- Bidirectional audio streaming via Gemini Live API
- Aoede voice — warm, clear, child-friendly
- Context window compression for sessions beyond 10 minutes
- Session resumption on disconnect (token valid ~2 hours)
- Barge-in support — children can interrupt naturally

### Personalized

- Child onboarding: name, age, interests
- Profile injected into conversation context
- Every story makes the child the hero
- Google Search grounding for factual accuracy

### Multimodal

- Custom illustration generated per story scene (Gemini image generation)
- Illustrations delivered via side-channel `asyncio.Queue` — narration never blocked
- Fade-in transitions with scene progress indicator
- `MOCK_IMAGES=true` for fast local iteration without a Blaze API key

### Accessible

- **Dyslexia mode** — OpenDyslexic font, increased letter/word spacing, relaxed line height
- **ADHD mode** — one story segment at a time with animated progress bar and Next button
- Full audio narration + image alt-text for visual impairment
- Accessibility preferences collected at onboarding

### Authentication

- **Temporary:** UUID generated on first visit, stored in `localStorage`
- Sent as `user_id` query param on every WebSocket connection
- Used as ADK session `user_id` for persistence and session isolation
- **Future:** Replace with Firebase Auth or similar

---

## WebSocket Protocol

| Direction       | Format      | Content                                                                                        |
| --------------- | ----------- | ---------------------------------------------------------------------------------------------- |
| Client → Server | Query param | `user_id=<uuid>` (on every WS connection)                                                      |
| Client → Server | Binary      | Raw PCM audio (16kHz, 16-bit, mono)                                                            |
| Client → Server | JSON        | `{ type: "text", text: "..." }`                                                                |
| Client → Server | JSON        | `{ type: "profile", profile: { name, age, interests, accessibility } }`                        |
| Server → Client | Binary      | Raw PCM audio (24kHz, 16-bit, mono)                                                            |
| Server → Client | JSON        | `{ type: "thinking" }`                                                                         |
| Server → Client | JSON        | `{ type: "tool_call", name: "..." }`                                                           |
| Server → Client | JSON        | `{ type: "tool_result", name: "..." }`                                                         |
| Server → Client | JSON        | `{ type: "transcription", text: "...", partial?: true }`                                       |
| Server → Client | JSON        | `{ type: "turn_complete" }`                                                                    |
| Server → Client | JSON        | `{ type: "interrupted" }`                                                                      |
| Server → Client | JSON        | `{ type: "session_resumption", token: "..." }`                                                 |
| Server → Client | JSON        | `{ type: "illustration", data: "<base64>", alt: "...", segment_index: N, total_segments: N }` |
| Server → Client | JSON        | `{ type: "accessibility_text", text: "...", segment_index: N, total_segments: N }`            |
| Server → Client | JSON        | `{ type: "error", message: "..." }`                                                            |

---

## Development Phases

- [x] **Phase 0** — Foundation (FastAPI + WebSocket + React audio pipeline)
- [x] **Phase 1** — Voice Pipeline (Aoede voice, affective dialog, onboarding, session resumption, text mode)
- [x] **Phase 2** — Intelligence (Research Agent + Story Architect + function calling)
- [x] **Phase 3** — Multimodal (Illustrator + Accessibility Adapter + illustration canvas + accessible text)
- [ ] **Phase 4** — Polish & Demo (character consistency, Cloud Run deploy, demo script, video recording)

---

## Tech Stack

| Layer             | Choice                                              |
| ----------------- | --------------------------------------------------- |
| Backend Language  | Python 3.11+                                        |
| Web Framework     | FastAPI                                             |
| Agent Framework   | Google ADK                                          |
| AI Model (Voice)  | `gemini-2.5-flash-native-audio-preview-12-2025`     |
| AI Model (Text)   | `gemini-2.5-flash`                                  |
| AI Model (Images) | `gemini-2.0-flash-preview-image-generation`         |
| Frontend          | React 19 + TypeScript + Vite 7                      |
| Styling           | TailwindCSS v4                                      |
| Fonts             | OpenDyslexic (CDN) for dyslexia accessibility mode  |
| Hosting           | Google Cloud Run                                    |

---

## License

Built for the Gemini Live Agent Challenge hackathon.
