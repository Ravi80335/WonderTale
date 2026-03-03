# WonderTale — Technical Architecture & Development Planning Document

> **Version:** 1.0 · **Date:** February 24, 2026 · **Status:** Pre-Development  
> **Target Event:** Gemini Live Agent Challenge (Devpost)  
> **Hackathon Scoring:** 40% Innovation & Multimodal UX · 30% Technical Architecture · 30% Demo & Presentation

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [System Overview](#2-system-overview)
3. [Technology Stack & Justification](#3-technology-stack--justification)
4. [Multi-Agent Architecture (ADK)](#4-multi-agent-architecture-adk)
5. [Gemini Live API Integration Design](#5-gemini-live-api-integration-design)
6. [Image Generation Pipeline](#6-image-generation-pipeline)
7. [Data Flow & Sequence Design](#7-data-flow--sequence-design)
8. [Client Application Design](#8-client-application-design)
9. [Infrastructure & Deployment](#9-infrastructure--deployment)
10. [API Specifications & Constraints](#10-api-specifications--constraints)
11. [Session & State Management](#11-session--state-management)
12. [Accessibility Architecture](#12-accessibility-architecture)
13. [Risk Register & Mitigation](#13-risk-register--mitigation)
14. [Cost Model](#14-cost-model)
15. [Development Roadmap](#15-development-roadmap)
16. [Demo Engineering Plan](#16-demo-engineering-plan)
17. [Decision Log](#17-decision-log)

---

## 1. Executive Summary

WonderTale is a voice-first AI storytelling companion for neurodiverse children. A child speaks a topic of interest, and the system researches real facts, weaves them into a personalized adventure, generates custom illustrations, narrates with expressive character voices, and displays accessibility-formatted text — all in real-time through a continuous voice conversation.

The system is built on **three Google pillars**:

| Pillar            | Technology                                             | Purpose                                                |
| ----------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| **Voice**         | Gemini Live API (`gemini-live-2.5-flash-native-audio`) | Bidirectional audio conversation with affective dialog |
| **Orchestration** | Google ADK (Agent Development Kit)                     | Multi-agent pipeline coordination                      |
| **Delivery**      | Google Cloud Run                                       | Serverless container hosting with WebSocket support    |

Supporting APIs include **Google Search** (fact grounding), **Gemini Image Generation** (`gemini-2.5-flash-image`) for illustrations, and **Gemini LLM** for story composition and accessibility adaptation.

---

## 2. System Overview

```mermaid
graph TB
    subgraph Client["Client (Web App — Browser)"]
        MIC["🎤 Microphone Input"]
        SPK["🔊 Audio Playback"]
        CANVAS["🖼️ Illustration Canvas"]
        TEXT["📝 Accessible Text Display"]
    end

    subgraph CloudRun["Google Cloud Run"]
        WS["WebSocket Gateway"]
        subgraph ADK["ADK Orchestrator"]
            A1["Agent 1: Conversation Orchestrator"]
            A2["Agent 2: Research Agent"]
            A3["Agent 3: Story Architect"]
            A4["Agent 4: Illustrator"]
            A5["Agent 5: Accessibility Adapter"]
        end
    end

    subgraph GoogleAPIs["Google APIs"]
        LIVE["Gemini Live API"]
        SEARCH["Google Search API"]
        IMG["Gemini Image API"]
        LLM["Gemini LLM API"]
    end

    MIC -->|"PCM 16kHz"| WS
    WS <-->|"WebSocket BIDI"| ADK
    A1 <-->|"Native Audio Stream"| LIVE
    A2 -->|"Search Grounding"| SEARCH
    A3 -->|"Story Generation"| LLM
    A4 -->|"Image Generation"| IMG
    A5 -->|"Text Adaptation"| LLM

    ADK -->|"PCM 24kHz"| SPK
    ADK -->|"Base64 images"| CANVAS
    ADK -->|"Formatted text"| TEXT
```

**Architecture Pattern:** Hub-and-spoke with the ADK Orchestrator as the hub. The Gemini Live API handles the bidirectional voice channel while ADK coordinates specialist agents through function calling and event-driven delegation.

---

## 3. Technology Stack & Justification

### Core Runtime

| Layer               | Choice                                          | Rationale                                                                                                                         |
| ------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Language**        | Python 3.11+                                    | ADK's most mature SDK; strongest Live API examples (`adk-samples/python/agents/bidi-demo`)                                        |
| **Web Framework**   | FastAPI                                         | Native async/await, WebSocket support, lightweight for Cloud Run                                                                  |
| **Agent Framework** | Google ADK (Python)                             | Purpose-built for multi-agent Gemini orchestration; provides `LiveRequestQueue`, `run_live()`, `SequentialAgent`, `ParallelAgent` |
| **Client**          | React 19 + TypeScript + Vite 7 + TailwindCSS v4 | Component-based UI for accessibility modes, hot reload for rapid iteration, Tailwind for polished styling                         |
| **Hosting**         | Google Cloud Run                                | Serverless, WebSocket support (up to 60 min timeout), auto-scaling, free tier generous                                            |

### Google API Surface

| API             | Model / Service                      | Usage                                                                   |
| --------------- | ------------------------------------ | ----------------------------------------------------------------------- |
| Gemini Live API | `gemini-live-2.5-flash-native-audio` | Voice conversation (BIDI streaming, affective dialog, barge-in)         |
| Gemini LLM      | `gemini-2.5-flash`                   | Story generation, accessibility text adaptation                         |
| Gemini Image    | `gemini-2.5-flash-image`             | Illustration generation (interleaved text + image output)               |
| Google Search   | Grounding API                        | Factual research for story content                                      |
| Gemini TTS      | (fallback)                           | Text-to-speech if native audio path cannot narrate generated story text |

### Why NOT Other Choices

| Rejected Option                    | Reason                                                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Node.js / TypeScript (backend)** | ADK Python SDK has richer BIDI streaming examples and more battle-tested Live API integration                                                          |
| **Next.js**                        | SSR unnecessary for a single-page voice-first app; Vite + React is lighter and faster                                                                  |
| **Half-Cascade audio**             | Loses prosody, emotional nuance, and the "wow factor" of native audio expressiveness — critical for 40% Innovation criterion                           |
| **Imagen 3**                       | Standalone image generation lacks interleaved text+image output; Gemini Image models support conversational editing and character consistency natively |
| **Vertex AI Agent Engine**         | Adds deployment complexity; Cloud Run with direct ADK is simpler for hackathon scope                                                                   |

---

## 4. Multi-Agent Architecture (ADK)

### Agent Hierarchy

```mermaid
graph TD
    ROOT["Root Agent: Conversation Orchestrator<br/>(Live API — Native Audio)"]

    ROOT -->|"function call: research_topic"| A2["Research Agent<br/>(LlmAgent + Google Search Grounding)"]
    ROOT -->|"function call: generate_story"| SEQ["SequentialAgent: Story Pipeline"]

    SEQ --> A3["Story Architect<br/>(LlmAgent)"]
    SEQ --> PAR["ParallelAgent: Output Generation"]

    PAR --> A4["Illustrator<br/>(LlmAgent + Gemini Image)"]
    PAR --> A5["Accessibility Adapter<br/>(LlmAgent)"]

    style ROOT fill:#4285F4,color:#fff
    style A2 fill:#0F9D58,color:#fff
    style A3 fill:#F4B400,color:#000
    style A4 fill:#DB4437,color:#fff
    style A5 fill:#AB47BC,color:#fff
    style SEQ fill:#E8EAF6,color:#000
    style PAR fill:#E8EAF6,color:#000
```

### Agent Specifications

#### Agent 1 — Conversation Orchestrator (Root)

| Property            | Value                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Type**            | Root agent connected to Gemini Live API                                                                           |
| **Model**           | `gemini-live-2.5-flash-native-audio`                                                                              |
| **Connection**      | BIDI WebSocket via ADK `run_live()` with `StreamingMode.BIDI`                                                     |
| **Input Queue**     | `LiveRequestQueue` — receives audio blobs from client                                                             |
| **Capabilities**    | Affective dialog (`enable_affective_dialog=True`), barge-in (auto VAD), function calling to sub-agents            |
| **Personality**     | Warm, curious, patient storyteller. Whispers during suspense, cheers during triumphs, voices different characters |
| **Voice Selection** | One of 30 HD voices (recommend: **Aoede** or **Kore** for warmth)                                                 |

**Responsibility:** This agent IS the voice interface. It listens to the child, decides when to research vs. tell a story vs. respond to a question, and routes to sub-agents via declared functions. The Live API's built-in audio transcription provides text output for the Accessibility Adapter.

**Key Design Decision:** The Conversation Orchestrator uses function calling to invoke sub-agents rather than direct agent-to-agent delegation. This is because the Live API session itself must remain the single audio stream owner — sub-agents contribute content that flows back through the Live API for narration.

---

#### Agent 2 — Research Agent

| Property    | Value                                                                             |
| ----------- | --------------------------------------------------------------------------------- |
| **Type**    | `LlmAgent` with Google Search grounding tool                                      |
| **Model**   | `gemini-2.5-flash`                                                                |
| **Trigger** | Called via function `research_topic(topic: str, child_age: int)`                  |
| **Output**  | Structured JSON: `{ facts: [...], sources: [...], age_appropriate_summary: str }` |

**Responsibility:** Queries Google Search, filters results for age-appropriateness, simplifies to the child's comprehension level. Returns bullet-point facts the Story Architect can weave into narrative.

**Grounding Strategy:** Use the `google_search` built-in tool provided by ADK with automatic grounding. The agent's system instructions constrain it to return only facts verifiable from search results, with simple vocabulary appropriate for the specified age.

---

#### Agent 3 — Story Architect

| Property    | Value                                                         |
| ----------- | ------------------------------------------------------------- |
| **Type**    | `LlmAgent`                                                    |
| **Model**   | `gemini-2.5-flash`                                            |
| **Trigger** | Receives research output + child profile from `session.state` |
| **Output**  | Story segments (3–4 sentences each) with scene descriptions   |

**Responsibility:** Transforms factual research into personalized narrative. The child is always the hero. Stories are structured in short segments optimized for ADHD attention spans, with natural pause points for comprehension questions. Each segment includes a `scene_description` field used by the Illustrator for image generation.

**Child Profile (from `session.state`):**

| Field                  | Purpose                                  |
| ---------------------- | ---------------------------------------- |
| `child_name`           | Personalize the hero                     |
| `child_age`            | Vocabulary level control                 |
| `interests`            | Theme and metaphor selection             |
| `learning_differences` | Segment length, structure predictability |
| `reading_level`        | Vocabulary scaffolding                   |

---

#### Agent 4 — Illustrator

| Property    | Value                                             |
| ----------- | ------------------------------------------------- |
| **Type**    | `LlmAgent` calling Gemini image generation        |
| **Model**   | `gemini-2.5-flash-image`                          |
| **Trigger** | Receives `scene_description` from Story Architect |
| **Output**  | Base64-encoded image (up to 1024×1024 px)         |

**Responsibility:** Generates a custom illustration for each story scene. Uses Gemini's interleaved `responseModalities: ["TEXT", "IMAGE"]` mode to produce both descriptive alt-text and the illustration in a single call.

**Character Consistency Strategy:** Gemini's image models support up to 14 reference images for maintaining character/object consistency across scenes. The first generated image of the child-hero and any recurring characters is stored in `session.state` and passed as a reference for subsequent scenes.

---

#### Agent 5 — Accessibility Adapter

| Property    | Value                                        |
| ----------- | -------------------------------------------- |
| **Type**    | `LlmAgent`                                   |
| **Model**   | `gemini-2.5-flash`                           |
| **Trigger** | Receives raw story text from Story Architect |
| **Output**  | Formatted text with accessibility metadata   |

**Responsibility:** Transforms story text into accessibility-optimized display format:

| Learner Profile | Adaptation                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Dyslexia**    | OpenDyslexic font recommendation, increased line spacing (1.8x), syllable highlighting markers, high-contrast color pairs |
| **ADHD**        | 3–4 sentence maximum segments, visual progress indicators, animated transition prompts between segments                   |
| **Autism**      | Predictable narrative structure (beginning → middle → end per segment), emotional state labels, social cue annotations    |
| **General**     | Adjustable reading level, simplified vocabulary alternatives, comprehension scaffolds                                     |

**Output Format:** JSON with `display_text`, `font_recommendation`, `line_spacing`, `segment_index`, `total_segments`, `progress_percentage`, and `accessibility_annotations[]`.

---

### ADK Orchestration Flow

```mermaid
sequenceDiagram
    participant Child
    participant LiveAPI as Gemini Live API
    participant Orch as Orchestrator (Agent 1)
    participant Research as Research Agent (Agent 2)
    participant Story as Story Architect (Agent 3)
    participant Illust as Illustrator (Agent 4)
    participant Access as Accessibility (Agent 5)
    participant Client

    Child->>LiveAPI: "Tell me about black holes!" (audio)
    LiveAPI->>Orch: Audio transcription + intent
    Orch->>Research: research_topic("black holes", age=8)
    Research-->>Orch: { facts, sources, summary }
    Orch->>Story: generate_story(facts, child_profile)
    Story-->>Orch: [segment_1, segment_2, segment_3]

    par Parallel Output Generation
        Orch->>Illust: generate_illustration(segment_1.scene_desc)
        Orch->>Access: format_accessibility(segment_1.text)
    end

    Illust-->>Client: Base64 image → Canvas
    Access-->>Client: Formatted text → Text Display
    Orch->>LiveAPI: Narrate segment_1 (native audio)
    LiveAPI->>Child: Expressive narration (24kHz audio)

    Note over Child,LiveAPI: Child can barge-in at any point
    Child->>LiveAPI: "Wait, how big IS a black hole?" (interruption)
    LiveAPI->>Orch: Barge-in detected, pending content discarded
    Orch->>Research: research_topic("size of black holes", age=8)
```

**Key Timing Constraint:** The Story Pipeline must complete fast enough that the child doesn't experience dead air. Target latency budget:

| Phase              | Target Latency  | Notes                                                                                                        |
| ------------------ | --------------- | ------------------------------------------------------------------------------------------------------------ |
| Research           | < 2 seconds     | Google Search grounding is fast; LLM summarization adds ~1s                                                  |
| Story generation   | < 2 seconds     | Single segment, not full story                                                                               |
| Illustration       | < 3 seconds     | `gemini-2.5-flash-image` optimized for speed                                                                 |
| Accessibility      | < 1 second      | Simple text transformation                                                                                   |
| **Total pipeline** | **< 5 seconds** | Orchestrator fills gap with conversational acknowledgment: "Ooh, great question! Let me think about that..." |

---

## 5. Gemini Live API Integration Design

### Connection Architecture

```mermaid
graph LR
    subgraph Browser
        A["Microphone<br/>(MediaRecorder API)"] -->|"PCM 16kHz 16-bit"| B["WebSocket Client"]
        B -->|"Binary frames"| C["Audio Playback<br/>(AudioWorklet)"]
    end

    subgraph CloudRun["Cloud Run (FastAPI)"]
        D["WebSocket Endpoint<br/>(/ws/session)"]
        E["LiveRequestQueue"]
        F["ADK Runner<br/>(run_live)"]
    end

    subgraph Gemini
        G["Live API<br/>gemini-live-2.5-flash-native-audio"]
    end

    B <-->|"WS: wss://..."| D
    D -->|"send_realtime(blob)"| E
    E -->|"Upstream"| F
    F <-->|"BIDI WS"| G
    F -->|"Downstream events"| D
```

### Live API Session Configuration

| Parameter                    | Value                                | Rationale                                                 |
| ---------------------------- | ------------------------------------ | --------------------------------------------------------- |
| `model`                      | `gemini-live-2.5-flash-native-audio` | Native audio for prosody, emotion, expressiveness         |
| `enable_affective_dialog`    | `True`                               | Detect child's excitement, confusion, boredom; adapt tone |
| `voice`                      | `Aoede` (primary)                    | Warm, clear tone suitable for children's storytelling     |
| `input_audio_format`         | `audio/pcm;rate=16000`               | 16-bit PCM, 16kHz, mono, little-endian                    |
| `output_audio_format`        | `audio/pcm;rate=24000`               | 24-bit PCM, 24kHz, mono                                   |
| `vad_sensitivity`            | Medium                               | Auto voice activity detection; allows natural pauses      |
| `session_resumption`         | Enabled                              | Resume on disconnect (token valid ~2 hours)               |
| `context_window_compression` | Enabled (sliding window)             | Extend sessions beyond default 10 minutes                 |
| `response_modalities`        | `["AUDIO"]`                          | Native audio output only (text via transcription)         |

### Audio Pipeline Specifications

| Direction           | Format  | Sample Rate | Bit Depth | Channels | Chunk Size                    |
| ------------------- | ------- | ----------- | --------- | -------- | ----------------------------- |
| **Client → Server** | Raw PCM | 16,000 Hz   | 16-bit    | Mono     | 50–100 ms (1,600–3,200 bytes) |
| **Server → Client** | Raw PCM | 24,000 Hz   | 16-bit    | Mono     | Streamed continuously         |

### Critical Limitation & Solution

> [!WARNING]
> **The native audio model outputs audio only — it cannot simultaneously return structured text or JSON in the same response.** This breaks a naive design where you'd expect both narration audio and story text from a single call.

**Solution — Dual-Channel Architecture:**

1. **Audio channel:** Live API narrates the story segment as expressive speech
2. **Text channel:** Live API's built-in **audio transcription** feature generates a text transcript of the narration
3. The transcript is sent to Agent 5 (Accessibility Adapter) for formatting
4. Formatted text is pushed to the client via the WebSocket alongside audio

This means the client receives **three concurrent streams** over the same WebSocket:

- Binary audio frames (for playback)
- JSON text messages (accessibility-formatted story text)
- JSON image messages (Base64-encoded illustrations)

### Barge-In Handling

When the child interrupts mid-narration:

1. Live API's VAD detects speech onset
2. API automatically cancels ongoing audio generation
3. Undelivered audio chunks are discarded server-side
4. Pending function calls (e.g., in-flight illustration requests) are **not** automatically cancelled — the orchestrator must handle this
5. New user utterance is processed with full session context retained

**Design Decision:** On barge-in, the orchestrator should cancel any in-flight `ParallelAgent` tasks (illustration, accessibility formatting) for the interrupted segment to avoid wasted API calls and stale output appearing on screen.

---

## 6. Image Generation Pipeline

### Model Selection

| Model                        | Resolution      | Speed | Cost               | Use Case                                      |
| ---------------------------- | --------------- | ----- | ------------------ | --------------------------------------------- |
| `gemini-2.5-flash-image`     | Up to 1024×1024 | ~2–4s | ~$0.039/image      | **Primary** — real-time story illustrations   |
| `gemini-3-pro-image-preview` | Up to 4096×4096 | ~5–8s | ~$0.134–0.24/image | Optional premium mode for high-quality output |

### Character Consistency Strategy

```mermaid
graph TD
    S1["Scene 1: Generate hero image"] --> REF["Store as reference_images[0]"]
    REF --> S2["Scene 2: Include ref image in prompt"]
    S2 --> REF2["Update reference pool"]
    REF2 --> S3["Scene 3: Include all refs (up to 14)"]

    style REF fill:#FFF3E0
    style REF2 fill:#FFF3E0
```

**Strategy:**

1. First scene generates the child-hero character based on profile (name, age, interests)
2. Generated image is stored in `session.state["reference_images"]`
3. Subsequent scene generations include prior character images as reference inputs
4. Gemini's reference image capability (supports up to 14 references) maintains visual consistency
5. Reference pool is managed as a sliding window — oldest non-essential references drop after 14

### Interleaved Output Configuration

For illustration generation, the Illustrator agent uses:

- `responseModalities: ["TEXT", "IMAGE"]`
- The TEXT portion returns alt-text for accessibility
- The IMAGE portion returns the Base64-encoded illustration
- Both arrive in a single API response, reducing latency vs. separate calls

### Content Safety

- All generated images include invisible **SynthID watermarks** (automatic with Gemini image models)
- System instructions for the Illustrator agent enforce child-safe content guidelines
- No photorealistic depictions of real children; hero character uses illustrated/cartoon style

---

## 7. Data Flow & Sequence Design

### Complete Request Lifecycle

```mermaid
sequenceDiagram
    actor Child
    participant Browser
    participant Gateway as WS Gateway (FastAPI)
    participant Queue as LiveRequestQueue
    participant Runner as ADK Runner
    participant Live as Gemini Live API
    participant SubAgents as Sub-Agents (2,3,4,5)

    Note over Child,Browser: Session Start
    Browser->>Gateway: WS Connect (wss://host/ws/session)
    Gateway->>Queue: Initialize LiveRequestQueue
    Gateway->>Runner: runner.run_live(agent, queue, session)
    Runner->>Live: BIDI WebSocket established

    Note over Child,Browser: Storytelling Loop
    Child->>Browser: Speaks into microphone
    Browser->>Gateway: Binary PCM audio chunks (50ms)
    Gateway->>Queue: queue.send_realtime(audio_blob)
    Queue->>Runner: Upstream audio → Live API
    Runner->>Live: Audio stream

    Live->>Runner: Function call: research_topic(...)
    Runner->>SubAgents: Dispatch to Research Agent
    SubAgents-->>Runner: Research results
    Runner->>Live: Function response (research data)

    Live->>Runner: Function call: generate_story(...)
    Runner->>SubAgents: Sequential → Story Architect
    SubAgents-->>Runner: Story segments

    par Parallel Processing
        Runner->>SubAgents: Illustrator (scene_desc)
        Runner->>SubAgents: Accessibility Adapter (text)
    end

    SubAgents-->>Gateway: Image data (Base64)
    SubAgents-->>Gateway: Formatted text (JSON)
    Gateway->>Browser: WS: image message
    Gateway->>Browser: WS: text message

    Runner->>Live: Narrate story segment
    Live->>Runner: Streaming audio response
    Runner->>Gateway: Audio chunks (24kHz PCM)
    Gateway->>Browser: WS: binary audio frames
    Browser->>Child: Audio playback + visuals
```

### ADK Event Types

The ADK `run_live()` method yields events of seven types. Here's how WonderTale handles each:

| Event Type               | Handler Action                                                            |
| ------------------------ | ------------------------------------------------------------------------- |
| `text`                   | Rare in native audio mode; log for debugging                              |
| `audio`                  | Forward PCM bytes to client WebSocket as binary frame                     |
| `transcription`          | Send to Accessibility Adapter; forward formatted result to client as JSON |
| `tool_call`              | Dispatch to appropriate sub-agent; return result to Live API              |
| `tool_call_cancellation` | Cancel in-flight sub-agent work (critical for barge-in)                   |
| `turn_complete`          | Signal client that agent turn is done; enable UI transition               |
| `error`                  | Log, attempt recovery; if fatal, gracefully close session                 |
| `interrupted`            | Handle barge-in cleanup                                                   |

---

## 8. Client Application Design

### Architecture: React + Vite Voice-First Web App

The client is a React 19 + TypeScript SPA built with Vite 7 and styled with TailwindCSS v4. Component architecture enables clean separation of audio capture, illustration display, and accessibility text rendering. The built output is served as static files from Cloud Run.

### UI Layout

```
┌─────────────────────────────────────────────────┐
│                    WonderTale                     │
│                                                   │
│  ┌───────────────────────────────────────────┐   │
│  │                                           │   │
│  │           ILLUSTRATION CANVAS             │   │
│  │         (generated scene images)          │   │
│  │                                           │   │
│  └───────────────────────────────────────────┘   │
│                                                   │
│  ┌───────────────────────────────────────────┐   │
│  │  ACCESSIBLE TEXT DISPLAY                  │   │
│  │  (dyslexia-friendly formatting,           │   │
│  │   progress indicator, short segments)     │   │
│  └───────────────────────────────────────────┘   │
│                                                   │
│              ┌──────────────┐                     │
│              │  🎤 SPEAK    │                     │
│              │   (pulsing)  │                     │
│              └──────────────┘                     │
│                                                   │
│  ● ● ● ○ ○    Story progress: 3 of 5 scenes     │
└─────────────────────────────────────────────────┘
```

### Client Responsibilities

| Component          | Technology                                                    | Purpose                                               |
| ------------------ | ------------------------------------------------------------- | ----------------------------------------------------- |
| **Audio Capture**  | `AudioWorklet` via custom React hook (`useAudioCapture`)      | Capture microphone at 16kHz, 16-bit PCM, mono         |
| **WebSocket**      | Custom React hook (`useWebSocket`)                            | Bidirectional communication with Cloud Run backend    |
| **Audio Playback** | `AudioContext` + `AudioWorklet` via hook (`useAudioPlayback`) | Buffer and play 24kHz PCM audio stream from server    |
| **Image Display**  | React component (`<IllustrationCanvas />`)                    | Render Base64 illustrations with Tailwind transitions |
| **Text Display**   | React component (`<AccessibleText />`)                        | Apply accessibility formatting via Tailwind utilities |
| **Progress**       | React component (`<StoryProgress />`)                         | Visual progress through story segments                |

### Audio Format Conversion Note

> [!IMPORTANT]
> Browser `MediaRecorder` typically outputs compressed formats (WebM/Opus). For the Live API's preferred raw PCM input, use an `AudioWorklet` or `ScriptProcessorNode` to capture raw samples from `getUserMedia()` at 16kHz. Down-sample from the browser's default 44.1kHz/48kHz using client-side resampling, OR send at the captured rate and let the Live API resample (specify the correct MIME type: `audio/pcm;rate=<actual_rate>`).

### Accessibility Styling System (TailwindCSS)

The client uses TailwindCSS utility classes composed dynamically via React state. Accessibility modes are managed through a React context (`AccessibilityProvider`) that applies conditional Tailwind classes:

| Mode              | Tailwind Strategy                                                | Effect                                                         |
| ----------------- | ---------------------------------------------------------------- | -------------------------------------------------------------- |
| **Dyslexia**      | Custom `font-dyslexia` class + `leading-[1.8]` + `tracking-wide` | OpenDyslexic font, 1.8x line height, 0.12em letter-spacing     |
| **ADHD**          | `max-w-prose` + animated progress component                      | Short segment display, animated progress dots, calming palette |
| **Autism**        | Consistent layout components + emotion badge components          | Predictable layout, emotion labels, minimal visual surprises   |
| **High Contrast** | `contrast-more` variant + custom theme                           | WCAG AAA contrast ratios, no transparency effects              |

These are additive — a child with both dyslexia and ADHD gets both mode contexts applied.

---

## 9. Infrastructure & Deployment

### Google Cloud Run Configuration

| Setting               | Value            | Rationale                                                 |
| --------------------- | ---------------- | --------------------------------------------------------- |
| **Container image**   | Python 3.11 slim | Minimal image for fast cold starts                        |
| **CPU**               | 2 vCPUs          | Sufficient for WebSocket handling + ADK orchestration     |
| **Memory**            | 1 GiB            | Comfortable for concurrent sessions                       |
| **Min instances**     | 1                | **Eliminate cold starts for demo** — critical             |
| **Max instances**     | 10               | Cost guard for hackathon                                  |
| **Request timeout**   | 3600s (60 min)   | Maximum Cloud Run timeout; needed for WebSocket longevity |
| **Concurrency**       | 80               | Default; each WebSocket is one concurrent request         |
| **Startup CPU boost** | Enabled          | Reduces cold start from ~400ms to ~200ms                  |
| **Region**            | `us-central1`    | Lowest latency to Gemini API endpoints                    |

### Deployment Architecture

```mermaid
graph LR
    subgraph GCP["Google Cloud Platform"]
        CR["Cloud Run Service<br/>(wondertale-backend)"]
        AR["Artifact Registry<br/>(Container Images)"]
        SM["Secret Manager<br/>(API Keys)"]
    end

    subgraph External
        GH["GitHub Repo"] -->|"Cloud Build"| AR
        AR -->|"Deploy"| CR
        SM -->|"Env vars"| CR
    end

    USERS["🌐 Users"] <-->|"WSS"| CR
```

### Environment Variables (via Secret Manager)

| Variable               | Purpose                   |
| ---------------------- | ------------------------- |
| `GOOGLE_API_KEY`       | Gemini API authentication |
| `GOOGLE_CLOUD_PROJECT` | GCP project ID            |
| `SESSION_SECRET`       | Session token signing     |

### Cold Start Mitigation Checklist

1. ✅ Set `min-instances: 1` (eliminates cold start entirely for demo)
2. ✅ Enable startup CPU boost
3. ✅ Use slim Python base image (no unnecessary OS packages)
4. ✅ Lazy-load non-critical modules
5. ✅ Pre-warm ADK agent definitions at startup (import-time initialization)

---

## 10. API Specifications & Constraints

### Gemini Live API Limits

| Constraint                    | Value                          | Impact                                                                       |
| ----------------------------- | ------------------------------ | ---------------------------------------------------------------------------- |
| **Max session duration**      | 10 min (default)               | Use context compression to extend; session resumption for reconnection       |
| **Context window**            | 128K input tokens              | Sufficient for full storytelling session                                     |
| **Max output tokens**         | 8,192–64,000 (model-dependent) | Narration is streamed, so output limit applies per turn                      |
| **Audio input rate**          | 16kHz, 16-bit PCM              | Must capture at this spec or let API resample                                |
| **Audio output rate**         | 24kHz, 16-bit PCM              | Client must play at this rate                                                |
| **Voices available**          | 30 HD voices, 24 languages     | Select one warm, child-appropriate voice                                     |
| **Barge-in**                  | Automatic (VAD-based)          | Children's speech patterns may trigger false positives; tune VAD sensitivity |
| **Resumption token validity** | ~2 hours after disconnect      | Allows child to pause and resume story                                       |

### Gemini Image Generation Limits

| Constraint           | Value                                                       |
| -------------------- | ----------------------------------------------------------- |
| **Resolution**       | Up to 1024×1024 (Flash), 4096×4096 (Pro)                    |
| **Reference images** | Up to 14 per request                                        |
| **Requires**         | Pay-as-you-go (Blaze) billing plan                          |
| **Safety**           | SynthID watermark auto-applied; child safety filters active |

### Rate Limits (Free Tier vs. Paid)

| Model                                | Free Tier RPM   | Paid Tier RPM       |
| ------------------------------------ | --------------- | ------------------- |
| `gemini-2.5-flash`                   | 10 RPM          | 2,000 RPM           |
| `gemini-2.5-flash-image`             | N/A (paid only) | Based on quota tier |
| `gemini-live-2.5-flash-native-audio` | Limited         | Based on quota tier |

> [!CAUTION]
> **Image generation requires the Blaze (pay-as-you-go) billing plan.** The free tier does not support `gemini-2.5-flash-image` or `gemini-3-pro-image-preview`. A billing account must be linked to the GCP project before development begins.

---

## 11. Session & State Management

### ADK Session State Schema

The ADK `session.state` dictionary is the shared memory across all agents within a session. Here is the planned state schema:

| Key                      | Type                                                                | Populated By        | Used By                                  |
| ------------------------ | ------------------------------------------------------------------- | ------------------- | ---------------------------------------- |
| `child_profile`          | `{ name, age, interests[], learning_differences[], reading_level }` | Client (onboarding) | All agents                               |
| `current_topic`          | `str`                                                               | Orchestrator        | Research, Story                          |
| `research_results`       | `{ facts[], sources[], summary }`                                   | Research Agent      | Story Architect                          |
| `story_segments`         | `[{ text, scene_desc, narrated }]`                                  | Story Architect     | Illustrator, Accessibility, Orchestrator |
| `current_segment_index`  | `int`                                                               | Orchestrator        | All agents                               |
| `reference_images`       | `[bytes]` (max 14)                                                  | Illustrator         | Illustrator (for consistency)            |
| `accessibility_settings` | `{ dyslexia: bool, adhd: bool, autism: bool, reading_level: str }`  | Client              | Accessibility Adapter                    |
| `conversation_history`   | Auto-managed by ADK                                                 | ADK                 | Live API context                         |

### Session Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Onboarding: Client connects
    Onboarding --> Active: Child profile submitted
    Active --> Researching: Child asks a question
    Researching --> Storytelling: Facts ready
    Storytelling --> Active: Segment narrated
    Active --> Interrupted: Barge-in detected
    Interrupted --> Researching: Follow-up question
    Interrupted --> Storytelling: "Continue the story"
    Active --> Paused: WebSocket disconnect
    Paused --> Active: Session resumed (token)
    Paused --> [*]: Token expired (2h)
    Active --> [*]: Session ended
```

### Session Resumption Flow

1. On connection, server sends `SessionResumptionUpdate` with a handle
2. If WebSocket drops (network switch, browser tab switch), client stores the resumption token
3. On reconnect, client sends the saved token in the connection handshake
4. Server restores full conversation context — story continues where it left off
5. Token remains valid for ~2 hours after last disconnect

---

## 12. Accessibility Architecture

### Universal Design for Learning (UDL) Mapping

WonderTale's architecture maps directly to the three UDL principles:

| UDL Principle                             | WonderTale Feature                                           | Agent Responsible                                  |
| ----------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------- |
| **Multiple Means of Representation**      | Audio narration + visual illustrations + formatted text      | Orchestrator + Illustrator + Accessibility Adapter |
| **Multiple Means of Action & Expression** | Voice input + barge-in interruptions + topic steering        | Orchestrator (Live API)                            |
| **Multiple Means of Engagement**          | Personalized stories + emotional narration + adaptive pacing | Story Architect + Orchestrator (affective dialog)  |

### Accessibility Feature Matrix

| Feature                         | Dyslexia | ADHD | Autism | Visual Impairment |
| ------------------------------- | :------: | :--: | :----: | :---------------: |
| OpenDyslexic font               |    ✅    |  —   |   —    |         —         |
| Increased line spacing (1.8x)   |    ✅    |  —   |   —    |         —         |
| Syllable highlighting           |    ✅    |  —   |   —    |         —         |
| Short segments (3–4 sentences)  |    ✅    |  ✅  |   —    |         —         |
| Visual progress indicators      |    —     |  ✅  |   ✅   |         —         |
| Predictable narrative structure |    —     |  —   |   ✅   |         —         |
| Emotion/social cue labels       |    —     |  —   |   ✅   |         —         |
| Expressive audio narration      |    ✅    |  ✅  |   ✅   |        ✅         |
| Character voices                |    —     |  ✅  |   —    |        ✅         |
| Image alt-text descriptions     |    —     |  —   |   —    |        ✅         |
| High-contrast mode              |    ✅    |  —   |   —    |        ✅         |

### Child Onboarding Flow

Before storytelling begins, the client collects a minimal profile. This is done through the voice interface itself ("Hi! What's your name? What do you love learning about?") or through a simple visual form for parents/teachers. The profile feeds directly into `session.state["child_profile"]` and `session.state["accessibility_settings"]`.

---

## 13. Risk Register & Mitigation

| #   | Risk                                                                        | Severity | Likelihood | Mitigation                                                                                                                                    |
| --- | --------------------------------------------------------------------------- | -------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Live API latency spikes** cause dead air during narration                 | High     | Medium     | Orchestrator fills gaps with conversational filler ("Hmm, let me think about that..."); pre-generate next segment while narrating current one |
| 2   | **Image generation fails** or returns safety-filtered result                | Medium   | Medium     | Graceful degradation: story continues without illustration; retry with modified prompt; have 3–5 fallback generic storybook images            |
| 3   | **Child's speech not recognized** (unclear pronunciation, background noise) | High     | High       | Tune VAD sensitivity; use affective dialog to detect confusion; prompt child to repeat; lower noise floor threshold                           |
| 4   | **Session timeout** (10 min default) interrupts story                       | Medium   | High       | Enable context window compression (sliding window); implement session resumption; design stories in 8-min arcs                                |
| 5   | **Cost overrun** from image generation during development                   | Low      | Medium     | Use free tier for text agents; budget image generation calls; implement per-session image generation cap (max 8 images/session)               |
| 6   | **Barge-in false positives** from ambient noise                             | Medium   | Medium     | Increase VAD sensitivity threshold for noisy environments; add manual "press to talk" fallback mode                                           |
| 7   | **Function calling reliability** in native audio mode                       | Medium   | Medium     | Native audio has improved but less reliable tool use than half-cascade; keep function schemas simple and well-typed; test thoroughly          |
| 8   | **WebSocket disconnect** during Cloud Run scaling events                    | Low      | Low        | Session resumption tokens; client auto-reconnect with exponential backoff                                                                     |
| 9   | **Audio format mismatch** (browser sample rate ≠ 16kHz)                     | Medium   | High       | Client-side resampling via AudioWorklet; OR send at native rate with correct MIME type and let API resample                                   |
| 10  | **Demo failure** during live recording                                      | Critical | Low        | **Pre-record a backup demo video**; have a scripted fallback conversation that exercises the happiest path                                    |

---

## 14. Cost Model

### Per-Session Estimate (10 minutes, 5 story segments)

| API Call                                            | Quantity                   | Unit Cost                      | Session Cost |
| --------------------------------------------------- | -------------------------- | ------------------------------ | ------------ |
| Live API audio (native)                             | 10 min                     | ~$0.006/min (estimated)        | ~$0.06       |
| Gemini Flash LLM (research + story + accessibility) | ~15 calls × ~2K tokens avg | $0.30/M input + $2.50/M output | ~$0.04       |
| Gemini Flash Image generation                       | 5 images                   | ~$0.039/image                  | ~$0.20       |
| Google Search grounding                             | 2–3 queries                | Included with Gemini           | $0.00        |
| **Total per session**                               |                            |                                | **~$0.30**   |

### Development Phase Budget

| Phase                        | Estimated Sessions | Estimated Cost |
| ---------------------------- | ------------------ | -------------- |
| Development & testing        | ~200 sessions      | ~$60           |
| Demo recording               | ~20 sessions       | ~$6            |
| Buffer                       | —                  | ~$34           |
| **Total development budget** |                    | **~$100**      |

> [!NOTE]
> Cloud Run free tier includes 180,000 vCPU-seconds, 360,000 GiB-seconds, and 2M requests per month — more than sufficient for hackathon development. The primary cost driver is **image generation**, which requires Blaze billing.

---

## 15. Development Roadmap

### Phase Overview

```mermaid
gantt
    title WonderTale Development Timeline
    dateFormat  YYYY-MM-DD
    axisFormat  %b %d

    section Phase 0: Foundation
    GCP project setup & billing          :p0a, 2026-02-25, 1d
    ADK scaffold & Live API hello world  :p0b, after p0a, 2d
    Client WebSocket + audio capture     :p0c, after p0a, 2d

    section Phase 1: Voice Pipeline
    Orchestrator agent + Live API BIDI   :p1a, after p0b, 3d
    Audio playback on client             :p1b, after p0c, 2d
    End-to-end voice conversation        :p1c, after p1a, 1d

    section Phase 2: Intelligence
    Research Agent + Google Search       :p2a, after p1c, 2d
    Story Architect agent                :p2b, after p2a, 2d
    Function calling integration         :p2c, after p2b, 1d

    section Phase 3: Multimodal
    Illustrator agent + image gen        :p3a, after p2c, 2d
    Accessibility Adapter agent          :p3b, after p2c, 2d
    Client image + text display          :p3c, after p3a, 1d

    section Phase 4: Polish
    Character consistency (ref images)   :p4a, after p3c, 2d
    Session resumption + compression     :p4b, after p3c, 1d
    UI aesthetics + accessibility CSS    :p4c, after p3b, 2d
    Barge-in edge cases                  :p4d, after p4a, 1d

    section Phase 5: Demo
    Script writing                       :p5a, after p4c, 1d
    Demo recording (5+ takes)            :p5b, after p5a, 2d
    Devpost submission                   :p5c, after p5b, 1d
```

### Phase Details

#### Phase 0 — Foundation (Days 1–3)

**Goal:** Prove the core connectivity works end-to-end.

| Task                                                | Deliverable                                          |
| --------------------------------------------------- | ---------------------------------------------------- |
| Create GCP project, enable APIs, link Blaze billing | Working API key with all required APIs enabled       |
| Scaffold ADK project (Python, FastAPI)              | `main.py` with health check endpoint on Cloud Run    |
| Implement "echo" Live API session                   | Send audio → receive audio back via ADK `run_live()` |
| Client: WebSocket connection + microphone capture   | Browser captures PCM and sends to server             |
| Client: Audio playback from WebSocket               | Browser plays PCM received from server               |

**Exit Criterion:** A user can speak into the browser, audio is sent to Gemini Live API via ADK, and the model's voice response plays back in the browser.

---

#### Phase 1 — Voice Pipeline (Days 3–6)

**Goal:** A conversational storytelling agent that listens and responds expressively.

| Task                                                      | Deliverable                                            |
| --------------------------------------------------------- | ------------------------------------------------------ |
| Configure Orchestrator agent with storyteller personality | System instructions, voice selection, affective dialog |
| Implement `LiveRequestQueue` upstream pipeline            | Client audio → queue → Live API                        |
| Implement downstream event handling                       | Live API audio/transcription/tool events → client      |
| Test barge-in behavior                                    | Child can interrupt; agent responds naturally          |
| Basic client UI (microphone button, status indicator)     | Functional voice-first interface                       |

**Exit Criterion:** A natural voice conversation with a warm storytelling personality, including barge-in support.

---

#### Phase 2 — Intelligence (Days 6–10)

**Goal:** Stories are grounded in real facts, personalized, and structured for neurodiverse learners.

| Task                                                   | Deliverable                                                     |
| ------------------------------------------------------ | --------------------------------------------------------------- |
| Implement Research Agent with Google Search grounding  | Factual queries return age-appropriate results                  |
| Implement Story Architect with segment structure       | Stories in 3–4 sentence chunks with scene descriptions          |
| Wire function calling: Orchestrator → Research → Story | End-to-end pipeline: child asks → facts found → story generated |
| Populate `session.state` with child profile            | Profile drives story personalization                            |
| Design story segment schema                            | JSON structure for segments, scene descriptions, metadata       |

**Exit Criterion:** Child says "Tell me about volcanoes" → agent researches real facts → narrates a personalized adventure story with real science.

---

#### Phase 3 — Multimodal Output (Days 10–13)

**Goal:** Stories come alive with illustrations and accessible text.

| Task                                                          | Deliverable                                                 |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| Implement Illustrator Agent with `gemini-2.5-flash-image`     | Custom illustrations per scene                              |
| Implement Accessibility Adapter                               | Formatted text with dyslexia/ADHD/autism adaptations        |
| Wire `ParallelAgent` for simultaneous image + text generation | Both outputs generated concurrently while narration streams |
| Client: illustration canvas with transitions                  | Images appear with smooth fade-in as narration plays        |
| Client: accessible text display with dynamic CSS              | Text formatted based on accessibility settings              |

**Exit Criterion:** Full multimodal experience — child hears narration, sees illustrations, reads accessibility-formatted text, all synchronized.

---

#### Phase 4 — Polish (Days 13–16)

**Goal:** Production-quality experience that impresses judges.

| Task                                       | Deliverable                                                                |
| ------------------------------------------ | -------------------------------------------------------------------------- |
| Character consistency via reference images | Same hero character across all scene illustrations                         |
| Session resumption                         | Stories can pause and resume; sessions extend beyond 10 min                |
| Accessibility CSS polish                   | OpenDyslexic font loading, smooth segment transitions, progress indicators |
| UI aesthetics                              | Dark mode option, vibrant colors, micro-animations, professional feel      |
| Edge case handling                         | Graceful fallbacks for API errors, timeouts, safety filters                |

**Exit Criterion:** Demo-ready product with no visible rough edges.

---

#### Phase 5 — Demo (Days 16–18)

**Goal:** A 4-minute video that makes judges lean back and say "This is special."

| Task                                                            | Deliverable                                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Write demo script (follow blueprint in WonderTale.md)           | Timed script: 0:00–0:40 hook, 0:40–2:30 demo, 2:30–3:15 arch, 3:15–4:00 impact |
| Record 5+ takes with best microphone available                  | High-quality audio/video                                                       |
| Edit and upload to YouTube                                      | Processing complete well before deadline                                       |
| Write Devpost submission (description, screenshots, tech stack) | Complete submission page                                                       |

**Exit Criterion:** Submitted. 🎯

---

## 16. Demo Engineering Plan

### Pre-Demo Preparation

| Item                       | Action                                                                           |
| -------------------------- | -------------------------------------------------------------------------------- |
| **Pre-warm instance**      | Hit the Cloud Run endpoint 5 min before recording to ensure no cold start        |
| **Pre-load child profile** | "Maya, age 8, loves dinosaurs and space, dyslexia + ADHD" — hardcode for demo    |
| **Pre-seed search cache**  | Run "dinosaurs extinction" query beforehand so research agent responds instantly |
| **Test phrase**            | "Tell me about what happened to the dinosaurs!" — rehearsed and tested           |
| **Backup recording**       | Have a pre-recorded screencast of the happy path as insurance                    |
| **Quiet environment**      | Record in silent room to avoid barge-in false positives                          |

### Demo Talking Points (Architecture Flash — 45 seconds)

Present this architecture diagram during the 2:30–3:15 segment:

> "Five specialized agents orchestrated through Google ADK:
>
> 1. A **Conversation Orchestrator** on the Gemini Live API — that's the voice you heard
> 2. A **Research Agent** grounded in Google Search — those were real paleontological facts
> 3. A **Story Architect** that wove facts into Maya's personalized adventure
> 4. An **Illustrator** using Gemini's native image generation — those were generated in real-time
> 5. An **Accessibility Adapter** — that's why the text used dyslexia-friendly formatting
>
> All hosted on Google Cloud Run."

### Screenshots Needed for Devpost

1. WonderTale UI showing illustration + accessible text during narration
2. Architecture diagram (the mermaid diagram from Section 2)
3. Google Cloud Console showing Cloud Run deployment
4. Side-by-side: standard text vs. accessibility-formatted text

---

## 17. Decision Log

| #   | Decision                                                                             | Rationale                                                                                                                                                      | Date       |
| --- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| D1  | Use **native audio** over half-cascade                                               | Expressiveness and prosody are the core "wow factor" for a storytelling product. Half-cascade loses emotional nuance.                                          | 2026-02-24 |
| D2  | Use **`gemini-2.5-flash-image`** over Imagen 3                                       | Interleaved text+image output, character consistency via reference images, conversational editing — all in one model. Imagen 3 is standalone.                  | 2026-02-24 |
| D3  | Use **Python + FastAPI** over Node.js                                                | ADK Python SDK has the most mature BIDI streaming support (`adk-samples/python/agents/bidi-demo`).                                                             | 2026-02-24 |
| D4  | Use **React 19 + Vite 7 + TailwindCSS v4** for client                                | Component architecture cleanly separates audio, illustration, and accessibility concerns. Vite provides fast HMR. TailwindCSS enables rapid, polished styling. | 2026-02-24 |
| D5  | **Dual-channel** architecture (audio + transcription)                                | Native audio model cannot return structured text alongside audio. Transcription feature provides the text channel for accessibility formatting.                | 2026-02-24 |
| D6  | **Function calling** from Orchestrator to sub-agents (not agent-to-agent delegation) | Live API must remain the single audio stream owner. Sub-agents contribute content that flows through the Orchestrator.                                         | 2026-02-24 |
| D7  | **Cloud Run** over Vertex AI Agent Engine                                            | Simpler deployment for hackathon; direct WebSocket support; generous free tier. Agent Engine adds unnecessary abstraction.                                     | 2026-02-24 |
| D8  | Set **min-instances: 1** on Cloud Run                                                | Eliminates cold start for demo reliability. Small ongoing cost is justified for hackathon.                                                                     | 2026-02-24 |
| D9  | **Sliding window** context compression                                               | Enables sessions beyond 10 minutes without losing recent conversational context.                                                                               | 2026-02-24 |
| D10 | Cap images at **8 per session**                                                      | Controls cost (~$0.31/session) while providing enough illustrations for a complete story arc.                                                                  | 2026-02-24 |

---

> **Next step:** Set up GCP project, enable all required APIs, and build the Phase 0 "echo" proof-of-concept to validate the end-to-end audio pipeline before investing in agent logic.
