"""
WonderTale — Database Module

Async SQLAlchemy engine + session factory backed by PostgreSQL (asyncpg).

Usage:
    from db import get_db
    async with get_db() as db:
        result = await db.execute(...)

The module is intentionally designed to be a no-op when DATABASE_URL is not
set — the app degrades gracefully to localStorage-only mode.
"""

import os
import logging
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    AsyncEngine,
    create_async_engine,
    async_sessionmaker,
)
from sqlalchemy.orm import DeclarativeBase

logger = logging.getLogger(__name__)

DATABASE_URL = os.getenv("DATABASE_URL", "")

# Shared engine — None when DB is not configured
_engine: AsyncEngine | None = None
_SessionFactory: async_sessionmaker[AsyncSession] | None = None


class Base(DeclarativeBase):
    pass


async def init() -> None:
    """Create engine + all tables. Call from FastAPI lifespan."""
    global _engine, _SessionFactory

    if not DATABASE_URL:
        logger.warning("DATABASE_URL not set — DB persistence disabled")
        return

    logger.info("Initialising DB engine")
    _engine = create_async_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        echo=False,
    )
    _SessionFactory = async_sessionmaker(
        _engine, expire_on_commit=False, class_=AsyncSession
    )

    # Import models so Base.metadata is populated before create_all
    from db import models  # noqa: F401
    from subscriptions import models as _sub_models  # noqa: F401

    async with _engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("DB tables ready")


async def close() -> None:
    """Dispose engine on shutdown."""
    if _engine:
        await _engine.dispose()
        logger.info("DB engine disposed")


async def get_db_session():
    """Yields an AsyncSession for FastAPI Depends."""
    if _SessionFactory is None:
        yield None
        return
    async with _SessionFactory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


@asynccontextmanager
async def get_db():
    """Async context manager that yields an AsyncSession (or None if DB disabled)."""
    async for session in get_db_session():
        yield session


def is_available() -> bool:
    return _engine is not None
