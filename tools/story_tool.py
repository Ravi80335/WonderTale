"""
WonderTale — Story Generation Tool (Phase 2)

A Python function that runs the Story Architect as a sub-agent.
Registered as a FunctionTool on the Orchestrator so the LLM can call it.

The function is async because it runs inside ADK's event loop (FastAPI).
ADK's FunctionTool natively supports async functions.
"""

from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

from agents.story import story_agent


async def generate_story(
    topic: str,
    research_facts: str,
    child_name: str = "the child",
    child_age: int = 8,
    interests: str = "",
) -> dict:
    """Generate a personalized adventure story based on research facts.

    Call this tool AFTER calling research_topic to get facts first. Use the
    research results to create a short, exciting adventure story where the
    child is the hero.

    Args:
        topic: The subject of the story (e.g. "black holes", "dinosaurs").
        research_facts: The facts returned by research_topic to weave into the story.
        child_name: The child's name — they will be the hero of the story.
        child_age: The child's age for vocabulary calibration.
        interests: The child's interests to incorporate into the story.

    Returns:
        A dictionary with the generated story text.
    """
    print(f"[Story] 📖 Generating story for: {child_name} about {topic}")

    session_service = InMemorySessionService()
    runner = Runner(
        agent=story_agent,
        app_name="wondertale_story",
        session_service=session_service,
    )

    session = await session_service.create_session(
        app_name="wondertale_story",
        user_id="system",
    )

    prompt = (
        f"Create a personalized adventure story about: {topic}\n\n"
        f"## Research Facts\n{research_facts}\n\n"
        f"## Child Profile\n"
        f"- Name: {child_name}\n"
        f"- Age: {child_age}\n"
        f"- Interests: {interests}\n\n"
        f"Write the story now. Make {child_name} the hero!"
    )

    content = types.Content(
        role="user",
        parts=[types.Part(text=prompt)],
    )

    response_text = ""
    async for event in runner.run_async(
        user_id="system",
        session_id=session.id,
        new_message=content,
    ):
        if event.content and event.content.parts:
            for part in event.content.parts:
                if part.text and not event.partial:
                    response_text = part.text

    await runner.close()
    print(f"[Story] ✅ Done — {len(response_text)} chars")
    return {"status": "success", "story": response_text}
