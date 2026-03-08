"""
WonderTale — Database CRUD Helpers

All functions accept an AsyncSession (from db.get_db()) and return typed objects.
Functions are no-ops / return None when called with session=None (DB disabled mode).
"""

import logging
import uuid
from datetime import datetime, timezone

from sqlalchemy import select, delete, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert as pg_insert

from db.models import (
    Profile,
    Story,
    StorySegment,
    Illustration,
    ResearchResult,
    StoryChoice,
    QuizQuestions,
    QuizProgress,
)

logger = logging.getLogger(__name__)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


# ── Profile ───────────────────────────────────────────────────────────────────

async def upsert_profile(db: AsyncSession | None, user_id: str, data: dict) -> None:
    """Insert or update a child profile from frontend ChildProfile JSON."""
    if db is None:
        return
    try:
        stmt = pg_insert(Profile).values(
            user_id=user_id,
            name=data.get("name", ""),
            age=data.get("age", 6),
            interests=data.get("interests", []),
            companion_name=data.get("companionName", "Spark"),
            accessibility=data.get("accessibility", {}),
            progress=data.get("progress", {}),
            updated_at=_utcnow(),
        ).on_conflict_do_update(
            index_elements=["user_id"],
            set_={
                "name": data.get("name", ""),
                "age": data.get("age", 6),
                "interests": data.get("interests", []),
                "companion_name": data.get("companionName", "Spark"),
                "accessibility": data.get("accessibility", {}),
                "progress": data.get("progress", {}),
                "updated_at": _utcnow(),
            },
        )
        await db.execute(stmt)
        await db.commit()
        logger.debug("Profile upserted [user=%s]", user_id[:8])
    except Exception as e:
        logger.error("upsert_profile failed: %s", e)
        await db.rollback()


async def get_profile(db: AsyncSession | None, user_id: str) -> Profile | None:
    if db is None:
        return None
    result = await db.execute(select(Profile).where(Profile.user_id == user_id))
    return result.scalar_one_or_none()


# ── Story ─────────────────────────────────────────────────────────────────────

async def create_story(
    db: AsyncSession | None,
    *,
    story_id: uuid.UUID,
    user_id: str,
    title: str,
    summary: str,
    themes: list[str],
    facts_count: int = 0,
    completed_at: datetime | None = None,
) -> Story | None:
    """Create a new story record. Returns the Story ORM object."""
    if db is None:
        return None
    try:
        story = Story(
            id=story_id,
            user_id=user_id,
            title=title,
            summary=summary,
            themes=themes,
            facts_count=facts_count,
            completed_at=completed_at or _utcnow(),
        )
        db.add(story)
        await db.commit()
        logger.debug("Story created [id=%s user=%s]", str(story_id)[:8], user_id[:8])
        return story
    except Exception as e:
        logger.error("create_story failed: %s", e)
        await db.rollback()
        return None


async def set_story_thumbnail(
    db: AsyncSession | None, story_id: uuid.UUID, r2_key: str
) -> None:
    if db is None:
        return
    try:
        result = await db.execute(select(Story).where(Story.id == story_id))
        story = result.scalar_one_or_none()
        if story:
            story.thumbnail_r2_key = r2_key
            await db.commit()
    except Exception as e:
        logger.error("set_story_thumbnail failed: %s", e)
        await db.rollback()


async def list_stories(
    db: AsyncSession | None, user_id: str, limit: int = 50
) -> list[Story]:
    if db is None:
        return []
    result = await db.execute(
        select(Story)
        .where(Story.user_id == user_id)
        .order_by(desc(Story.completed_at))
        .limit(limit)
    )
    return list(result.scalars().all())


async def get_story(
    db: AsyncSession | None, story_id: uuid.UUID
) -> Story | None:
    if db is None:
        return None
    result = await db.execute(select(Story).where(Story.id == story_id))
    return result.scalar_one_or_none()


