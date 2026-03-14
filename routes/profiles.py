"""
WonderTale — Profiles REST API

CRUD operations for child profiles.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Any

import db
from db import crud
from subscriptions import crud as sub_crud, SubscriptionService

router = APIRouter(prefix="/api/profiles", tags=["profiles"])


@router.get("/{user_id}")
async def get_profile(user_id: str, session: AsyncSession = Depends(db.get_db_session)) -> dict[str, Any]:
    """Get a child profile by user ID, including current subscription status."""
    if not db.is_available():
        raise HTTPException(status_code=503, detail="Database persistence disabled")

    profile = await crud.get_profile(session, user_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    sub = await sub_crud.get_subscription(session, user_id)

    return {
        "id": profile.user_id,
        "name": profile.name,
        "age": profile.age,
        "interests": profile.interests,
        "companionName": profile.companion_name,
        "accessibility": profile.accessibility,
        "progress": profile.progress,
        "subscription": SubscriptionService.to_dict(sub) if sub else None,
    }


@router.put("/{user_id}")
async def update_profile(user_id: str, profile_data: dict[str, Any], session: AsyncSession = Depends(db.get_db_session)) -> dict[str, str]:
    """Create or update a child profile."""
    if not db.is_available():
        raise HTTPException(status_code=503, detail="Database persistence disabled")

    await crud.upsert_profile(session, user_id, profile_data)
    return {"status": "ok"}
