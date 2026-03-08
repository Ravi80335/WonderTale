# WonderTale — Demo Video Script

**Target length:** 3-4 minutes
**Format:** Screen recording with voiceover narration
**Tools:** OBS / Loom / any screen recorder + microphone

> This video was created for the purposes of entering the Gemini Live Agent Challenge hackathon. #GeminiLiveAgentChallenge

---

## SCENE 1: Hook (0:00 - 0:15)

**[Screen: App splash screen → home screen]**

**Narration:**
> "What if a child could say any topic — volcanoes, dinosaurs, the ocean — and an AI would instantly research real facts, write a personalized adventure where they're the hero, generate custom illustrations, and narrate it all with an expressive voice? That's WonderTale."

---

## SCENE 2: Onboarding (0:15 - 0:35)

**[Screen: Walk through onboarding — name, age, interests, accessibility settings, companion name]**

**Narration:**
> "First, we personalize. WonderTale learns the child's name, age, interests, and accessibility needs — dyslexia-friendly fonts, ADHD pacing, or structured narratives for autism. Every story is tailored."

**[Show: Toggle dyslexia mode on in settings]**

---

## SCENE 3: Starting a Story (0:35 - 1:15)

**[Screen: Home screen → tap a topic suggestion or type "volcanoes" → voice input screen → transition to story screen]**

**Narration:**
> "The child picks a topic. Behind the scenes, six AI agents coordinate through Google ADK."

**[Screen: Show the 'Researching...' indicator]**

> "First, the Research Agent queries Google Search for real, verified facts about volcanoes."

**[Screen: Show 'Writing...' indicator]**

> "Then the Story Architect — powered by Gemini 2.5 Flash — weaves those facts into a personalized adventure. The child is always the hero."

**[Screen: Story text appears with word-by-word reveal, illustration fades in as background]**

> "While the Orchestrator narrates through the Gemini Live API with the Aoede voice, a parallel pipeline generates this custom illustration using Gemini Image Generation. Notice — the narration never pauses to wait for the image. They arrive independently."

---

## SCENE 4: The Multimodal Experience (1:15 - 2:00)

**[Screen: Full story view — illustration background, text overlay, controls bar]**

**Narration:**
> "This is what multimodal output looks like. Audio narration through bidirectional streaming. Accessibility-formatted text with word-by-word reveal. A custom illustration for every scene. And interactive choices — powered by a Choices Agent — so the child steers the adventure."

**[Screen: Show the two story choice cards appearing]**

> "Each choice generates a completely new chapter — new story, new illustration, new quiz."

**[Screen: Tap a choice → new chapter loads]**

---

## SCENE 5: Discover Panel (2:00 - 2:30)

**[Screen: Tap the Discover / book icon → panel slides up]**

**Narration:**
> "The Discover panel recaps the real facts the Research Agent found. And here's the Quiz Agent's work — comprehension questions tied to those facts. Learning disguised as play."

**[Screen: Answer a quiz question correctly → show the success state]**

---

## SCENE 6: Architecture (2:30 - 3:15)

**[Screen: Show the architecture-overview.svg diagram]**

**Narration:**
> "Under the hood: a FastAPI backend on Google Cloud Run. The Orchestrator Agent runs on the Gemini Live API — bidirectional audio with affective dialog and barge-in support. Five sub-agents — Research, Story Architect, Prompt Architect, Choices, and Quiz — all run through Google ADK using Gemini 2.5 Flash."

**[Screen: Show the agent-coordination.svg diagram]**

> "The key design decision: a three-coroutine architecture. The audio BIDI stream and the media side-channel operate independently. That's why narration is never blocked by image generation — everything flows in parallel."

**[Screen: Show the parallel fork section of the diagram]**

> "After the story is written, four streams launch simultaneously: audio narration, accessibility text, illustration generation, and interactive content. All powered by Google AI models and orchestrated through Google ADK."

---

## SCENE 7: Accessibility (3:15 - 3:35)

**[Screen: Parent Dashboard → toggle dyslexia mode → show font change. Toggle ADHD pacing → show segment style change]**

**Narration:**
> "And it's all accessible. Dyslexia-friendly fonts with increased spacing. ADHD pacing with short segments and progress indicators. Structured narratives for autism. A Parent Dashboard puts caregivers in control."

---

## SCENE 8: Close (3:35 - 3:50)

**[Screen: Story library showing saved stories with thumbnails]**

**Narration:**
> "Every story is saved — with illustrations, research facts, quiz results, and choices — ready to replay anytime."

**[Screen: Fade to WonderTale logo + tagline]**

> "WonderTale. AI storytelling for children, designed with neurodiversity in mind. Built with Google ADK, Gemini Live API, and Google Cloud for the Gemini Live Agent Challenge."

---

## PRODUCTION NOTES

### Recording Tips
- Use Chrome with the app running locally (`localhost:5173` + backend on `8000`)
- Set `AUDIO_MODE=true` for the live voice demo scenes (Scene 3-4); pre-record audio narration separately for clean voiceover
- Set `MOCK_IMAGES=false` with a Blaze API key for real Gemini-generated illustrations (much more impressive than placeholders)
- Record at 1920x1080 or higher
- Use a clean browser profile (no extensions visible)

### Text Overlay Suggestions
- Scene 1: "WonderTale — AI Storytelling Companion"
- Scene 3: Labels for each agent as they activate: "Research Agent → Google Search", "Story Architect → Gemini Flash", "Illustrator → Gemini Image"
- Scene 6: The SVG diagrams speak for themselves — let them fill the screen
- Scene 8: "Built for #GeminiLiveAgentChallenge"

### Music
- Soft, whimsical background music (royalty-free) — matches the children's storytelling theme
- Lower volume during narration, slight swell during Scene 6 (architecture reveal) and Scene 8 (close)

### Hashtag
Include in the video description and any social media posts:
**#GeminiLiveAgentChallenge**
