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
        # ── Connection pool tuned for a small server (1 vCPU, ~628 MB RAM) ──
        # Target: ≤ 10 app connections, leaving headroom for superuser reserve,
        # migrations, and admin queries on a 20-connection PostgreSQL instance.
        pool_size=4,          # persistent connections kept alive
        max_overflow=6,       # burst headroom → 10 total max
        pool_timeout=10,      # fail fast rather than queue for 30 s
        pool_recycle=300,     # recycle connections every 5 min (avoids stale)
        pool_pre_ping=True,   # validate connection before use
        echo=False,
        connect_args={
            # asyncpg: abort queries that hang longer than 30 s
            "command_timeout": 30,
        },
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
