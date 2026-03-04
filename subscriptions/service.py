"""
WonderTale — Subscription Service (Business Logic)

The single interface all other code uses for subscription logic.
Handles None DB gracefully — all checks return permissive defaults when DB is unavailable.
"""

import logging
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from subscriptions.models import (
    Subscription,
    SubscriptionStatus,
    SubscriptionTier,
    TIER_CONFIG,
)
from subscriptions import crud

logger = logging.getLogger(__name__)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SubscriptionService:
    """Stateless service — all methods are static."""

    # ── Retrieval ─────────────────────────────────────────────────────────────

    @staticmethod
    async def get_or_create_trial(
        db: AsyncSession | None,
        user_id: str,
        tier: SubscriptionTier = SubscriptionTier.PLUS,
    ) -> Subscription | None:
        """
        Returns the user's subscription, creating a free Plus trial if none exists.
        Returns None if DB is unavailable (caller should treat as unrestricted).
        """
        if db is None:
            return None
        sub = await crud.get_subscription(db, user_id)
        if sub is None:
            sub = await crud.create_subscription(db, user_id, tier)
        return sub

    # ── Status Checks ─────────────────────────────────────────────────────────

    @staticmethod
    def is_active(sub: Subscription | None) -> bool:
        """
        True if subscription is in an active state (trial or paid).
        When sub is None (DB unavailable), returns True — no enforcement.
        """
        if sub is None:
            return True
        now = _utcnow()
        if sub.status == SubscriptionStatus.TRIAL.value:
            return now <= sub.trial_end.replace(tzinfo=timezone.utc)
        return sub.status == SubscriptionStatus.ACTIVE.value

    @staticmethod
    def can_use_audio(sub: Subscription | None) -> bool:
        """
        True if the user's tier allows interactive audio (Gemini Live) mode.
        Only Plus tier has audio. When sub is None, returns True.
        """
        if sub is None:
            return True
        return (
            SubscriptionService.is_active(sub)
            and sub.tier == SubscriptionTier.PLUS.value
        )

    @staticmethod
    def max_illustrations(sub: Subscription | None) -> int:
        """Maximum illustrations per story for this tier. Defaults to max when sub is None."""
        if sub is None:
            return TIER_CONFIG[SubscriptionTier.PLUS]["max_illustrations_per_story"]
        tier = SubscriptionTier(sub.tier)
        return TIER_CONFIG[tier]["max_illustrations_per_story"]

    # ── Consumption ───────────────────────────────────────────────────────────

    @staticmethod
    async def check_and_consume_story(
        db: AsyncSession | None,
        sub: Subscription | None,
    ) -> bool:
        """
        Checks if the user can generate another story today, then increments
        the counter if allowed. Returns True if allowed, False if limit reached.
        When sub/db is None, always returns True.
        """
        if sub is None or db is None:
            return True
        if not SubscriptionService.is_active(sub):
            return False

        tier = SubscriptionTier(sub.tier)
        config = TIER_CONFIG[tier]
        max_stories = config["max_stories_per_day"]

        now = _utcnow()
        reset_at = sub.stories_reset_at.replace(tzinfo=timezone.utc)

        # Check if we're in a new UTC day — need to reset the counter
        if now.date() > reset_at.date():
            # After reset, slot is always available; increment handles the reset
            await crud.reset_and_increment_story_count(db, sub)
            logger.info(
                "Daily story counter reset + consumed [user=%s tier=%s]",
                sub.user_id, sub.tier,
            )
            return True

        if sub.stories_used_today >= max_stories:
            logger.info(
                "Daily story limit reached [user=%s used=%d max=%d]",
                sub.user_id, sub.stories_used_today, max_stories,
            )
            return False

        await crud.reset_and_increment_story_count(db, sub)
        logger.info(
            "Story consumed [user=%s used=%d/%d]",
            sub.user_id, sub.stories_used_today, max_stories,
        )
        return True

    # ── Serialisation ─────────────────────────────────────────────────────────

    @staticmethod
    def to_dict(sub: Subscription | None) -> dict:
        """
        Returns a JSON-serialisable dict for API responses and WebSocket messages.
        When sub is None (DB unavailable), returns a permissive Plus-equivalent dict.
        """
        if sub is None:
            return {
                "tier": SubscriptionTier.PLUS.value,
                "status": SubscriptionStatus.ACTIVE.value,
                "audio_mode_allowed": True,
                "max_illustrations_per_story": TIER_CONFIG[SubscriptionTier.PLUS]["max_illustrations_per_story"],
                "stories_used_today": 0,
                "max_stories_per_day": TIER_CONFIG[SubscriptionTier.PLUS]["max_stories_per_day"],
                "trial_end": None,
                "days_left": None,
                "is_active": True,
            }

        now = _utcnow()
        is_active = SubscriptionService.is_active(sub)
        tier = SubscriptionTier(sub.tier)
        config = TIER_CONFIG[tier]

        # Compute trial days remaining (None for paid/expired)
        days_left: int | None = None
        if sub.status == SubscriptionStatus.TRIAL.value:
            trial_end = sub.trial_end.replace(tzinfo=timezone.utc)
            days_left = max(0, (trial_end - now).days)

        return {
            "tier": sub.tier,
            "status": sub.status,
            "audio_mode_allowed": SubscriptionService.can_use_audio(sub),
            "max_illustrations_per_story": config["max_illustrations_per_story"],
            "stories_used_today": sub.stories_used_today,
            "max_stories_per_day": config["max_stories_per_day"],
            "trial_end": sub.trial_end.isoformat() if sub.trial_end else None,
            "days_left": days_left,
            "is_active": is_active,
        }
