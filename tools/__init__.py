"""
WonderTale — Tool Functions (Phase 2)

These are Python functions registered as FunctionTools on the Orchestrator.
ADK automatically invokes them when the LLM decides to call them.
"""

from .research_tool import research_topic
from .story_tool import generate_story

__all__ = ["research_topic", "generate_story"]
