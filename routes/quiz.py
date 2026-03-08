"""
WonderTale — Quiz Progress REST API

Save and retrieve per-question quiz answers for a story session.
"""

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

import db
from db import crud

router = APIRouter(prefix="/api/quiz", tags=["quiz"])


class AnswerPayload(BaseModel):
    question_idx: int
    selected_idx: int
    is_correct: bool
    revealed: bool = False


@router.post("/{story_id}/answer", status_code=204)
async def save_answer(
    story_id: str,
    payload: AnswerPayload,
    session: AsyncSession = Depends(db.get_db_session),
) -> None:
    """Upsert a single quiz answer for a story question."""
    if not db.is_available():
        return  # silently no-op when DB is disabled

    try:
        sid = uuid.UUID(story_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid story ID")

    await crud.save_quiz_answer(
        session,
        story_id=sid,
        question_idx=payload.question_idx,
        selected_idx=payload.selected_idx,
        is_correct=payload.is_correct,
        revealed=payload.revealed,
    )


@router.get("/{story_id}/progress")
async def get_progress(
    story_id: str,
    session: AsyncSession = Depends(db.get_db_session),
) -> list[dict[str, Any]]:
    """Return all saved quiz answers for a story."""
    if not db.is_available():
        return []

    try:
        sid = uuid.UUID(story_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid story ID")

    return await crud.get_quiz_progress(session, story_id=sid)
