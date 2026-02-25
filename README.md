# ✨ WonderTale

**AI storytelling companion for neurodiverse children** — powered by Gemini Live API, Google ADK, and Google Cloud.

A child speaks a topic, and WonderTale researches real facts, weaves them into a personalized adventure where the child is the hero, generates custom illustrations, narrates with expressive character voices, and displays accessibility-formatted text — all in real-time through a continuous voice conversation.

> Built for the **Gemini Live Agent Challenge** on Devpost.

---

## Architecture

```
Browser (React)                    Cloud Run (FastAPI)
┌──────────────┐     WebSocket     ┌──────────────────────────┐
│ 🎤 Mic (PCM) │ ───────────────▶ │  LiveRequestQueue        │
│ 🔊 Speaker   │ ◀─────────────── │  ADK Runner (run_live)   │
│ 🖼️ Canvas    │                   │  ┌────────────────────┐  │
│ 📝 Text      │                   │  │ Orchestrator Agent │  │──▶ Gemini Live API
└──────────────┘                   │  │  ├─ Research Agent  │  │──▶ Google Search
                                   │  │  ├─ Story Architect │  │──▶ Gemini Flash
                                   │  │  ├─ Illustrator     │  │──▶ Gemini Image
                                   │  │  └─ Accessibility   │  │──▶ Gemini Flash
                                   │  └────────────────────┘  │
                                   └──────────────────────────┘
```

| Pillar            | Technology                                             | Purpose                                   |
| ----------------- | ------------------------------------------------------ | ----------------------------------------- |
| **Voice**         | Gemini Live API (`gemini-live-2.5-flash-native-audio`) | Bidirectional audio with affective dialog |
| **Orchestration** | Google ADK                                             | Multi-agent pipeline coordination         |
| **Delivery**      | Google Cloud Run                                       | Serverless WebSocket hosting              |

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- [Google AI API Key](https://aistudio.google.com/apikey) (with Blaze billing for image generation)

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

# Configure API key
cp .env.example .env
# Edit .env and add your GOOGLE_API_KEY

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
2. Enter name, age, and interests on the onboarding screen
3. Tap 🎤 to start talking — or type in the text box
4. Ask about anything: _"Tell me about black holes!"_

---

## Project Structure

```
WonderTale/
├── main.py                 # FastAPI application entry point
├── requirements.txt        # google-adk, fastapi, uvicorn, python-dotenv
├── .env.example            # API key template
│
├── core/                   # Central agent definitions + service singletons
│   ├── agent.py            #   Orchestrator agents (voice + text, tools, personality)
│   └── services.py         #   ADK Runner + SessionService singletons
│
├── agents/                 # Phase 2: Sub-agent definitions
│   ├── research.py         #   Research Agent (gemini-2.5-flash + Google Search)
│   └── story.py            #   Story Architect (gemini-2.5-flash)
│
├── tools/                  # Phase 2: Tool functions for Orchestrator
│   ├── research_tool.py    #   research_topic() — runs Research Agent
│   └── story_tool.py       #   generate_story() — runs Story Architect
│
├── routes/                 # FastAPI route handlers
│   ├── health.py           #   GET /health
│   └── websocket.py        #   WS /ws/session (dispatches audio/text mode)
│
├── sessions/               # Session handlers per mode
│   ├── audio.py            #   Audio mode (run_live bidi streaming)
│   ├── text.py             #   Text mode (run_async per-message)
│   └── helpers.py          #   Shared: profile injection
│
├── client/                 # React 19 + TypeScript + Vite 7 + TailwindCSS v4
│   ├── src/
│   │   ├── App.tsx                        # Main app (onboarding → session)
│   │   ├── components/
│   │   │   ├── Onboarding.tsx             # Child profile setup
│   │   │   ├── SessionScreen.tsx          # Main session UI
│   │   │   ├── SessionControls.tsx        # Mic, text input, status
│   │   │   └── TranscriptPanel.tsx        # Conversation display
│   │   ├── hooks/
│   │   │   ├── useWebSocket.ts            # WS connection + auth + resume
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

### Accessible (planned)

- Dyslexia: OpenDyslexic font, increased spacing
- ADHD: Short segments, visual progress
- Autism: Predictable structure, emotion labels
- Visual impairment: Full audio narration, image alt-text

### Multimodal (planned)

- Real-time illustration generation per story scene
- Character consistency across scenes (reference images)
- Google Search grounding for factual accuracy

### Authentication

- **Temporary:** UUID generated on first visit, stored in `localStorage`
- Sent as `user_id` query param on every WebSocket connection
- Used as ADK session `user_id` for persistence and session isolation
- **Future:** Replace with Firebase Auth or similar

---

## WebSocket Protocol

| Direction       | Format      | Content                                        |
| --------------- | ----------- | ---------------------------------------------- |
| Client → Server | Query param | `user_id=<uuid>` (on every WS connection)      |
| Client → Server | Binary      | Raw PCM audio (16kHz, 16-bit, mono)            |
| Client → Server | JSON        | `{ type: "text", text: "..." }`                |
| Client → Server | JSON        | `{ type: "profile", profile: {...} }`          |
| Server → Client | Binary      | Raw PCM audio (24kHz, 16-bit, mono)            |
| Server → Client | JSON        | `{ type: "thinking" }`                         |
| Server → Client | JSON        | `{ type: "tool_call", name: "..." }`           |
| Server → Client | JSON        | `{ type: "tool_result", name: "..." }`         |
| Server → Client | JSON        | `{ type: "transcription", text: "..." }`       |
| Server → Client | JSON        | `{ type: "turn_complete" }`                    |
| Server → Client | JSON        | `{ type: "interrupted" }`                      |
| Server → Client | JSON        | `{ type: "session_resumption", token: "..." }` |
| Server → Client | JSON        | `{ type: "error", message: "..." }`            |

---

## Development Phases

- [x] **Phase 0** — Foundation (FastAPI + WebSocket + React audio pipeline)
- [x] **Phase 1** — Voice Pipeline (Aoede voice, affective dialog, onboarding, session resumption, text mode)
- [x] **Phase 2** — Intelligence (Research Agent + Story Architect + function calling)
- [ ] **Phase 3** — Multimodal (Illustrator + Accessibility Adapter + image display)
- [ ] **Phase 4** — Polish & Demo (Cloud Run deploy, demo script, video recording)

---

## Tech Stack

| Layer             | Choice                               |
| ----------------- | ------------------------------------ |
| Backend Language  | Python 3.11+                         |
| Web Framework     | FastAPI                              |
| Agent Framework   | Google ADK                           |
| AI Model (Voice)  | `gemini-live-2.5-flash-native-audio` |
| AI Model (Text)   | `gemini-2.5-flash`                   |
| AI Model (Images) | `gemini-2.5-flash-image`             |
| Frontend          | React 19 + TypeScript + Vite 7       |
| Styling           | TailwindCSS v4                       |
| Hosting           | Google Cloud Run                     |

---

## License

Built for the Gemini Live Agent Challenge hackathon.
