"""
WonderTale — Stories REST API

List and retrieve completed stories for the library.
"""

from typing import Any
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

import db
from db import crud
from storage import r2

router = APIRouter(prefix="/api/stories", tags=["stories"])


@router.get("/{user_id}")
async def list_stories(user_id: str, session: AsyncSession = Depends(db.get_db_session)) -> list[dict[str, Any]]:
    """List all completed stories for a user."""
    if not db.is_available():
        raise HTTPException(status_code=503, detail="Database persistence disabled")

    stories = await crud.list_stories(session, user_id)
    result = []
    for s in stories:
        thumbnail_url = r2.get_public_url(s.thumbnail_r2_key) if s.thumbnail_r2_key else None
        result.append({
            "id": str(s.id),
            "title": s.title,
            "summary": s.summary,
            "themes": s.themes,
            "factsCount": s.facts_count,
            "completedAt": s.completed_at.isoformat(),
            "thumbnailUrl": thumbnail_url,
        })
    return result


@router.get("/{user_id}/{story_id}")
async def get_story_details(user_id: str, story_id: str, session: AsyncSession = Depends(db.get_db_session)) -> dict[str, Any]:
    """Retrieve full details of a single story including segments, illustrations, choices, quiz, and research."""
    if not db.is_available():
        raise HTTPException(status_code=503, detail="Database persistence disabled")

    import uuid
    try:
        sid = uuid.UUID(story_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid story ID format")

    story = await crud.get_story_details(session, sid)
    if not story or story.user_id != user_id:
        raise HTTPException(status_code=404, detail="Story not found")

    sorted_segments = sorted(story.segments, key=lambda s: s.segment_index)
    segments_text = [s.text for s in sorted_segments]

    # Build explicit chapter boundaries from chapter_index column values.
    # Each unique chapter_index contributes one entry with the segment index where it starts.
    seen_chapters: set[int] = set()
    chapters_list: list[dict] = []
    for seg in sorted_segments:
        ci = getattr(seg, "chapter_index", 0) or 0
        if ci not in seen_chapters:
            seen_chapters.add(ci)
            chapters_list.append({"chapterIndex": ci, "startSegmentIndex": seg.segment_index})
    chapters_list.sort(key=lambda c: c["chapterIndex"])

    sorted_illustrations = sorted(story.illustrations, key=lambda i: i.segment_index)
    illustrations_urls = {
        i.segment_index: r2.get_public_url(i.r2_key) for i in sorted_illustrations
    }
    
    # Fill in fallback empty strings for missing illustrations just in case
    illustrations = [illustrations_urls.get(i, "") for i in range(len(sorted_segments))]

    thumbnail_url = r2.get_public_url(story.thumbnail_r2_key) if story.thumbnail_r2_key else None

    quiz_progress = await crud.get_quiz_progress(session, story_id=sid)

    return {
        "id": str(story.id),
        "title": story.title,
        "summary": story.summary,
        "themes": story.themes,
        "factsCount": story.facts_count,
        "completedAt": story.completed_at.isoformat(),
        "thumbnailUrl": thumbnail_url,
        "segments": segments_text,
        "illustrations": illustrations,
        "chapters": chapters_list,
        "choices": story.choices.choices if story.choices else [],
        "quiz": story.quiz.questions if story.quiz else [],
        "research": {
            "topic": story.research.topic,
            "facts": story.research.facts,
        } if story.research else None,
        "quizProgress": quiz_progress,
    }


@router.delete("/{story_id}")
async def delete_story(story_id: str, session: AsyncSession = Depends(db.get_db_session)) -> dict[str, str]:
    """Delete a story and its associated metadata."""
    if not db.is_available():
        raise HTTPException(status_code=503, detail="Database persistence disabled")

    import uuid
    try:
        sid = uuid.UUID(story_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid story ID format")

    await crud.delete_story(session, sid)
    return {"status": "ok"}
