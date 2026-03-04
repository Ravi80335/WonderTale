"""
WonderTale — Subscription CRUD Helpers

All functions accept an AsyncSession (or None) and are no-ops when DB is disabled.
Follows the same patterns as db/crud.py.
"""

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from subscriptions.models import Subscription, SubscriptionStatus, SubscriptionTier, TRIAL_DAYS

logger = logging.getLogger(__name__)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


async def get_subscription(db: AsyncSession | None, user_id: str) -> Subscription | None:
    """Fetch the subscription row for a user. Returns None if DB unavailable or not found."""
    if db is None:
        return None
    try:
        result = await db.execute(
            select(Subscription).where(Subscription.user_id == user_id)
        )
        return result.scalar_one_or_none()
    except Exception:
        logger.exception("get_subscription failed for user=%s", user_id)
        return None


async def create_subscription(
    db: AsyncSession | None,
    user_id: str,
    tier: SubscriptionTier = SubscriptionTier.PLUS,
) -> Subscription | None:
    """Create a new trial subscription for a user. Returns None if DB unavailable."""
    if db is None:
        return None
    try:
        now = _utcnow()
        sub = Subscription(
            user_id=user_id,
            tier=tier.value,
            status=SubscriptionStatus.TRIAL.value,
            trial_start=now,
            trial_end=now + timedelta(days=TRIAL_DAYS),
            stories_used_today=0,
            stories_reset_at=now,
        )
        db.add(sub)
        await db.flush()  # Get the ID assigned without full commit
        await db.refresh(sub)
        logger.info("Created %s trial for user=%s (expires %s)", tier.value, user_id, sub.trial_end.date())
        return sub
    except Exception:
        logger.exception("create_subscription failed for user=%s", user_id)
        return None


async def update_subscription(
    db: AsyncSession | None,
    user_id: str,
    **kwargs,
) -> Subscription | None:
    """Update subscription fields by user_id. Returns updated row or None."""
    if db is None:
        return None
    try:
        kwargs["updated_at"] = _utcnow()
        await db.execute(
            update(Subscription)
            .where(Subscription.user_id == user_id)
            .values(**kwargs)
        )
        await db.flush()
        return await get_subscription(db, user_id)
    except Exception:
        logger.exception("update_subscription failed for user=%s", user_id)
        return None


async def reset_and_increment_story_count(db: AsyncSession | None, sub: Subscription) -> int:
    """
    Resets daily counter if UTC date has changed, then increments by 1.
    Returns the new stories_used_today value.
    """
    if db is None:
        return 0
    try:
        now = _utcnow()
        # Reset if it's a new UTC day
        if now.date() > sub.stories_reset_at.replace(tzinfo=timezone.utc).date():
            await db.execute(
                update(Subscription)
                .where(Subscription.user_id == sub.user_id)
                .values(stories_used_today=1, stories_reset_at=now, updated_at=now)
            )
            sub.stories_used_today = 1
            sub.stories_reset_at = now
        else:
            new_count = sub.stories_used_today + 1
            await db.execute(
                update(Subscription)
                .where(Subscription.user_id == sub.user_id)
                .values(stories_used_today=new_count, updated_at=now)
            )
            sub.stories_used_today = new_count
        await db.flush()
        return sub.stories_used_today
    except Exception:
        logger.exception("reset_and_increment_story_count failed for user=%s", sub.user_id)
        return 0
