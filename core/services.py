"""
WonderTale — ADK Service Singletons

Centralizes the session service and runners so all route/session
modules share the same instances without circular imports.
"""

from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService

from .agent import root_agent, text_agent

session_service = InMemorySessionService()

audio_runner = Runner(
    agent=root_agent,
    app_name="wondertale",
    session_service=session_service,
)

text_runner = Runner(
    agent=text_agent,
    app_name="wondertale",
    session_service=session_service,
)
