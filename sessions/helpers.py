"""
WonderTale — Shared Session Helpers
"""

from google.adk.agents.live_request_queue import LiveRequestQueue
from google.genai import types


def apply_profile(
    session, msg: dict, live_queue: LiveRequestQueue | None
) -> "types.Content | None":
    """Update child profile in session state and optionally inject context into live queue.

    Returns the built Content so callers (e.g. text mode) can forward it themselves.
    Returns None if the profile has no name.
    """
    profile = msg.get("profile", {})
    session.state["child_profile"] = profile
    print(f"[Session] Child profile updated: {profile.get('name', 'unknown')}")

    if not profile.get("name"):
        return None

    context_parts = [f"The child's name is {profile['name']}."]
    if profile.get("age"):
        context_parts.append(f"They are {profile['age']} years old.")
    if profile.get("interests"):
        interests = ", ".join(profile["interests"])
        context_parts.append(f"They love: {interests}.")

    content = types.Content(
        role="user",
        parts=[types.Part(text=(
            "[SYSTEM: Child profile received. "
            + " ".join(context_parts)
            + " Greet the child warmly by name and introduce yourself as WonderTale."
            + " Do NOT ask for their name — you already know it.]"
        ))],
    )

    if live_queue is not None:
        live_queue.send_content(content)

    return content
