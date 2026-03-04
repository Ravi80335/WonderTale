"""
WonderTale — Subscription ORM Model + Tier Configuration

Tables:
    subscriptions — one row per user, tracks tier, trial status, and daily usage.

Tier config is the single source of truth for all limit enforcement.
"""

import uuid
from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


# ── Tier / Status Enums ───────────────────────────────────────────────────────

class SubscriptionTier(str, Enum):
    BASIC = "basic"
    PLUS = "plus"


class SubscriptionStatus(str, Enum):
    TRIAL = "trial"          # Free trial active (no payment collected)
    ACTIVE = "active"        # Paid subscription — placeholder for future gateway
    EXPIRED = "expired"      # Trial ended, no renewal; enforces hard limits
    CANCELLED = "cancelled"  # User-initiated cancellation


# ── Tier Configuration ────────────────────────────────────────────────────────

TRIAL_DAYS = 30  # Days before the free trial expires

TIER_CONFIG: dict[SubscriptionTier, dict] = {
    SubscriptionTier.BASIC: {
        "name": "Basic",
        "price_monthly": 5,
        "audio_mode": False,
        "max_illustrations_per_story": 1,
        "max_stories_per_day": 5,
    },
    SubscriptionTier.PLUS: {
        "name": "Plus",
        "price_monthly": 20,
        "audio_mode": True,
        "max_illustrations_per_story": 3,
        "max_stories_per_day": 5,
    },
}


# ── ORM Model ─────────────────────────────────────────────────────────────────

class Subscription(Base):
    __tablename__ = "subscriptions"

    id: Mapped[uuid.UUID] = mapped_column(
        String(64), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("profiles.user_id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    # "basic" | "plus" — VARCHAR so it's readable without enum imports
    tier: Mapped[str] = mapped_column(String(20), nullable=False, default=SubscriptionTier.PLUS.value)
    # "trial" | "active" | "expired" | "cancelled"
    status: Mapped[str] = mapped_column(String(20), nullable=False, default=SubscriptionStatus.TRIAL.value)

    trial_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    trial_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    # Populated when a paid subscription is attached (future payment gateway)
    activated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Rolling daily story counter — reset each UTC day
    stories_used_today: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    stories_reset_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow,
        server_default=func.now(), server_onupdate=func.now()
    )

    # Back-reference to Profile (Profile.subscription added separately)
    profile = relationship("Profile", back_populates="subscription", lazy="select")
