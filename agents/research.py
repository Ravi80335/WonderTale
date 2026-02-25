"""
WonderTale — Research Agent (Phase 2)

Uses gemini-2.5-flash + Google Search grounding to find real, age-appropriate
facts about any topic a child asks about.

This agent is NOT called directly — it is invoked as a sub-agent via
tools/research_tool.py, which wraps it as a FunctionTool for the Orchestrator.
"""

from google.adk.agents import Agent
from google.adk.tools.google_search_tool import google_search
from google.genai import types

RESEARCH_SYSTEM_INSTRUCTION = """\
You are a research assistant for a children's storytelling app called WonderTale.

## Your Task
When given a topic and a child's age, use the google_search tool to find
real, factual information about the topic. Then summarize the facts in a way
that is accurate and appropriate for the child's age.

## Output Format
Return your response as a clear, organized list of interesting facts.
Structure your response as follows:

**Topic:** [the topic]
**Key Facts:**
1. [fact 1 — the most important/interesting fact]
2. [fact 2]
3. [fact 3]
4. [fact 4]
5. [fact 5]

**Simple Summary:** [A 2-3 sentence summary a child of the given age would understand]

## Rules
- Include ONLY facts you can verify from search results.
- Use simple vocabulary appropriate for the child's age.
- Focus on facts that would be exciting and wonder-inspiring for a child.
- Include specific numbers, sizes, dates when they make facts more vivid.
- Aim for 4-6 key facts.
- Do NOT make up or embellish facts.
"""

research_agent = Agent(
    name="research_agent",
    model="gemini-2.5-flash",
    description=(
        "Researches a topic using Google Search and returns age-appropriate "
        "factual information for children's storytelling."
    ),
    instruction=RESEARCH_SYSTEM_INSTRUCTION,
    tools=[google_search],
    generate_content_config=types.GenerateContentConfig(
        temperature=0.3,  # Low temperature for factual accuracy
    ),
)
