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

import contextvars

current_session_id: contextvars.ContextVar[str | None] = contextvars.ContextVar(
    "current_session_id", default=None
)
