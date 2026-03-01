"""
WonderTale — Subscriptions REST API

Endpoints:
    GET  /api/subscriptions/{user_id}          — Current subscription status
    POST /api/subscriptions/{user_id}/activate — Start / change free trial tier
    POST /api/subscriptions/{user_id}/cancel   — Cancel subscription

All endpoints degrade gracefully when DB is unavailable.
"""

import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

import db
from subscriptions import crud, SubscriptionService
from subscriptions.models import SubscriptionTier, SubscriptionStatus

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/subscriptions", tags=["subscriptions"])


# ── GET /{user_id} ────────────────────────────────────────────────────────────

@router.get("/{user_id}")
async def get_subscription(
    user_id: str,
    session: AsyncSession = Depends(db.get_db_session),
) -> dict[str, Any]:
    """Return the user's current subscription status."""
    if not db.is_available():
        raise HTTPException(status_code=503, detail="Database persistence disabled")

    sub = await crud.get_subscription(session, user_id)
    if not sub:
        raise HTTPException(status_code=404, detail="No subscription found")

    return SubscriptionService.to_dict(sub)


# ── POST /{user_id}/activate ──────────────────────────────────────────────────

@router.post("/{user_id}/activate")
async def activate_trial(
    user_id: str,
    body: dict[str, Any],
    session: AsyncSession = Depends(db.get_db_session),
) -> dict[str, Any]:
    """
    Create or update a free trial subscription for the given tier.

    Body: { "tier": "basic" | "plus" }

    If the user already has an active trial/subscription, updates the tier.
    Does NOT collect payment — future payment gateway integration point.
    """
    if not db.is_available():
        raise HTTPException(status_code=503, detail="Database persistence disabled")

    raw_tier = body.get("tier", "plus")
    try:
        tier = SubscriptionTier(raw_tier)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid tier: {raw_tier!r}. Must be 'basic' or 'plus'.")

    existing = await crud.get_subscription(session, user_id)

    if existing is None:
        # New subscriber — create a fresh trial
        sub = await crud.create_subscription(session, user_id, tier)
        if sub is None:
            raise HTTPException(status_code=500, detail="Failed to create subscription")
        logger.info("New %s trial activated [user=%s]", tier.value, user_id)
    else:
        # Existing subscriber — update tier (re-activate if expired/cancelled)
        updates: dict[str, Any] = {"tier": tier.value}
        if existing.status in (SubscriptionStatus.EXPIRED.value, SubscriptionStatus.CANCELLED.value):
            # Re-activate as a fresh trial
            from datetime import timedelta
            from subscriptions.models import TRIAL_DAYS
            from datetime import datetime, timezone
            now = datetime.now(timezone.utc)
            updates.update({
                "status": SubscriptionStatus.TRIAL.value,
                "trial_start": now,
                "trial_end": now + timedelta(days=TRIAL_DAYS),
                "cancelled_at": None,
            })
            logger.info("Re-activated %s trial [user=%s]", tier.value, user_id)
        else:
            logger.info("Changed tier to %s [user=%s]", tier.value, user_id)

        sub = await crud.update_subscription(session, user_id, **updates)
        if sub is None:
            raise HTTPException(status_code=500, detail="Failed to update subscription")

    return SubscriptionService.to_dict(sub)


# ── POST /{user_id}/cancel ────────────────────────────────────────────────────

@router.post("/{user_id}/cancel")
async def cancel_subscription(
    user_id: str,
    session: AsyncSession = Depends(db.get_db_session),
) -> dict[str, str]:
    """Cancel the user's subscription."""
    if not db.is_available():
        raise HTTPException(status_code=503, detail="Database persistence disabled")

    existing = await crud.get_subscription(session, user_id)
    if not existing:
        raise HTTPException(status_code=404, detail="No subscription found")

    from datetime import datetime, timezone
    sub = await crud.update_subscription(
        session,
        user_id,
        status=SubscriptionStatus.CANCELLED.value,
        cancelled_at=datetime.now(timezone.utc),
    )
    if sub is None:
        raise HTTPException(status_code=500, detail="Failed to cancel subscription")

    logger.info("Subscription cancelled [user=%s]", user_id)
    return {"status": "ok"}
