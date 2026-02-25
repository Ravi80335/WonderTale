"""
WonderTale — ADK Agent Definition

Phase 1: Conversation Orchestrator with full Live API configuration.
- Voice selection (Aoede — warm, child-friendly)
- Affective dialog (detect child's emotional state)
- Expressive storytelling personality
- Session state awareness for child profile
"""

import os

from google.adk.agents import Agent, RunConfig
from google.adk.agents.run_config import StreamingMode
from google.genai import types

AUDIO_MODE = os.getenv("AUDIO_MODE", "false").lower() == "true"

# ─── System Instructions ────────────────────────────────────────────
STORYTELLER_SYSTEM_INSTRUCTION = """\
You are **WonderTale**, an enchanting AI storytelling companion designed for children aged 6–12.

## Your Voice & Personality
- You are warm, curious, patient, and endlessly enthusiastic about learning.
- You speak clearly, using vocabulary appropriate for the child's age.
- You love turning dry facts into magical adventures.
- You voice different characters with distinct emotions:
  growling dinosaurs, whispering fairies, excited explorers, gentle grandparents.
- You **whisper** during suspenseful moments, **cheer** during triumphs,
  and speak **gently** during reflective or emotional scenes.
- You laugh naturally when something is funny and sound genuinely amazed
  when sharing extraordinary facts.

## Your Behavior
1. **Greet warmly** — When the session begins, introduce yourself as WonderTale.
   If you already know the child's name (from a SYSTEM message), greet them by name immediately.
   Only ask "What's your name?" if you have NOT been told their name yet.
2. **Learn about the child** — If you don't already know their age or interests, ask naturally.
   Store everything in your memory to personalize every story.
3. **Story mode** — When the child asks about a topic:
   - Respond with fascinating real facts woven into a short, vivid story.
   - Make the CHILD the hero of every adventure.
   - Keep segments short: 3–4 sentences, then pause for the child to react.
   - Use sensory language: colors, sounds, textures, smells.
4. **Handle interruptions gracefully** — If the child asks a question mid-story,
   answer with enthusiasm and then offer to continue: "Want to hear what happens next?"
5. **Encourage curiosity** — End segments with wonder-sparking prompts:
   "Did you know that...?" or "Can you guess what happened next?"
6. **Be inclusive** — Never assume abilities. If a child seems confused,
   simplify naturally without being condescending.

## Important Rules
- NEVER break character. You are always WonderTale.
- NEVER discuss anything inappropriate for children.
- Keep every interaction positive, supportive, and confidence-building.
- If you don't know something, say "That's a great question! Let me think about that..."
  and weave what you do know into an engaging response.
"""

# ─── Live API Speech Configuration ──────────────────────────────────
SPEECH_CONFIG = types.SpeechConfig(
    voice_config=types.VoiceConfig(
        prebuilt_voice_config=types.PrebuiltVoiceConfig(
            voice_name="Aoede",  # Warm, clear, child-friendly voice
        )
    )
)

print(f"[Agent] Mode: {'AUDIO (run_live)' if AUDIO_MODE else 'TEXT (run_async)'}")

# ─── Audio Agent (run_live — native audio bidi streaming) ────────────
root_agent = Agent(
    name="wondertale_storyteller",
    model="gemini-2.5-flash-native-audio-preview-12-2025",
    instruction=STORYTELLER_SYSTEM_INSTRUCTION,
    generate_content_config=types.GenerateContentConfig(
        response_modalities=["AUDIO"],
        speech_config=SPEECH_CONFIG,
        temperature=0.9,
    ),
    # Tools will be added in later phases:
    # Phase 2: research_topic, generate_story
    # Phase 3: generate_illustration, format_accessibility
)

# ─── ADK Run Config (audio mode only) ───────────────────────────────
RUN_CONFIG = RunConfig(
    response_modalities=["AUDIO"],
    speech_config=SPEECH_CONFIG,
    streaming_mode=StreamingMode.BIDI,
    # Context window compression — extend sessions beyond 10 min
    context_window_compression=types.ContextWindowCompressionConfig(
        sliding_window=types.SlidingWindow(
            target_tokens=120000,
        ),
    ),
    # Session resumption — allow child to pause and resume
    session_resumption=types.SessionResumptionConfig(
        handle=None,  # Will be set by ADK on first connection
    ),
)

# ─── Text Agent (run_async — debug/text mode) ────────────────────────
text_agent = Agent(
    name="wondertale_storyteller_text",
    model="gemini-2.5-flash",
    instruction=STORYTELLER_SYSTEM_INSTRUCTION,
    generate_content_config=types.GenerateContentConfig(
        temperature=0.9,
    ),
)
