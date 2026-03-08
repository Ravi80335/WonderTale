# How I Built WonderTale: A Real-Time AI Storyteller Using Gemini Live API and Google ADK

*This article was created for the purposes of entering the [Gemini Live Agent Challenge](https://devpost.com/) hackathon. #GeminiLiveAgentChallenge*

---

A child says "Tell me about volcanoes!" — and within seconds, an AI companion researches real facts, writes a personalized adventure where the child is the hero, generates custom illustrations, and narrates the story with an expressive voice. All in real-time, through a continuous conversation.

This is **WonderTale** — and here's how I built it with Google AI models and Google Cloud.

## The Idea

I wanted to build something that would make a real difference for children — especially those who learn differently. Kids with dyslexia, ADHD, or autism often struggle with traditional reading formats. What if an AI could adapt the entire storytelling experience to each child's needs?

The Gemini Live API's bidirectional audio streaming made this possible. Instead of a text chatbot, WonderTale is a voice companion — children speak naturally, and the AI responds with warm, expressive narration.

## The Architecture: Six Agents, One Voice

WonderTale isn't a single AI call. It's an orchestrated pipeline of six specialized agents, all coordinated through **Google ADK** (Agent Development Kit):

**1. Orchestrator Agent** — The voice interface, powered by the **Gemini Live API** (`gemini-2.5-flash-native-audio-preview`). It manages the conversation, decides when to research, when to generate a story, and when to ask a wonder question. It uses the Aoede voice — warm, clear, and child-friendly.

**2. Research Agent** — Uses **Gemini 2.5 Flash** + **Google Search** to find real, verified facts about whatever topic the child chose. Temperature set to 0.3 for factual accuracy.

**3. Story Architect** — Takes those facts and weaves them into a personalized adventure where the child is the hero. **Gemini 2.5 Flash** at temperature 0.9 for creative storytelling.

**4. Prompt Architect** — Translates story paragraphs into rich artistic prompts for image generation. A subtle but critical role.

**5. Choices Agent** — Generates two narrative branches so the child steers the adventure. "Do you explore the lava cave, or climb to the summit?"

**6. Quiz Agent** — Creates comprehension questions tied to the real facts — learning disguised as play.

The key architectural decision was using **Google ADK's `run_live`** for the Orchestrator (bidirectional audio streaming) and **`run_async`** for all sub-agents (text-mode, fast, focused). ADK's `FunctionTool` mechanism lets the Orchestrator call `research_topic()` and `generate_story()` as tool invocations — the sub-agents are completely isolated from the audio session.

## The Side-Channel: Why Narration Never Waits

Here's the problem: Gemini Image Generation takes 5-15 seconds per illustration. If illustration generation blocked the audio stream, the child would hear dead silence. Unacceptable.

The solution was a **three-coroutine architecture** per WebSocket connection:

- **upstream** — microphone PCM → Gemini Live API
- **downstream** — Gemini Live events → client (audio, transcriptions, tool signals)
- **drain** — per-session `asyncio.Queue` → client (illustrations, text, choices, quiz)

The drain coroutine runs on a completely independent side-channel. After the Story Architect completes, four parallel streams launch simultaneously:

1. The Orchestrator narrates a vivid spoken summary (audio BIDI)
2. Accessibility text segments push through the media queue
3. The Prompt Architect → **Gemini Image Generation** (`gemini-2.5-flash-image`) pipeline generates illustrations
4. The Choices Agent and Quiz Agent produce interactive content

The child hears the story while the illustration fades in behind the text. Everything arrives as fast as it can, independently.

## The Hardest Bug: Getting Gemini Live to Call Tools from Audio

The native audio model delivers an incredible voice experience. But I discovered it's significantly less reliable at triggering function calls from audio input alone compared to text input. A child would say "tell me about volcanoes" and the model would respond enthusiastically — but never call `research_topic()`.

The fix was a multi-layered reinforcement pattern:

1. **Text shadow injection** — when the child speaks, I intercept the audio transcription and inject a parallel text turn into the BIDI stream
2. **System-framing** — wrapping the topic as a `[SYSTEM: ...]` instruction to force the tool-calling path
3. **Retry nudges** — if the model completes its excitement sentence without calling the tool, inject follow-up nudges
4. **Audio suppression** — temporarily drop incoming PCM chunks during text injection to prevent VAD from resetting the model's attention

This was the single most time-consuming part of the build and required days of iteration. But it works reliably now — the child speaks, the agent responds with excitement, and research starts within seconds.

## Accessibility: Designed with Neurodiversity in Mind

Every story in WonderTale is delivered in multiple formats simultaneously:

- **Audio** — full narration with character voices and emotional expression (via Gemini Live's affective dialog)
- **Visual** — custom AI-generated illustrations per scene
- **Text** — accessibility-formatted paragraphs with options for:
  - OpenDyslexic font with increased letter/word spacing
  - ADHD pacing — short segments with word-by-word reveal and progress indicators
  - Predictable narrative scaffolding for children on the autism spectrum

A Parent Dashboard lets caregivers configure these settings per child.

## The Google Cloud Stack

| Service | Purpose |
|---|---|
| **Google ADK** | Multi-agent orchestration — the backbone of the entire pipeline |
| **Gemini Live API** | Bidirectional audio streaming with the Orchestrator |
| **Gemini 2.5 Flash** | Powers all 5 text-mode sub-agents |
| **Gemini Image Generation** | Per-scene illustration creation |
| **Google Search** (via ADK) | Real-world fact grounding |
| **Google Cloud Run** | Serverless WebSocket hosting |
| **Google Cloud SQL** | PostgreSQL for story persistence |

## What I Learned

**Google ADK is the real enabler.** Without ADK's `run_live` / `run_async` abstraction, managing bidirectional audio streaming while orchestrating five sub-agents would have been orders of magnitude harder. The `FunctionTool` mechanism makes it natural to define agent capabilities as Python functions.

**The Gemini Live API is extraordinary for voice UX.** Affective dialog, barge-in support, session resumption, context window compression — these aren't just features, they're what make the difference between a demo and something a child would actually want to use.

**Multimodal output requires multimodal architecture.** You can't treat text, audio, images, and interactive elements as a single stream. Each modality has different latency characteristics. The side-channel pattern — audio on the BIDI stream, everything else on an async queue — was the key insight.

## Try It

WonderTale is open source: [GitHub Repository](https://github.com/)

You only need a Google AI API key to run it locally — no database, no cloud storage required. The app gracefully degrades when optional services are absent.

---

*Built for the Gemini Live Agent Challenge on Devpost. #GeminiLiveAgentChallenge*
