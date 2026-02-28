"""
WonderTale — Story Choices Tool

Generates 2 story continuation choices as a background task after story
generation. Results are pushed directly to the client via the per-session
media queue as a `story_choices` message — the orchestrator never sees them.

Pattern mirrors illustration_tool.py: asyncio background task with graceful
degradation (failures are logged, story continues uninterrupted).
"""

import asyncio
import json
import re

from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

from agents.choices import choices_agent
from db import get_db, crud
from sessions.media_queue import push


def _extract_json(text: str) -> list:
    """Extract JSON array from model response, tolerating markdown fences."""
    # Strip markdown code fences if present
    cleaned = re.sub(r"```(?:json)?", "", text).strip()
    # Find first '[' ... ']' block
    start = cleaned.find("[")
    end = cleaned.rfind("]")
    if start == -1 or end == -1:
        raise ValueError(f"No JSON array found in response: {text[:200]}")
    return json.loads(cleaned[start : end + 1])


async def _run_choices_agent(
    story_text: str, topic: str, child_name: str, child_age: int
) -> list:
    """Run the choices agent and return parsed choices list."""
    session_service = InMemorySessionService()
    runner = Runner(
        agent=choices_agent,
        app_name="wondertale_choices",
        session_service=session_service,
    )
    session = await session_service.create_session(
        app_name="wondertale_choices",
        user_id="system",
    )

    # Truncate story to keep prompt focused (first 1200 chars covers 3-5 paragraphs)
    story_snippet = story_text[:1200]

    prompt = (
        f"Generate 2 story continuation choices for this adventure:\n\n"
        f"**Topic:** {topic}\n"
        f"**Child:** {child_name}, age {child_age}\n\n"
        f"**Story so far:**\n{story_snippet}\n\n"
        f"Output ONLY the JSON array of 2 choices."
    )

    content = types.Content(role="user", parts=[types.Part(text=prompt)])
    response_text = ""

    async for event in runner.run_async(
        user_id="system",
        session_id=session.id,
        new_message=content,
    ):
        if event.content and event.content.parts:
            for part in event.content.parts:
                if part.text and not event.partial:
                    response_text = part.text

    await runner.close()
    return _extract_json(response_text)


async def generate_story_choices(
    story_text: str,
    topic: str,
    child_name: str,
    child_age: int,
    session_id: str,
    story_id: str | None = None,
) -> None:
    """
    Background task: generate 2 story choices and push to client.

    Called via asyncio.create_task() from story_tool.py after story generation.
    A short delay ensures the story narration starts before choices appear.
    Failures are caught and logged — story continues without choices.
    """
    # Wait so story narration has started before choices arrive
    await asyncio.sleep(3.0)

    print(f"[Choices] 🔀 Generating story choices for: {child_name} / {topic}")
    try:
        choices = await _run_choices_agent(story_text, topic, child_name, child_age)

        # Validate structure
        validated = []
        for c in choices[:2]:
            if isinstance(c, dict) and "label" in c and "description" in c:
                validated.append({
                    "label": str(c.get("label", "")),
                    "description": str(c.get("description", "")),
                    "story_direction": str(c.get("story_direction", "")),
                })

        if not validated:
            print("[Choices] ⚠️  No valid choices parsed — skipping")
            return

        if story_id:
            import uuid
            async with get_db() as db:
                if db:
                    await crud.save_choices(db, story_id=uuid.UUID(story_id), choices=validated)

        await push(session_id, {
            "type": "story_choices",
            "choices": validated,
        })
        print(f"[Choices] ✅ {len(validated)} choices pushed to client")

    except Exception as e:
        print(f"[Choices] ❌ Error generating choices: {e}")
