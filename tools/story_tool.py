"""
WonderTale — Story Generation Tool (Phase 2 + Phase 3 + Phase 4)

A Python function that runs the Story Architect as a sub-agent.
Registered as a FunctionTool on the Orchestrator so the LLM can call it.

Phase 3 additions:
- After story generation, splits the story into paragraphs (segments).
- Launches a background asyncio task per segment to generate an illustration
  and push it to the client via the per-session media queue.
- Also pushes accessibility_text messages for each segment immediately.

Phase 4 additions:
- Launches choices_tool background task → pushes story_choices to client
- Launches quiz_tool background task → pushes quiz_data to client
"""

import asyncio
import logging
import re
import uuid
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

from agents.story import story_agent
from db import get_db, crud
from sessions.context import current_session_id, current_user_id, current_story_id
from sessions.media_queue import push
from subscriptions.service import SubscriptionService
from tools.illustration_tool import generate_and_queue_illustration
from tools.choices_tool import generate_story_choices
from tools.quiz_tool import generate_quiz


_THEME_STOP = {
    'a','an','the','and','or','but','in','on','at','to','for','of','with','by',
    'from','where','every','who','what','that','this','into','over','under',
    'when','then','just','all','out','also','some','any','each','only','very',
    'secretly','surprisingly','ancient','hiding','beneath','during','across',
    'about','upon','down','away','back','around','through',
}


def _make_summary(story_text: str, max_len: int = 150) -> str:
    """Extract the first sentence of the story as a one-line summary."""
    first_para = story_text.split('\n\n')[0].strip()
    for sep in ['. ', '! ', '? ']:
        idx = first_para.find(sep)
        if 15 < idx < max_len:
            return first_para[:idx + 1]
    return (first_para[:max_len] + '…') if len(first_para) > max_len else first_para


def _extract_themes(topic: str) -> list[str]:
    """Extract up to 2 meaningful theme keywords from the story topic."""
    words = re.findall(r'[a-z]+', topic.lower())
    themes = [w for w in words if w not in _THEME_STOP and len(w) > 3][:2]
    return themes if themes else ['adventure']


def _split_segments(story_text: str) -> list[str]:
    """Split story text into paragraphs, filtering empty ones."""
    raw = story_text.split("\n\n")
    segments = [p.strip() for p in raw if p.strip()]
    # Cap at 5 segments to control illustration cost
    return segments[:5]


async def _push_accessibility_segments(
    session_id: str,
    segments: list[str],
) -> None:
    """Push each story segment as an accessibility_text message."""
    total = len(segments)
    for i, text in enumerate(segments):
        await push(session_id, {
            "type": "accessibility_text",
            "text": text,
            "segment_index": i,
            "total_segments": total,
        })
        # Small stagger so the client receives segments in order
        await asyncio.sleep(0.05)


