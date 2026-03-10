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
from sessions.context import current_session_id, current_user_id, current_chapter_tracker
from sessions.media_queue import push, signal_story_ready
from subscriptions.service import SubscriptionService
from tools.illustration_tool import generate_and_queue_illustration
from tools.illustration_architect_tool import generate_artistic_prompt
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


def _parse_facts_list(research_facts: str) -> list[str]:
    """Extract individual fact strings from research output.

    Handles both formats the research agent may produce:
      - Numbered list: "1. fact text"  "2. fact text"
      - Dash bullets:  "- fact text"
    """
    facts = []
    for line in research_facts.split('\n'):
        stripped = line.strip()
        if not stripped:
            continue
        # Numbered: "1. ..." or "1) ..."
        m = re.match(r'^\d+[.)]\s+(.+)', stripped)
        if m:
            facts.append(m.group(1).strip())
            continue
        # Dash bullet: "- ..."
        if stripped.startswith('- '):
            facts.append(stripped[2:].strip())
    return facts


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


async def _generate_illustrations_sequentially(
    session_id: str,
    topic: str,
    child_name: str,
    child_age: int,
    segments: list[str],
    total: int,
    max_illustrations: int,
    user_id: str | None,
    story_id: str | None,
    index_offset: int = 0,
) -> None:
    """Generate illustrations one at a time and push each to the client.

    First runs the Prompt Architect Agent over all chapter segments to build
    a rich multi-segment artistic prompt, then passes it to the image model.
    This produces a single triptych/panoramic illustration that captures the
    whole chapter rather than one scene from a truncated segment.

    Generating sequentially means the first illustration appears quickly and
    subsequent ones only start after the previous completes — avoiding rate-limit
    bursts, keeping cost predictable, and never overwhelming the Gemini API with
    simultaneous image requests.

    `index_offset` shifts the segment_index so continuation chapters don't
    collide with chapter 1's illustration slots in R2 and the DB.
    """
    _logger = logging.getLogger(__name__)
    cap = min(len(segments), max_illustrations)

    # Generate one unified artistic prompt from all chapter segments before
    # hitting the image model — richer context, better illustration quality.
    artistic_prompt = await generate_artistic_prompt(
        segments=segments,
        topic=topic,
        child_name=child_name,
        child_age=child_age,
    )

    for i in range(cap):
        try:
            await generate_and_queue_illustration(
                session_id=session_id,
                topic=topic,
                child_name=child_name,
                segment_text=segments[i],
                segment_index=index_offset + i,
                total_segments=total,
                user_id=user_id,
                story_id=story_id,
                artistic_prompt=artistic_prompt,
            )
        except Exception as exc:
            _logger.error("[Story] Illustration %d/%d failed: %s", i + 1, cap, exc)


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

    # ── Subscription & chapter enforcement ────────────────────────────────────
    media_session_id_early = current_session_id.get()
    active_user_id_early = current_user_id.get()

    # Mutable tracker shared across all generate_story calls in this session.
    tracker = current_chapter_tracker.get()
    if tracker is None:
        tracker = {"count": 0, "max_chapters": 3}  # Permissive default (Plus tier)

    chapters_so_far = tracker.get("count", 0)
    is_continuation = chapters_so_far > 0

    async with get_db() as sub_db:
        if sub_db is not None and active_user_id_early:
            sub = await SubscriptionService.get_or_create_trial(sub_db, active_user_id_early)
            max_chapters = SubscriptionService.max_illustrations(sub)  # 1=Basic, 3=Plus
            tracker["max_chapters"] = max_chapters

            if not is_continuation:
                # First chapter: consume a daily story slot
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
            else:
                # Continuation: don't consume a daily slot; enforce chapter cap
                if chapters_so_far >= max_chapters:
                    logger.info("[Story] Chapter cap reached [user=%s chapters=%d max=%d]",
                                active_user_id_early, chapters_so_far, max_chapters)
                    if media_session_id_early:
                        await push(media_session_id_early, {
                            "type": "limit_reached",
                            "limit_type": "chapters",
                            "message": "You've reached the chapter limit for this story.",
                        })
                    return {"status": "error", "error": "chapter_limit_reached"}
        else:
            # DB unavailable: enforce against stored max_chapters (permissive default)
            if is_continuation and chapters_so_far >= tracker.get("max_chapters", 3):
                logger.info("[Story] Chapter cap reached (no DB) [chapters=%d]", chapters_so_far)
                if media_session_id_early:
                    await push(media_session_id_early, {
                        "type": "limit_reached",
                        "limit_type": "chapters",
                        "message": "You've reached the chapter limit for this story.",
                    })
                return {"status": "error", "error": "chapter_limit_reached"}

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
    illus_index_offset = 0
    
    if response_text:
        segments = _split_segments(response_text)
        total = len(segments)
        # Capture the global illustration index BEFORE tracker is updated below
        # so chapter 2's illustration is stored at offset 5, not 0 (avoids R2 key collision)
        illus_index_offset = tracker.get("total_segments", 0) if is_continuation else 0

        # ── Persist Story + Segments to Database ──
        if active_user_id:
            if not is_continuation:
                # ── First chapter: create a new story record ──────────────────
                story_uuid = uuid.uuid4()
                tracker["story_id"] = story_uuid  # mutable dict — persists across tool calls
                tracker["total_segments"] = 0  # running total across chapters
                logger.info("[Story] Creating story %s for user %s", story_uuid, active_user_id)
                async with get_db() as db:
                    if db is not None:
                        facts_count = len(_parse_facts_list(research_facts))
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
                        await crud.save_segments(db, story_id=story_uuid, segments=segments, offset=0, chapter_index=0)

                        # Save research facts for the Discover panel replay
                        if research_facts:
                            facts_list = _parse_facts_list(research_facts)
                            if facts_list:
                                await crud.save_research(
                                    db,
                                    story_id=story_uuid,
                                    topic=topic,
                                    facts=facts_list,
                                )
                tracker["total_segments"] = total
            else:
                # ── Continuation chapter: append segments to the original story ─
                story_uuid = tracker.get("story_id")
                if story_uuid:
                    seg_offset = tracker.get("total_segments", 0)
                    logger.info("[Story] Appending chapter %d to story %s (seg offset=%d)",
                                chapters_so_far + 1, str(story_uuid)[:8], seg_offset)
                    async with get_db() as db:
                        if db is not None:
                            await crud.save_segments(
                                db, story_id=story_uuid, segments=segments,
                                offset=seg_offset, chapter_index=chapters_so_far,
                            )
                    tracker["total_segments"] = seg_offset + total
                else:
                    logger.warning("[Story] No original story_id for continuation — skipping DB")
        else:
            logger.warning("[Story] No user_id in context — skipping DB persistence")

    if media_session_id and response_text:
        logger.info("[Story] Queuing 1 illustration for this chapter (%d segments total) + accessibility text", total)

        # Notify frontend of the canonical story_id so quiz-progress API calls work
        if story_uuid and not is_continuation:
            asyncio.create_task(push(media_session_id, {
                "type": "story_id",
                "story_id": str(story_uuid),
            }))

        # Push accessibility text segments immediately (no API cost)
        asyncio.create_task(
            _push_accessibility_segments(media_session_id, segments)
        )

        # Generate exactly 1 illustration per story chapter (initial or continuation).
        # Each call to generate_story represents one chapter of the adventure, and the
        # child should see one fresh image per chapter rather than all images at once.
        # Subsequent chapters (via story choice picks) each add their own 1 illustration.
        _story_id_str = str(story_uuid) if story_uuid else None
        asyncio.create_task(
            _generate_illustrations_sequentially(
                session_id=media_session_id,
                topic=topic,
                child_name=child_name,
                child_age=child_age,
                segments=segments,
                total=total,
                max_illustrations=1,
                user_id=active_user_id,
                story_id=_story_id_str,
                index_offset=illus_index_offset,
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
        # Open the drain gate so media messages flow to the client immediately.
        # This is the PRIMARY signal — downstream_loop may also set the gate via
        # ADK BIDI tool_result events, but those are unreliable for text-injected
        # turns in native audio mode (they can arrive 13+ seconds late or never).
        signal_story_ready(media_session_id)
    else:
        if not media_session_id:
            logger.warning("[Story] No session_id in context — skipping media tasks")

    # Increment per-session chapter counter so continuations respect the tier cap
    tracker["count"] = chapters_so_far + 1
    logger.info("[Story] Chapter %d/%d complete", tracker["count"], tracker.get("max_chapters", 3))

    return {
        "status": "success",
        "story": response_text,
        # ── Hard stop signal ──────────────────────────────────────────────────
        # Returned on EVERY successful chapter so the model sees the instruction
        # inline in the tool result and stops calling tools within this turn.
        "next_action": "NARRATE_AND_WAIT",
        "instruction": (
            "YOUR TURN IS COMPLETE. "
            "Narrate the story above in your warm, expressive voice. "
            "Ask exactly ONE wonder-sparking question. "
            "Then STOP — do NOT call any more tools in this turn. "
            "The next chapter ONLY begins when the child sends a NEW message "
            "starting with 'STORY_CHOICE:'. Do NOT self-generate that message."
        ),
    }
