# WonderTale UX/UI Spec — Part 6
# Interruption System, Choice Cards & Research Visualization

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 6 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 6.1 The Magic Wand Button

The Magic Wand is the single most important interactive element during storytelling. It is the child's gateway to creative agency.

### Visual Specification

| Property | Idle State | Active Invitation | Pressed |
|---|---|---|---|
| Position | `fixed`, `bottom: calc(24px + safe-area)`, `right: 24px` | Same | Same |
| Touch target | 80×80px | 80×80px | 80×80px |
| Visual size | 56px circle (inside touch target) | 56px circle | Scale to 0.94 (54px) |
| Background | `--wt-accent-gold` (#FFD166) | `--wt-accent-gold` | `--wt-accent-gold` |
| Icon | Wand SVG (white, 28px) | Wand SVG with sparkle dots | Wand SVG |
| Glow | `0 0 20px rgba(255,209,102,0.3)` | `0 0 40px rgba(255,209,102,0.6)` + sparkle particles | Glow intensifies briefly |
| Animation | Scale 1.0→1.06→1.0 (2s ease-in-out infinite) | 4–6 sparkle particles orbiting (Canvas 2D) | Ripple from center (300ms) |
| Opacity | 0.85 | 1.0 | 1.0 |

### "Active Invitation" State

When the AI detects a natural pause point ideal for interaction (end of a dramatic beat, question in the narrative), the Magic Wand enters Active Invitation:
- Glow doubles in intensity and radius
- 4–6 small sparkle particles orbit the button
- Subtle "ding" chime plays (single note, very soft)
- State lasts 5 seconds, then returns to idle if untapped
- This is a **suggestion**, never a requirement — the child can always ignore it

### Voice Alternative: Wake Word

| Property | Value |
|---|---|
| Wake word | "Hey [CompanionName]!" (e.g., "Hey Spark!") |
| Detection | Gemini Live API's built-in voice activity detection (always listening during story) |
| Barge-in | Narration audio fades immediately on detection (no need to wait for full wake word) |
| Visual feedback | Same as Magic Wand tap — golden glow overlay begins |
| Fallback | If wake word isn't detected cleanly, child can always tap the Magic Wand |

---

## 6.2 Interruption Mode — Complete Specification

### Entry Animation (600ms)

```
Timeline:
0ms ──── 100ms ──── 300ms ──── 500ms ──── 600ms
  │         │          │          │          │
  │    Narration   Screen     Companion   Waveform
  │    fades to    edges get   expands    appears +
  │    10% vol.    golden      64→180px   companion
  │    Text        glow        (center-   speaks
  │    pauses      (8px        top)
  │                inset       Rive state:
  │                amber       "listening_
  │                shadow)     delighted"
```

**Detailed breakdown:**

| Time | Layer | Effect | CSS/Animation |
|---|---|---|---|
| 0–100ms | Audio | TTS volume: `1.0 → 0.1` (fade, not cut) | Howler `volume()` tween |
| 0–100ms | Text | Streaming pauses immediately (mid-word is fine) | JS `pause()` on stream |
| 100–300ms | Screen | Screen edges receive warm golden glow | `box-shadow: inset 0 0 60px rgba(255,209,102,0.4)` on main container |
| 100–300ms | Illustration | Dims to 70% brightness | `filter: brightness(0.7)` transition 200ms |
| 300–500ms | Companion | Mini-face (64px, top-right) expands and moves to center-top (180px) | Framer Motion: `layout` + `animate={{ width: 180, height: 180, x: centerX, y: 100 }}` |
| 300–500ms | Companion | Transitions to `listening_delighted` — turned to camera, wide smile, ears perked | Rive input trigger |
| 500–600ms | Waveform | Voice listening waveform appears below companion (200×40px, amber) | Framer Motion `animate={{ opacity: 1, y: 0 }}` from `y: 20px` |
| 500–600ms | Companion voice | Speaks greeting (random from pool) | ElevenLabs or pre-recorded |

**Companion greeting pool:**
- "Oh! What's on your mind?"
- "You have an idea!"
- "Tell me, tell me!"
- "I'm all ears!" *(companion wiggles ears)*
- "Ooh, what should happen next?"

### During Interruption — Interaction Routing

| Child Says... | Detected Intent | System Response | Visual Feedback |
|---|---|---|---|
| "How big are blue whales?" | **Factual question** | Routes to Research Agent → Research Visualization | Companion: "Great question! Let me find out!" → Enchanted Encyclopedia |
| "Make a dragon appear!" | **Story redirect** | Routes to Story Architect with new element | Companion: "Ooh, a dragon! I love it!" → Story Shift animation |
| "Make it less scary" | **Tone adjustment** | Modifies story tone/intensity parameters | Companion: "Of course! Let's make it gentler." → Color temperature warms |
| "What happened to the princess?" | **Story question** | AI explains within narrative context | Companion answers in-character, no overlay |
| "Keep going" / "continue" | **Resume** | Exits interruption, resumes narration | Companion nods → shrinks back to mini |
| "I want to stop" | **End session** | Begins story conclusion sequence | Companion: "Let's finish our story beautifully!" → Wind-down |
| *Silence for >8 seconds* | **Timeout** | Gentle prompt from companion | "Want to keep going with the story?" + 2 choice cards: "Keep going" / "New idea" |

### Exit Animation (400ms)

| Time | Layer | Effect |
|---|---|---|
| 0–200ms | Screen | Golden glow fades from edges (`opacity: 0.4 → 0`) |
| 0–200ms | Companion | Shrinks from 180px back to 64px, moves to top-right corner |
| 0–200ms | Waveform | Fades out (`opacity: 1 → 0`) |
| 200–300ms | Illustration | Brightens back to 100% (`filter: brightness(1.0)`) |
| 300–400ms | Audio | Narration fades in `0.1 → 1.0`. Text streaming resumes from exact pause point. |

---

## 6.3 Choice Cards — Story Branch Points

### When Do Choices Appear?

The Story Architect generates choice points every 2–4 scenes (approximately every 3–5 minutes). Choices are generated as structured output:

```json
{
  "type": "choice",
  "choices": [
    {
      "label": "Follow the whale",
      "description": "Dive deeper into the ocean with the glowing whale",
      "image_prompt": "child swimming alongside a glowing blue whale in deep ocean, watercolor style",
      "story_direction": "The hero follows the whale into an underwater cave..."
    },
    {
      "label": "Explore the island",
      "description": "Climb up to the mysterious island with tall palm trees",
      "image_prompt": "child climbing onto a tropical island with tall palms and a volcano, watercolor style",
      "story_direction": "The hero swims to shore and discovers footprints in the sand..."
    }
  ]
}
```

### Choice Card Layout

```
┌──────────────────────────────────────┐
│                                      │
│  (illustration dimmed to 60%)        │
│                                      │
│        ┌───────────────┐             │
│        │    SPARK      │             │  Companion expanded (160px)
│        │  (describing  │             │  "Should we follow the whale
│        │   choices)    │             │   or explore the island?"
│        └───────────────┘             │
│                                      │
│    ┌──────────┐    ┌──────────┐     │  Two choice cards
│    │          │    │          │     │  160×220px each
│    │  🐋      │    │  🏝️     │     │  24px gap between
│    │ (whale   │    │ (island  │     │  centered on screen
│    │  illust) │    │  illust) │     │
│    │          │    │          │     │
│    ├──────────┤    ├──────────┤     │
│    │ Follow   │    │ Explore  │     │
│    │ the      │    │ the      │     │
│    │ whale    │    │ island   │     │
│    └──────────┘    └──────────┘     │
│                                      │
└──────────────────────────────────────┘
```

### Choice Card Component Spec

| Property | Value |
|---|---|
| **Card size** | 160×220px |
| **Gap** | 24px between cards |
| **Position** | Centered horizontally, vertically at ~55% from top |
| **Border radius** | `--wt-radius-lg` (24px) |
| **Background** | `--wt-bg-secondary` (#1A1F3A) |
| **Border** | 2px `rgba(255,248,240,0.15)` |
| **Shadow** | `0 8px 32px rgba(0,0,0,0.3)` |
| **Illustration zone** | Top 60% (160×132px), AI-generated thumbnail or themed icon, `object-fit: cover`, rounded top |
| **Label zone** | Bottom 40% (160×88px), padding 12px, centered |
| **Label text** | `--wt-h3` (22px, SemiBold), `--wt-text-primary`, max 3 words, centered |
| **Label audio** | Companion reads each label aloud while pointing/gesturing toward it |

### Choice Card Animations

**Entry (500ms):**

| Time | Left Card | Right Card |
|---|---|---|
| 0ms | `x: -200px, opacity: 0, scale: 0.8` | `x: +200px, opacity: 0, scale: 0.8` |
| 0–400ms | Slides in from left with bounce easing | Hidden (stagger) |
| 100–500ms | — | Slides in from right with bounce easing |
| 500ms | Both cards in final position with subtle floating animation | |

**Floating idle:** `translateY(±4px)` over 3s, alternating phase between cards.

**Selection (800ms):**

| Time | Selected Card | Unselected Card |
|---|---|---|
| 0–200ms | Scale to 1.05, golden border glow (`0 0 16px rgba(255,209,102,0.5)`), golden "ding" sound | Fades to 40% opacity |
| 200–400ms | Holds at 1.05, companion reacts excitedly | Slides out (opposite direction from entry), `opacity → 0` |
| 400–800ms | Moves to center screen → **explodes into colored particles** (theme-matched) | Gone |

### Story Shift Animation (After Choice, 1800ms)

| Time | Effect | Technology |
|---|---|---|
| 0–400ms | Selected card particles (40–60) burst outward in all directions from center | Canvas 2D particle explosion |
| 400–800ms | Particles swirl and converge into a wave pattern, washing across the illustration from the card's position | Canvas 2D: directional particle flow |
| 800–1400ms | Current illustration cross-dissolves with new scene (triggered by choice's `story_direction`) | CSS crossfade + new image load |
| 1400–1800ms | New scene fully revealed. Particles settle and become new ambient type. | Particle system swap |
| 1800ms+ | Companion makes excited remark. Narration resumes with new direction. | TTS + text stream |

**Companion choice reactions (examples):**
- "A friendly dragon! I love it! I wonder what it looks like..."
- "The enchanted forest! I can already hear the leaves rustling!"
- "Ooh, the crystal cave! I bet it sparkles like a thousand stars!"

### Choice Timeout Behavior

| Age Group | Timeout | Prompt | Auto-Selection |
|---|---|---|---|
| Ages 4–6 | None (infinite patience) | After 20s: companion gently describes options again | Never |
| Ages 7–10 | 15s soft prompt | Companion: "The story is waiting for you..." + foot-tapping anim | Never (child must choose) |

---

## 6.4 Research Visualization: The Enchanted Encyclopedia

**When triggered:** Child asks a factual question during interruption, OR the Story Architect determines real facts should be woven in (e.g., story mentions blue whales → triggers research for real whale facts).

### Full Animation Sequence

#### Phase 1: TRIGGER (0–500ms)

| Element | Effect |
|---|---|
| Companion | Perks up, eyes sparkle: "Great question! Let me look that up in my special book!" |
| Companion state | Transitions to `story_curious` — glasses appear on face, leaning forward |
| Audio | Curious "hmm!" sound effect |
| UI | Interruption golden glow shifts to a softer, bluer magical tint |

#### Phase 2: BOOK APPEARS (500–1000ms)

| Element | Effect |
|---|---|
| Book entry | Ornate leather-bound book materializes center-screen from a swirl of golden particles |
| Book size | ~200×260px, illustrated with magical runes on cover, glowing clasp |
| Book animation | Sparkle convergence (Lottie): 20+ particles spiral inward → coalesce into book shape |
| Position | Centered, ~35% from top of screen |
| Companion | Reaches into satchel (on first appearance), pulls book out |

#### Phase 3: BOOK OPENS (1000–1500ms)

| Element | Effect |
|---|---|
| Clasp | Glows amber, then unlatches with a soft "click" |
| Book open | Pages spread open with satisfying flutter (Rive or Lottie pre-built animation) |
| Light | Warm golden light emanates from open pages, fills nearby area |
| Audio | Page flutter sound + soft "ahhh" choir note (wonder) |

#### Phase 4: SEARCHING (1500ms – [API return]) — EXTENSIBLE LOOP

This phase runs for **as long as the Google Search API needs**, with a minimum of 3 seconds.

| Element | Behavior |
|---|---|
| Pages | Flutter rapidly in a continuous loop (Rive/Lottie) |
| Butterflies | 8–12 luminous text-butterflies (small glowing particles, 12–16px, wing-flap animation) rise from pages and swirl in a circular pattern above the book |
| Butterfly paths | Each follows a slightly different Lissajous curve orbit, creating organic, non-repetitive movement |
| Companion | Watching with wonder, occasionally pointing at a butterfly |
| Audio | Soft, rhythmic chiming that gradually increases in tempo (0.5%/second) — building anticipation |
| Loop extensibility | This entire state loops seamlessly. Butterflies continue orbiting, pages keep fluttering, chimes keep rising. |

**Maximum duration:** 15 seconds. If API hasn't returned:
- Companion: "This is a really interesting question! Let me keep looking while we continue the story..."
- Book gently closes, butterflies disperse
- Story resumes; fact gets woven in later when API returns (asynchronous insertion)

#### Phase 5: DISCOVERY ([API return] + 0–800ms)

| Element | Effect |
|---|---|
| Butterflies | Converge from their orbits back onto the book pages, settling like butterflies landing on flowers |
| Pages | Stop fluttering, settle on a specific "page" |
| Page content | A beautifully illustrated "fact page" materializes: simple illustration (80×80px) of the subject + 1–2 sentence fact in elegant text |
| Audio | Discovery chime (bright, 3-note ascending, satisfying) |
| Companion | Gasps with delight |

#### Phase 6: COMPANION READS ([API return] + 800–3000ms)

| Element | Effect |
|---|---|
| Companion voice | Reads fact with genuine wonder, IN CHARACTER: "Can you believe it?! Blue whales can be as long as THREE school buses! That's HUGE!" |
| Fact card | Appears below book as a separate display card: |

**Fact Card Spec:**

```
┌─────────────────────────────────┐
│ ┌──────┐                        │
│ │ 🐋   │  Did you know?         │  Badge: amber bg, rounded-full
│ │(illu-│                        │
│ │stra- │  Blue whales can be    │  --wt-fact (20px, Bold, gold)
│ │tion) │  as long as THREE      │
│ │      │  school buses!         │  Max 2 sentences
│ └──────┘                        │
└─────────────────────────────────┘
```

| Property | Value |
|---|---|
| Size | 320×140px (auto-height based on content) |
| Position | Below book, centered |
| Background | `rgba(26,31,58,0.95)`, `border: 2px solid rgba(255,209,102,0.4)` |
| Radius | `--wt-radius-lg` (24px) |
| Illustration | Left 30%: small themed illustration (pre-generated or icon) |
| Text | Right 70%: `--wt-fact` style (20px Bold, gold/cream) |
| Badge | Top-left: "Did you know?" in `--wt-caption`, amber bg, rounded-full pill |
| Entry | Fades in + slides up 20px over 400ms |

#### Phase 7: WEAVING ([API return] + 3000–4000ms)

| Element | Effect |
|---|---|
| Book | Gently closes with soft "thump". Dissolves into golden sparkles over 800ms. |
| Sparkles | Drift from book position back into the story illustration, as if "entering" the story world |
| Fact card | Fades out over 600ms (after companion has read it aloud) |
| Companion | "Let me add that to our story!" — shrinks back to mini-face (64px) |

#### Phase 8: RESUME ([API return] + 4000ms+)

| Element | Effect |
|---|---|
| Interruption overlay | Golden/magical glow fades from edges (400ms) |
| Illustration | Brightens back to 100% |
| Narration | Resumes WITH the fact naturally woven in: "And as [hero] looked at the magnificent whale, she remembered something amazing — it was as long as three school buses!" |
| Text | Fact sentence uses `[fact]` emotion tag for gold underline treatment |

---

## 6.5 Alternative Research Visualizations (Stretch Goals)

For story theme variety, implement ONE alternative beyond the Enchanted Encyclopedia:

| Theme | Visualization | Key Animation |
|---|---|---|
| **Space** | "Wisdom Telescope": Companion peers through brass telescope → screen zooms through cosmic dust → stars connect into constellation that morphs into fact subject → crystallizes into fact card | Star connect-the-dots animation |
| **Ocean** | "Deep Sea Pearl": Glowing pearl rises from ocean floor → opens like oyster → luminous scroll unrolls with fact → bioluminescent glow | Rising pearl + bioluminescence |
| **Fantasy** | "Curiosity Cauldron": Ingredients toss into bubbling cauldron → color-changing liquid → fact-bubble rises → pops to reveal answer in decorative medallion | Bubbling liquid + rising bubble |
| **Nature** | "Wise Tree": Ancient tree trunk opens like a door → tiny library inside → book opens to fact page → vines grow to frame the fact | Growing vines + miniature library |
| **Dinosaurs** | "Time Crystal": Glowing crystal cracks → reveals window into the past → paleontological scene → fact overlaid as "field notes" | Crystal fracture + time-ripple |

**Hackathon scope:** Implement Enchanted Encyclopedia (primary) + ONE alternative. Select based on demo story theme.
