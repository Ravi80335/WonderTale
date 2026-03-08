"""
WonderTale — Prompt Architect Tool

Generates a rich, multi-segment artistic prompt for image generation by
running the Prompt Architect Agent over all chapter segments at once.

Called as an awaited step inside _generate_illustrations_sequentially()
in story_tool.py — before the Gemini image model is invoked.

Pattern mirrors choices_tool.py: ADK Runner wrapping a sub-agent.
Falls back to a richer basic prompt on any failure so illustration never blocks.
"""

import logging

from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

from agents.illustration_architect import illustration_architect_agent

logger = logging.getLogger(__name__)

_FALLBACK_STYLE = (
    "Luminous watercolor and gouache, warm magical palette, whimsical dreamlike quality, "
    "rich detail, painterly texture. No text or letters in the image. "
    "Square format (1:1). Full bleed — scene fills the entire canvas edge-to-edge with "
    "no borders, no white margins, no padding, no vignette fade to white. "
    "Child-safe, magical realism."
)


def _fallback_prompt(segments: list[str], topic: str, child_name: str) -> str:
    """Multi-segment fallback — richer than the old single-segment _build_image_prompt."""
    panels = []
    for i, seg in enumerate(segments[:3]):
        snippet = seg[:120].rstrip()
        if len(seg) > 120:
            snippet += "..."
        panels.append(f"Panel {i + 1}: {snippet}")

    return (
        f"Children's storybook illustration. Triptych of three key moments from "
        f"{child_name}'s adventure in the world of {topic}. "
        + " | ".join(panels)
        + f". {_FALLBACK_STYLE}"
    )


async def generate_artistic_prompt(
    segments: list[str],
    topic: str,
    child_name: str,
    child_age: int = 8,
) -> str:
    """
    Run the Prompt Architect Agent over all chapter segments and return
    a single artistic prompt string ready for the image generation model.

    Uses all segments from the current chapter (typically 3-5 paragraphs)
    to synthesize one cohesive triptych/panoramic illustration prompt.

    Falls back gracefully on any failure — illustration pipeline never blocks.
    """
    logger.info("[PromptArchitect] 🎨 Generating prompt from %d segments (topic: %s)", len(segments), topic)

    try:
        session_service = InMemorySessionService()
        runner = Runner(
            agent=illustration_architect_agent,
            app_name="wondertale_illustration_architect",
            session_service=session_service,
        )
        session = await session_service.create_session(
            app_name="wondertale_illustration_architect",
            user_id="system",
        )

        # Format segments as a clearly numbered list for the agent
        segments_block = "\n\n".join(
            f"[Segment {i + 1}]\n{seg.strip()}" for i, seg in enumerate(segments)
        )

        prompt = (
            f"Chapter details:\n"
            f"- Topic: {topic}\n"
            f"- Hero: {child_name}, age {child_age}\n"
            f"- Segments in this chapter: {len(segments)}\n\n"
            f"Chapter segments:\n{segments_block}\n\n"
            f"Generate the artistic illustration prompt now."
        )

        content = types.Content(role="user", parts=[types.Part(text=prompt)])
        response_text = ""

        async for event in runner.run_async(
            user_id="system",
            session_id=session.id,
            new_message=content,
        ):
            if event.is_final_response() and event.content and event.content.parts:
                for part in event.content.parts:
                    if part.text:
                        response_text += part.text

        await runner.close()

        if response_text.strip():
            logger.info("[PromptArchitect] ✅ Prompt ready (%d chars)", len(response_text))
            return response_text.strip()

        logger.warning("[PromptArchitect] ⚠️  Empty response — using fallback prompt")
        return _fallback_prompt(segments, topic, child_name)

    except Exception as exc:
        logger.error("[PromptArchitect] ❌ Error: %s — using fallback prompt", exc)
        return _fallback_prompt(segments, topic, child_name)