async def generate_story(
    topic: str,
    research_facts: str,
    child_name: str = "the child",
    child_age: int = 8,
    interests: str = "",
) -> dict:
    """Generate a personalized adventure story based on research facts.

    Call this tool AFTER calling research_topic to get facts first. Use the
    research results to create a short, exciting adventure story where the
    child is the hero.

    Args:
        topic: The subject of the story (e.g. "black holes", "dinosaurs").
        research_facts: The facts returned by research_topic to weave into the story.
        child_name: The child's name — they will be the hero of the story.
        child_age: The child's age for vocabulary calibration.
        interests: The child's interests to incorporate into the story.

    Returns:
        A dictionary with the generated story text.
    """
    logger = logging.getLogger(__name__)
    logger.info("[Story] Generating story for: %s about %s", child_name, topic)

    # ── Subscription enforcement ───────────────────────────────────────────────
    media_session_id_early = current_session_id.get()
    active_user_id_early = current_user_id.get()
    max_illustrations = 3  # Permissive default when DB unavailable

    async with get_db() as sub_db:
        if sub_db is not None and active_user_id_early:
            sub = await SubscriptionService.get_or_create_trial(sub_db, active_user_id_early)
            allowed = await SubscriptionService.check_and_consume_story(sub_db, sub)
            if not allowed:
                logger.info("[Story] Daily story limit reached for user=%s", active_user_id_early)
                if media_session_id_early:
                    await push(media_session_id_early, {
                        "type": "limit_reached",
                        "limit_type": "stories",
                        "message": "You've reached your daily story limit. Come back tomorrow!",
                    })
                return {"status": "error", "error": "daily_story_limit_reached"}
            max_illustrations = SubscriptionService.max_illustrations(sub)

    session_service = InMemorySessionService()
    runner = Runner(
        agent=story_agent,
        app_name="wondertale_story",
        session_service=session_service,
    )

    session = await session_service.create_session(
        app_name="wondertale_story",
        user_id="system",
    )

    prompt = (
        f"Create a personalized adventure story about: {topic}\n\n"
        f"## Research Facts\n{research_facts}\n\n"
        f"## Child Profile\n"
        f"- Name: {child_name}\n"
        f"- Age: {child_age}\n"
        f"- Interests: {interests}\n\n"
        f"Write the story now. Make {child_name} the hero!"
    )

    content = types.Content(
        role="user",
        parts=[types.Part(text=prompt)],
    )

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
    logger.info("[Story] Done — %d chars", len(response_text))

    # ── Phase 3: Launch background multimodal tasks + DB Persistence ──
    media_session_id = current_session_id.get()
    active_user_id = current_user_id.get()
    segments = []
    total = 0
    story_uuid = None
    
    if response_text:
        segments = _split_segments(response_text)
        total = len(segments)
        
        # ── Persist Story + Segments to Database ──
        if active_user_id:
            story_uuid = uuid.uuid4()
            current_story_id.set(story_uuid)
            logger.info("[Story] Saving story %s for user %s", story_uuid, active_user_id)
            async with get_db() as db:
                if db is not None:
                    # Parse facts count roughly from research_facts
                    facts_count = len([line for line in research_facts.split('\n') if line.strip().startswith('-')])
                    # Derive summary from actual story text; themes from the topic (not child interests)
                    summary = _make_summary(response_text)
                    themes = _extract_themes(topic)

                    await crud.create_story(
                        db,
                        story_id=story_uuid,
                        user_id=active_user_id,
                        title=topic,
                        summary=summary,
                        themes=themes,
                        facts_count=facts_count
                    )
                    await crud.save_segments(db, story_id=story_uuid, segments=segments)
                    
                    # Also save the research facts for the Discover panel replay
                    if research_facts:
                        facts_list = [line.strip().lstrip('- ') for line in research_facts.split('\n') if line.strip().startswith('-')]
                        if facts_list:
                            await crud.save_research(
                                db,
                                story_id=story_uuid,
                                topic=topic,
                                facts=facts_list,
                            )
                            
        else:
            logger.warning("[Story] No user_id in context — skipping DB persistence")

    if media_session_id and response_text:
        logger.info("[Story] Launching %d/%d illustration tasks (tier cap=%d) + accessibility text",
                    min(total, max_illustrations), total, max_illustrations)

        # Push accessibility text segments immediately (no API cost)
        asyncio.create_task(
            _push_accessibility_segments(media_session_id, segments)
        )

        # Launch illustration tasks up to the tier's illustration cap
        for i, seg in enumerate(segments[:max_illustrations]):
            asyncio.create_task(
                generate_and_queue_illustration(
                    session_id=media_session_id,
                    topic=topic,
                    child_name=child_name,
                    segment_text=seg,
                    segment_index=i,
                    total_segments=total,
                    user_id=active_user_id,
                    story_id=str(story_uuid) if story_uuid else None,
                )
            )

        # Phase 4: Story choices — 2 narrative branches for the child to pick
        asyncio.create_task(
            generate_story_choices(
                story_text=response_text,
                topic=topic,
                child_name=child_name,
                child_age=child_age,
                session_id=media_session_id,
                story_id=str(story_uuid) if story_uuid else None,
            )
        )

        # Phase 4: Quiz — 2-3 questions for the Discover panel
        asyncio.create_task(
            generate_quiz(
                story_text=response_text,
                research_facts=research_facts,
                child_name=child_name,
                child_age=child_age,
                session_id=media_session_id,
                story_id=str(story_uuid) if story_uuid else None,
            )
        )
    else:
        if not media_session_id:
            logger.warning("[Story] No session_id in context — skipping media tasks")

    return {"status": "success", "story": response_text}
