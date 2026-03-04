"""
WonderTale — Quiz Tool

Generates 2-3 multiple-choice quiz questions about the story as a background
task. Results are pushed directly to the client via the per-session media queue
as a `quiz_data` message — shown in the Discover panel.

Pattern mirrors illustration_tool.py: asyncio background task with graceful
degradation.
"""

import asyncio
import json
import re

from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

from agents.quiz import quiz_agent
from db import get_db, crud
from sessions.media_queue import push


def _extract_json(text: str) -> list:
    """Extract JSON array from model response, tolerating markdown fences."""
    cleaned = re.sub(r"```(?:json)?", "", text).strip()
    start = cleaned.find("[")
    end = cleaned.rfind("]")
    if start == -1 or end == -1:
        raise ValueError(f"No JSON array found in response: {text[:200]}")
    return json.loads(cleaned[start : end + 1])


async def _run_quiz_agent(
    story_text: str, research_facts: str, child_name: str, child_age: int
) -> list:
    """Run the quiz agent and return parsed questions list."""
    session_service = InMemorySessionService()
    runner = Runner(
        agent=quiz_agent,
        app_name="wondertale_quiz",
        session_service=session_service,
    )
    session = await session_service.create_session(
        app_name="wondertale_quiz",
        user_id="system",
    )

    # Keep prompts focused
    story_snippet = story_text[:1500]
    facts_snippet = research_facts[:600] if research_facts else "No additional facts."

    prompt = (
        f"Create a quiz for this story:\n\n"
        f"**Child:** {child_name}, age {child_age}\n\n"
        f"**Story:**\n{story_snippet}\n\n"
        f"**Research Facts:**\n{facts_snippet}\n\n"
        f"Output ONLY the JSON array of 2-3 quiz questions."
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


async def generate_quiz(
    story_text: str,
    research_facts: str,
    child_name: str,
    child_age: int,
    session_id: str,
    story_id: str | None = None,
) -> None:
    """
    Background task: generate quiz questions and push to client.

    Called via asyncio.create_task() from story_tool.py after story generation.
    A longer delay ensures the child is engaged with the story before quiz is ready.
    Failures are caught and logged — Discover panel degrades gracefully without quiz.
    """
    # Wait longer than choices so quiz is ready when child opens Discover
    await asyncio.sleep(6.0)

    print(f"[Quiz] 🧠 Generating quiz for: {child_name}")
    try:
        questions = await _run_quiz_agent(story_text, research_facts, child_name, child_age)

        validated = []
        for q in questions[:3]:
            if not isinstance(q, dict):
                continue
            question = str(q.get("question", "")).strip()
            options = q.get("options", [])
            answer_idx = q.get("answer_idx", 0)
            hint = str(q.get("hint", "")).strip()

            if (
                question
                and isinstance(options, list)
                and len(options) == 3
                and isinstance(answer_idx, int)
                and 0 <= answer_idx <= 2
            ):
                validated.append({
                    "question": question,
                    "options": [str(o) for o in options],
                    "answer_idx": answer_idx,
                    "hint": hint,
                })

        if not validated:
            print("[Quiz] ⚠️  No valid questions parsed — skipping")
            return

        if story_id:
            import uuid
            async with get_db() as db:
                if db:
                    await crud.save_quiz(db, story_id=uuid.UUID(story_id), questions=validated)

        await push(session_id, {
            "type": "quiz_data",
            "questions": validated,
        })
        print(f"[Quiz] ✅ {len(validated)} questions pushed to client")

    except Exception as e:
        print(f"[Quiz] ❌ Error generating quiz: {e}")