async def get_story_details(
    db: AsyncSession | None, story_id: uuid.UUID
) -> Story | None:
    """Get full story with segments, illustrations, choices, quiz, and research eagerly loaded."""
    if db is None:
        return None
    
    stmt = (
        select(Story)
        .where(Story.id == story_id)
        .options(
            selectinload(Story.segments),
            selectinload(Story.illustrations),
            selectinload(Story.choices),
            selectinload(Story.quiz),
            selectinload(Story.research),
        )
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def delete_story(db: AsyncSession | None, story_id: uuid.UUID) -> None:
    if db is None:
        return
    try:
        await db.execute(delete(Story).where(Story.id == story_id))
        await db.commit()
    except Exception as e:
        logger.error("delete_story failed: %s", e)
        await db.rollback()


# ── Story Segments ────────────────────────────────────────────────────────────

async def save_segments(
    db: AsyncSession | None,
    story_id: uuid.UUID,
    segments: list[str],
    offset: int = 0,
    chapter_index: int = 0,
) -> None:
    """Save story segments starting at `offset` (use offset > 0 for continuation chapters).

    `chapter_index` tags every segment with which chapter it belongs to so the API
    can return explicit chapter boundaries without relying on illustration positions.
    """
    if db is None:
        return
    try:
        for i, text in enumerate(segments):
            db.add(StorySegment(
                story_id=story_id,
                segment_index=offset + i,
                text=text,
                chapter_index=chapter_index,
            ))
        await db.commit()
        logger.debug("Saved %d segments [story=%s offset=%d chapter=%d]", len(segments), str(story_id)[:8], offset, chapter_index)
    except Exception as e:
        logger.error("save_segments failed: %s", e)
        await db.rollback()


# ── Illustrations ─────────────────────────────────────────────────────────────

async def save_illustration(
    db: AsyncSession | None,
    *,
    story_id: uuid.UUID,
    segment_index: int,
    r2_key: str,
    alt_text: str,
    mime_type: str = "image/png",
) -> None:
    if db is None:
        return
    try:
        db.add(Illustration(
            story_id=story_id,
            segment_index=segment_index,
            r2_key=r2_key,
            alt_text=alt_text,
            mime_type=mime_type,
        ))
        await db.commit()
        logger.debug("Illustration saved [story=%s seg=%d]", str(story_id)[:8], segment_index)
    except Exception as e:
        logger.error("save_illustration failed: %s", e)
        await db.rollback()


# ── Research ──────────────────────────────────────────────────────────────────

async def save_research(
    db: AsyncSession | None,
    *,
    story_id: uuid.UUID,
    topic: str,
    facts: list[str],
    summary: str = "",
    sources: list[str] | None = None,
) -> None:
    if db is None:
        return
    try:
        db.add(ResearchResult(
            story_id=story_id,
            topic=topic,
            facts=facts,
            summary=summary,
            sources=sources or [],
        ))
        await db.commit()
    except Exception as e:
        logger.error("save_research failed: %s", e)
        await db.rollback()


# ── Story Choices ─────────────────────────────────────────────────────────────

async def save_choices(
    db: AsyncSession | None,
    *,
    story_id: uuid.UUID,
    choices: list[dict],
) -> None:
    """Upsert story choices — always keeps the latest chapter's choices."""
    if db is None:
        return
    try:
        stmt = pg_insert(StoryChoice).values(
            story_id=story_id,
            choices=choices,
        ).on_conflict_do_update(
            index_elements=["story_id"],
            set_={"choices": choices},
        )
        await db.execute(stmt)
        await db.commit()
    except Exception as e:
        logger.error("save_choices failed: %s", e)
        await db.rollback()


# ── Quiz Questions ────────────────────────────────────────────────────────────

async def save_quiz(
    db: AsyncSession | None,
    *,
    story_id: uuid.UUID,
    questions: list[dict],
) -> None:
    """Upsert quiz questions — appends new questions to any existing ones."""
    if db is None:
        return
    try:
        result = await db.execute(select(QuizQuestions).where(QuizQuestions.story_id == story_id))
        existing = result.scalar_one_or_none()
        if existing:
            existing.questions = existing.questions + questions
        else:
            db.add(QuizQuestions(story_id=story_id, questions=questions))
        await db.commit()
    except Exception as e:
        logger.error("save_quiz failed: %s", e)
        await db.rollback()


# ── Quiz Progress ─────────────────────────────────────────────────────────────

async def save_quiz_answer(
    db: AsyncSession | None,
    *,
    story_id: uuid.UUID,
    question_idx: int,
    selected_idx: int,
    is_correct: bool,
    revealed: bool,
) -> None:
    """Upsert a single quiz answer — one row per (story_id, question_idx)."""
    if db is None:
        return
    try:
        stmt = pg_insert(QuizProgress).values(
            story_id=story_id,
            question_idx=question_idx,
            selected_idx=selected_idx,
            is_correct=is_correct,
            revealed=revealed,
        ).on_conflict_do_update(
            index_elements=["story_id", "question_idx"],
            set_={
                "selected_idx": selected_idx,
                "is_correct": is_correct,
                "revealed": revealed,
            },
        )
        await db.execute(stmt)
        await db.commit()
    except Exception as e:
        logger.error("save_quiz_answer failed: %s", e)
        await db.rollback()


async def get_quiz_progress(
    db: AsyncSession | None,
    *,
    story_id: uuid.UUID,
) -> list[dict]:
    """Return all answered questions for a story as a list of dicts."""
    if db is None:
        return []
    try:
        result = await db.execute(
            select(QuizProgress)
            .where(QuizProgress.story_id == story_id)
            .order_by(QuizProgress.question_idx)
        )
        rows = result.scalars().all()
        return [
            {
                "question_idx": r.question_idx,
                "selected_idx": r.selected_idx,
                "is_correct": r.is_correct,
                "revealed": r.revealed,
                "answered_at": r.answered_at.isoformat() if r.answered_at else None,
            }
            for r in rows
        ]
    except Exception as e:
        logger.error("get_quiz_progress failed: %s", e)
        return []
