"""
WonderTale — Research Topic Tool (Phase 2)

A Python function that runs the Research Agent as a sub-agent.
Registered as a FunctionTool on the Orchestrator so the LLM can call it.

The function is async because it runs inside ADK's event loop (FastAPI).
ADK's FunctionTool natively supports async functions.
"""

from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

from agents.research import research_agent


async def research_topic(topic: str, child_age: int = 8) -> dict:
    """Research a topic using Google Search and return age-appropriate facts.

    Call this tool when the child asks about a factual topic they want to learn
    about — like dinosaurs, space, volcanoes, the ocean, animals, history, etc.
    Do NOT call this for casual conversation, greetings, or follow-up questions
    about a story you already told.

    Args:
        topic: The subject the child wants to learn about (e.g. "black holes", "dinosaurs").
        child_age: The child's age for vocabulary calibration. Defaults to 8.

    Returns:
        A dictionary with the research results containing facts and a summary.
    """
    print(f"[Research] 🔍 Researching: {topic} (age: {child_age})")

    session_service = InMemorySessionService()
    runner = Runner(
        agent=research_agent,
        app_name="wondertale_research",
        session_service=session_service,
    )

    session = await session_service.create_session(
        app_name="wondertale_research",
        user_id="system",
    )

    prompt = (
        f"Research the following topic for a {child_age}-year-old child: {topic}\n"
        f"Find real, fascinating facts and present them in an age-appropriate way."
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
    print(f"[Research] ✅ Done — {len(response_text)} chars")
    return {"status": "success", "research": response_text}
