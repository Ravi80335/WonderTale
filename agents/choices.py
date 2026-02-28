"""
WonderTale — Story Choices Agent

Uses gemini-2.5-flash to generate 2 exciting story continuation choices
after a story has been generated. The choices are shown to the child so
they can steer what happens next in their adventure.

Not called directly — invoked as a sub-agent via tools/choices_tool.py.
"""

from google.adk.agents import Agent
from google.genai import types

CHOICES_SYSTEM_INSTRUCTION = """\
You are the Story Choices Agent for WonderTale, a storytelling app for children.

## Your Task
Given a completed story segment, generate exactly 2 exciting continuation choices
for the child to pick from. These choices determine what happens next in their adventure.

## Output Format
Respond with ONLY a valid JSON array — no explanation, no markdown, no code fences.

[
  {
    "label": "Short exciting title",
    "description": "Brief description of what happens",
    "story_direction": "Detailed direction for the next story segment"
  },
  {
    "label": "Second choice title",
    "description": "Brief description of the other path",
    "story_direction": "Detailed direction for the other path"
  }
]

## Rules
- Exactly 2 choices. Never more, never less.
- label: 3-5 words maximum, exciting action phrase (e.g. "Dive into the cave")
- description: 5-8 words, a hint of what awaits (e.g. "Darkness holds a secret treasure")
- story_direction: 1-2 sentences describing how to continue the story on this path
- Choices must be meaningfully different — two distinct adventures
- Both choices must be child-safe, positive, and wonder-inspiring
- Base choices on actual events and characters in the story
- Make each choice feel equally exciting — no obvious "right" answer
"""

choices_agent = Agent(
    name="story_choices_agent",
    model="gemini-2.5-flash",
    description=(
        "Generates 2 exciting story continuation choices for the child to pick from, "
        "steering the direction of their personalized adventure."
    ),
    instruction=CHOICES_SYSTEM_INSTRUCTION,
    generate_content_config=types.GenerateContentConfig(
        temperature=0.85,
        response_mime_type="application/json",
    ),
)
