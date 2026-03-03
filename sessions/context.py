"""
WonderTale — Session Context Variable

Stores the active session_id in a contextvars.ContextVar so that tool
functions (which are awaited within the same asyncio context as the session
handler) can look up their session's media queue without needing an explicit
session_id argument in every tool signature.

Usage:
  # In session handler (audio.py / text.py):
  from sessions.context import current_session_id
  current_session_id.set(session.id)

  # In tool function (illustration_tool.py / story_tool.py):
  from sessions.context import current_session_id
  session_id = current_session_id.get()
"""

from typing import Any, Callable
import contextvars
import uuid

current_session_id: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "current_session_id", default=None
)

current_user_id: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "current_user_id", default=None
)

current_story_id: contextvars.ContextVar[uuid.UUID | None] = contextvars.ContextVar(
    "current_story_id", default=None
)

# Mutable dict — shared by reference across all tool calls within the same session.
# "count"       → chapters generated so far this session
# "max_chapters" → subscription tier cap (1 for Basic, 3 for Plus)
# Using a mutable dict ensures that asyncio task copies still point to the same object.
current_chapter_tracker: contextvars.ContextVar[dict | None] = contextvars.ContextVar(
    "current_chapter_tracker", default=None
)

async def inject_session_context(
    func: Callable[..., Any],
    session_id: str,
    user_id: str | None = None,
    story_id: uuid.UUID | None = None,
    *args: Any,
    **kwargs: Any,
) -> Any:
    """
    Wrap a tool function call to ensure contextvars are available.
    `media_queue.py` depends on `current_session_id.get()` to find the right queue.
    """
    token_sess = current_session_id.set(session_id)
    token_user = current_user_id.set(user_id)
    token_story = current_story_id.set(story_id)
    try:
        return await func(*args, **kwargs)
    finally:
        current_session_id.reset(token_sess)
        current_user_id.reset(token_user)
        current_story_id.reset(token_story)
