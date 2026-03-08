"""
WonderTale — Shared Session Helpers
"""

import logging

from google.adk.agents.live_request_queue import LiveRequestQueue
from google.genai import types

logger = logging.getLogger(__name__)


def apply_profile(
    session, msg: dict, live_queue: LiveRequestQueue | None
) -> "types.Content | None":
    """Update child profile in session state and optionally inject context into live queue.

    Returns the built Content so callers (e.g. text mode) can forward it themselves.
    Returns None if the profile has no name.
    """
    profile = msg.get("profile", {})
    session.state["child_profile"] = profile
    name = profile.get("name", "unknown")
    age = profile.get("age")
    interests = profile.get("interests", [])
    logger.info("Child profile applied [name=%s age=%s interests=%s]", name, age, interests)

    if not profile.get("name"):
        logger.warning("Profile has no name — skipping greeting injection")
        return None

    if msg.get("is_resume"):
        logger.info("Skipping profile greeting for resumed session")
        return None

    context_parts = [f"The child's name is {profile['name']}."]
    if profile.get("age"):
        context_parts.append(f"They are {profile['age']} years old.")
    if profile.get("interests"):
        context_parts.append(f"They love: {', '.join(profile['interests'])}.")

    pending_topic = msg.get("pending_topic", "").strip()

    if pending_topic:
        # Topic is known upfront — skip the conversational greeting loop and go
        # straight to research.  The model says ONE excitement sentence (naming the
        # topic) then immediately calls research_topic.  This collapses what would
        # otherwise be 2–4 turns of greeting → waiting → research into a single turn.
        instruction = (
            "[SYSTEM: Child profile received. "
            + " ".join(context_parts)
            + f" The child has already chosen their story topic: \"{pending_topic}\"."
            + " Say ONE short excitement sentence (max 10 words) naming the topic,"
            + " then IMMEDIATELY call research_topic. Do NOT greet at length."
            + " Do NOT ask what story they want — they already told you.]"
        )
    else:
        instruction = (
            "[SYSTEM: Child profile received. "
            + " ".join(context_parts)
            + " Greet the child warmly by name and introduce yourself as WonderTale."
            + " Do NOT ask for their name — you already know it.]"
        )

    content = types.Content(
        role="user",
        parts=[types.Part(text=instruction)],
    )

    if live_queue is not None:
        live_queue.send_content(content)

    return content
