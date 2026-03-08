"""
WonderTale — SQLAlchemy ORM Models

Tables:
    profiles         — child profile (1 per user)
    stories          — completed story records
    story_segments   — individual paragraphs of each story
    illustrations    — R2 image metadata per segment
    research_results — facts gathered for the story topic
    story_choices    — narrative branch options presented to child
    quiz_questions   — comprehension questions for Discover panel
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


# ── Profiles ─────────────────────────────────────────────────────────────────

class Profile(Base):
    __tablename__ = "profiles"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    age: Mapped[int] = mapped_column(Integer, nullable=False, default=6)
    interests: Mapped[list] = mapped_column(ARRAY(Text), nullable=False, default=list)
    companion_name: Mapped[str] = mapped_column(String(64), nullable=False, default="Spark")
    # Stores AccessibilitySettings + ChildProgress as flexible JSONB
    accessibility: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    progress: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow,
        server_default=func.now(), server_onupdate=func.now()
    )

    stories: Mapped[list["Story"]] = relationship("Story", back_populates="profile", lazy="select")
    subscription: Mapped["Subscription"] = relationship(  # type: ignore[name-defined]
        "Subscription", back_populates="profile", lazy="select", uselist=False
    )


# ── Stories ───────────────────────────────────────────────────────────────────

class Story(Base):
    __tablename__ = "stories"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(512), nullable=False, default="")
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    themes: Mapped[list] = mapped_column(ARRAY(Text), nullable=False, default=list)
    facts_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # R2 storage key for the thumbnail (first illustration of the story)
    thumbnail_r2_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    completed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )

    profile: Mapped["Profile"] = relationship("Profile", back_populates="stories")
    segments: Mapped[list["StorySegment"]] = relationship("StorySegment", back_populates="story", lazy="select")
    illustrations: Mapped[list["Illustration"]] = relationship("Illustration", back_populates="story", lazy="select")
    research: Mapped["ResearchResult | None"] = relationship("ResearchResult", back_populates="story", lazy="select", uselist=False)
    choices: Mapped["StoryChoice | None"] = relationship("StoryChoice", back_populates="story", lazy="select", uselist=False)
    quiz: Mapped["QuizQuestions | None"] = relationship("QuizQuestions", back_populates="story", lazy="select", uselist=False)


# ── Story Segments ────────────────────────────────────────────────────────────

class StorySegment(Base):
    __tablename__ = "story_segments"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    segment_index: Mapped[int] = mapped_column(Integer, nullable=False)
    chapter_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )

    story: Mapped["Story"] = relationship("Story", back_populates="segments")


# ── Illustrations ─────────────────────────────────────────────────────────────

class Illustration(Base):
    __tablename__ = "illustrations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    segment_index: Mapped[int] = mapped_column(Integer, nullable=False)
    r2_key: Mapped[str] = mapped_column(Text, nullable=False)
    alt_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    mime_type: Mapped[str] = mapped_column(String(64), nullable=False, default="image/png")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )

    story: Mapped["Story"] = relationship("Story", back_populates="illustrations")


# ── Research Results ──────────────────────────────────────────────────────────

class ResearchResult(Base):
    __tablename__ = "research_results"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    topic: Mapped[str] = mapped_column(Text, nullable=False)
    facts: Mapped[list] = mapped_column(ARRAY(Text), nullable=False, default=list)
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sources: Mapped[list] = mapped_column(ARRAY(Text), nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )

    story: Mapped["Story"] = relationship("Story", back_populates="research")


# ── Story Choices ─────────────────────────────────────────────────────────────

class StoryChoice(Base):
    __tablename__ = "story_choices"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    # List[StoryChoiceOption] serialised as JSONB
    choices: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )

    story: Mapped["Story"] = relationship("Story", back_populates="choices")


# ── Quiz Questions ────────────────────────────────────────────────────────────

class QuizQuestions(Base):
    __tablename__ = "quiz_questions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    # List[QuizQuestion] serialised as JSONB
    questions: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )

    story: Mapped["Story"] = relationship("Story", back_populates="quiz")


# ── Quiz Progress ─────────────────────────────────────────────────────────────

class QuizProgress(Base):
    __tablename__ = "quiz_progress"
    __table_args__ = (
        UniqueConstraint("story_id", "question_idx", name="uq_quiz_progress_story_question"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    story_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("stories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_idx: Mapped[int] = mapped_column(Integer, nullable=False)
    selected_idx: Mapped[int] = mapped_column(Integer, nullable=False)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    revealed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    answered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, server_default=func.now()
    )
