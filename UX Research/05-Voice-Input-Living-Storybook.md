# WonderTale UX/UI Spec — Part 5
# Screen Specs: Voice Input & The Living Storybook

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 5 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 5.1 Screen 3: Voice Input / Story Creation

**Purpose:** Capture the child's story wish through voice. This is the launchpad.

### Layout

```
┌─────────────────────────────────┐
│                                 │
│     ╭─ floating idea bubbles ─╮ │  Animated bg: deep indigo with
│     │  🦕    🚀    🌊        │ │  softly floating illustrated
│     │       🐉    ⭐         │ │  "idea bubbles" (30–50px circles
│     ╰────────────────────────╯ │  with theme illustrations inside)
│                                 │
│        ┌───────────────┐        │
│        │               │        │
│        │    SPARK      │        │  200×200px, `listening_eager`
│        │  (leaning     │        │  state: ears forward, wide eyes
│        │   forward)    │        │
│        └───────────────┘        │
│                                 │
│    "Tell me your story idea!"   │  --wt-h2, cream, breathing anim
│                                 │
│    ┌─────────────────────┐      │  Listening waveform: 200×60px
│    │  ▁▂▃▅▇▅▃▂▁▂▃▅▇    │      │  Amber bars responding to audio
│    └─────────────────────┘      │  amplitude in real-time
│                                 │
│           ┌──────┐              │
│           │  🎤  │              │  100px circle, gold bg
│           │      │              │  Mic icon (white, 36px)
│           └──────┘              │
│                                 │
└─────────────────────────────────┘
```

### Voice Input State Machine — Complete Specification

#### State: IDLE
| Property | Value |
|---|---|
| Companion | `listening_eager` — leaning forward, ears perked, wide hopeful eyes |
| Prompt | "Tell me your story idea!" visible, breathing opacity animation (0.85→1→0.85, 4s) |
| Mic button | 100px gold circle, pulsing scale (1.0→1.06, 2s), glow shadow |
| Waveform | Hidden |
| Idea bubbles | 6–8 illustrated circles floating lazily with parallax drift |
| Audio | Soft ambient hum (looping, very quiet) |
| Entry from | Tap mic button OR voice activity detected (Gemini VAD) → LISTENING |
| Timeout | After 5s silence → suggestion cards slide up |

#### State: LISTENING
| Property | Value |
|---|---|
| Companion | `listening_active` — one ear tilted toward child, focused expression |
| Prompt | Text fades to 40% opacity |
| Mic button | Expanded to 120px, ring animation (concentric circles pulsing outward) |
| Waveform | Active — 15 amber bars (200×60px) responding to mic amplitude in real-time |
| | Bars: 4px wide, 4px gap, height mapped to frequency bands, rounded-full caps |
| | Color: `--wt-accent-amber` at 80% opacity |
| Idea bubbles | Slowly drift outward toward edges (making room for waveform) |
| Audio | System mic active. All other audio muted. |
| Exit condition | Silence detected >2s by Gemini VAD → PROCESSING |

#### State: PROCESSING
| Property | Value |
|---|---|
| Companion | `thinking` — eyes up-left, tapping chin with paw |
| Waveform | Freezes at last shape → each bar transforms into sparkle → burst outward (Lottie) |
| Text | Companion speech bubble: "Ooh, I love that idea!" in --wt-h3, amber |
| Mic button | Fades to 60% opacity, stops pulsing |
| Audio | 3-note thinking chime (ascending, gentle) |
| Duration | 1–3 seconds (waiting for AI to parse intent) |
| Exit | AI confirms understanding → CONFIRMING |

#### State: CONFIRMING
| Property | Value |
|---|---|
| Companion | `excited` — bouncing, sparkle eyes, tail wagging |
| Display | Companion repeats parsed topic: "A story about **a dinosaur who loves painting**!" |
| | Text in --wt-h2, cream, with key topic in --wt-accent-gold |
| Buttons | Two large buttons stacked vertically: |
| | "Yes, let's go! ✦" — 75px gold CTA |
| | "Hmm, change it" — 56px, glass-morphism, secondary style |
| Audio | Excited musical motif (4 ascending notes, bright, 1s) |
| Companion voice | TTS: "A story about [topic]! Should we go on this adventure?" |
| "Yes" tap | → LAUNCHING |
| "Change" tap | → IDLE (reset, companion: "Okay! Tell me something else!") |

#### State: LAUNCHING (The Signature Transition)

This is the single most important moment in the entire app.

| Time | Visual | Audio | Technology |
|---|---|---|---|
| **0–300ms** | Companion raises paw/wand. Golden energy particles (8–12) begin spiraling FROM companion outward in a fibonacci spiral pattern. | Magical charge-up sound (rising pitch) | Rive `casting_spell` state + Canvas 2D particles |
| **300–800ms** | Particles multiply (to 40–60) and accelerate, covering screen in a swirling golden vortex. Background darkens to black through the vortex. | Charge-up intensifies, whooshing wind | Canvas 2D particle system at maximum |
| **800–1200ms** | Vortex brightens to white-gold flash. Peak brightness at 1000ms (100ms hold). Companion fades into the light. | Bright "DING" at peak | CSS `filter: brightness(3)` on canvas |
| **1200–1800ms** | Flash fades. First story illustration is revealed behind the dispersing particles. Full-bleed, portrait, filling entire viewport. | Illustration-appropriate ambient begins | Image loaded during PROCESSING state |
| **1800–2200ms** | Story text panel slides up from bottom: gradient overlay from transparent to 85% dark. 400ms ease-out-quad. | Ambient soundscape at 20% volume | Framer Motion `animate` from `y: 100%` |
| **2200–2500ms** | Magic writing cursor appears (glowing amber quill tip, 8px). Companion mini-face fades into top-right at 64px. | Soft chime as cursor appears | CSS animation + Rive mini canvas |
| **2500ms+** | First word of story begins to appear. TTS narration begins simultaneously. | Narration voice + ambient + first SFX if any | Word sync system engaged |

---

## 5.2 Screen 4: The Living Storybook — Core Experience

**Purpose:** This is the heart of WonderTale — where all multimodal magic converges. It sustains attention for 10–20 minutes delivering AI-generated story text, illustrations, narration, sound effects, and interactive moments in harmony.

### Layer Architecture

```
┌──────────────────────────────────────┐
│                                      │
│  z-1: STORY ILLUSTRATION             │  Full-bleed AI-generated scene
│  ┌──────────────────────────────┐    │  100vw × 100vh, object-fit: cover
│  │                              │    │
│  │                              │    │
│  │   (AI-generated scene:       │    │
│  │    watercolor forest with    │    │
│  │    glowing mushrooms)        │    │
│  │                              │    │  z-20: COMPANION MINI ──┐
│  │                              │    │  ┌────┐                 │
│  │                              │    │  │ 😊 │ 64×64px         │
│  │                              │    │  └────┘ top-right       │
│  │                              │    │
│  │  z-5: AMBIENT PARTICLES      │    │  Canvas overlay:
│  │  ✦   ˚      ·    ✦         │    │  fireflies/stardust/
│  │     ·    ✦      ˚           │    │  snow/bubbles (30–50)
│  │                              │    │
│  ├──────────────────────────────┤    │  z-15: PROGRESS BAR
│  │▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░ │    │  3px amber, top of panel
│  ├──────────────────────────────┤    │
│  │ z-10: STORY TEXT PANEL       │    │  Bottom 35% of screen
│  │ ┌────────────────────────┐   │    │  gradient: transparent →
│  │ │                        │   │    │  rgba(13,13,26,0.85)
│  │ │  The brave explorer    │   │    │
│  │ │  stepped into the      │   │    │  Text streams word-by-word
│  │ │  enchanted forest.     │   │    │  with magic cursor leading
│  │ │  ✦← (magic cursor)    │   │    │
│  │ │                        │   │    │
│  │ └────────────────────────┘   │    │
│  │                              │    │
│  │    ┌──────┐       ┌────┐    │    │  z-30: CONTROLS
│  │    │  ⏸  │       │ ✨ │    │    │  Pause (56px, left)
│  │    └──────┘       └────┘    │    │  Magic Wand (80px, right)
│  │    bottom-left    bottom-right    │
│  └──────────────────────────────┘    │
│                                      │
└──────────────────────────────────────┘
```

### Story Text Panel — Complete Specification

#### Panel Container

| Property | CSS Value |
|---|---|
| Position | `fixed`, `bottom: 0`, `left: 0`, `right: 0` |
| Height | `35vh` default, expandable to `50vh` on double-tap (reading mode) |
| Background | `linear-gradient(180deg, transparent 0%, rgba(13,13,26,0.85) 30%, rgba(13,13,26,0.90) 100%)` |
| Backdrop filter | `blur(8px)` on opaque portion only |
| Padding | `48px` top (fade zone), `24px` horizontal, `calc(32px + env(safe-area-inset-bottom))` bottom |
| Z-index | `var(--wt-z-text-panel)` (10) |

#### Text Container

| Property | Value |
|---|---|
| Max width | 340px (centered, prevents lines >50 characters) |
| Margin | `0 auto` (centered horizontally) |
| Font | `--wt-body-large` (24px) for ages 4–6, `--wt-body` (20px) for ages 7–10 |
| Color | `--wt-text-primary` (#FFF8F0) |
| Line height | 1.7 (ages 4–6), 1.65 (ages 7–10) |
| Text align | Left (never justified) |
| Scroll | Auto-scroll follows narration. Manual scroll pauses auto-scroll for 5s. |

#### Word-by-Word Streaming — The Signature Effect

Each word arrives as a structured data chunk from the AI stream and is animated individually:

**Per-Word Animation Sequence:**

| Phase | Duration | Properties Animated | Values |
|---|---|---|---|
| Arrival | 80ms | `opacity`, `transform`, `filter` | `0→1`, `scale(0.92)→scale(1)`, `blur(2px)→blur(0)` |
| Settle | 60ms | Final position lock | `ease-out-quad` completion |
| Highlight (if TTS active) | Duration of spoken word | `text-decoration` | Amber underline draws left-to-right |

**Magic Writing Cursor:**

| Property | Value |
|---|---|
| Shape | Glowing amber dot, 8px diameter |
| Glow | `box-shadow: 0 0 12px rgba(240,183,117,0.6)` |
| Position | Always at next-word insertion point |
| Trail | 4–6 trailing sparkle particles (Canvas 2D), each 2–3px, fading over 400ms |
| Sentence end | Cursor does small spiral (custom keyframe, 400ms) then pauses for `--wt-sentence-pause` |
| Paragraph end | Cursor fades out. 800ms pause. New paragraph begins. Cursor fades back in. |

**Paragraph Transition:**

| Phase | Duration | Effect |
|---|---|---|
| Completion | 600ms | Completed paragraph fades to 80% opacity |
| Scroll | 400ms | Content scrolls up by paragraph height + 16px |
| New paragraph | 200ms delay | New paragraph begins with cursor reappearing |

### Kinetic Typography — Emotional Word Effects

The AI stream includes emotion tags per word. Tagged words receive special visual treatment:

| Emotion Tag | CSS Class | Transform | Color | Extra Effect | Example |
|---|---|---|---|---|---|
| `[scary]` | `.wt-word-scary` | `translateX(±3px)` shake, 3 cycles | `#8B4E6B` (muted purple) | Slight vignette darkens screen edges for 1s | "The dragon **ROARED**!" |
| `[happy]` | `.wt-word-happy` | `translateY(-8px)` bounce + settle | `#FFD166` (gold) | 3–4 tiny sparkle particles burst from word | "She **laughed** with joy!" |
| `[whisper]` | `.wt-word-whisper` | `scale(0.85)` + italic | `#C8C0B8` at 70% opacity | Ambient volume dips 20% during word | "**Follow me**," she whispered |
| `[loud]` | `.wt-word-loud` | `scale(1.3)` + bold | `#F0B775` (amber) | Screen does 2px camera shake for 200ms | "**BOOM!** went the thunder" |
| `[wonder]` | `.wt-word-wonder` | `translateY(-4px)` float | `#8B9FD4` (periwinkle) | 2–3 sparkles orbit word for 1s | "It was truly **magical**" |
| `[fact]` | `.wt-word-fact` | None (stable) | Gold underline draws L→R | Tiny 📚 icon pulses beside word | "Blue whales weigh **150 tons**!" |
| `[action]` | `.wt-word-action` | `scale(1.1)` + bold | `#E88B72` (coral) | Speed lines (2 thin amber lines) behind word | "She **jumped** across!" |

**Implementation approach:**

```
// AI structured output per word:
{ "text": "ROARED", "emotion": "scary" }
{ "text": "magical", "emotion": "wonder" }
{ "text": "the", "emotion": null }  // no effect

// Frontend maps emotion → CSS class → Framer Motion variant
```

**Fallback heuristic** (if emotion tagging adds too much latency):
- ALL CAPS words → `loud`
- Words after "whispered" / "quietly" → `whisper`
- Exclamation sentences with action verbs → `action`
- Numbers/measurements → `fact`

---

### Illustration System — Scene Transitions

#### When Do Scenes Change?

The Story Architect generates a `[scene_change]` marker every 3–5 story segments (~60–90 seconds). This triggers the illustration pipeline.

#### Pre-Fetch Pipeline

```
Timeline:
├── Scene N narrating (60-90s)
│   ├── At ~30% through narration: trigger Scene N+1 image generation
│   ├── Image generates in 3-8 seconds (FLUX/Gemini)
│   ├── Image cached and ready
│   └── [scene_change] marker reached
│       └── Transition animation begins (image already loaded!)
│
├── Scene N+1 narrating
│   ├── At ~30% through: trigger Scene N+2...
│   └── ...and so on
```

Pre-fetch success rate: >90% (image ready before transition). For the remaining ~10%, the Story Crystal loading state absorbs the wait.

#### Scene Transition Animation (1500ms + loading if needed)

| Time | Layer | Effect |
|---|---|---|
| 0ms | Text | Streaming pauses at `[scene_change]` marker |
| 0–300ms | Illustration | Current scene dims: `filter: brightness(0.6)` over 300ms |
| 300–600ms | Particles | Golden particle wave enters from left edge (40–60 particles, Canvas 2D, moving right at 800px/s) |
| 300–600ms | Illustration | New illustration starts loading behind particles (opacity 0) |
| 600–1200ms | Particles + Illustration | Wave crosses screen; new illustration opacity rises 0→1 as wave passes each horizontal region |
| 1200–1500ms | Particles | Remaining particles dissipate (fadeout, 300ms each) |
| 1200–1500ms | Ambient | Particle system swaps to new scene type (forest→fireflies, ocean→bubbles, space→stars) |
| 1200–2000ms | Audio | Ambient soundscape crossfades to new scene (Howler.js, 2s crossfade) |
| 1500–1800ms | Text | 300ms delay, then text streaming resumes |

#### Story Crystal Loading State (When Image Isn't Pre-Fetched)

| Time | Effect | Technology |
|---|---|---|
| 0–400ms | Crystal orb materializes center-screen from a point (`scale(0)→scale(1)`, spring) | Framer Motion |
| 400ms+ | Crystal rotates slowly (8s/revolution). Internal glow pulses (1.5s cycle). 12–16 particles orbit. | CSS `rotate` + Canvas 2D orbital system |
| 400ms+ | Soft chiming increases tempo by 5%/second (building anticipation) | Howler.js `rate()` modulation |
| [image ready] | Crystal brightens 200% for 200ms (white flash) | CSS `filter: brightness(3)` |
| +200ms | Crystal shatters into 30+ fragments flying outward and dissolving | Lottie preset: crystal/glass shatter |
| +400ms | New illustration revealed behind (was loading at opacity 0) | CSS `opacity: 0→1` (400ms) |

**Minimum crystal duration:** 3 seconds (even if image is instant — anticipation is part of the magic).
**Maximum:** 15 seconds, then companion: "This is a tricky one! Let me keep looking while we continue..."

#### Illustration Style Consistency

| Property | Specification |
|---|---|
| Style prompt suffix | "digital watercolor children's book illustration, warm colors, soft edges, whimsical, no text in image, gentle lighting, painted texture, 9:16 portrait aspect ratio" |
| Character consistency | All prompts include child's description: "a [age]-year-old [child description] as the hero" |
| Companion in scenes | Every 3rd illustration includes Spark (companion) in the scene as a character |
| Color temperature | Night: cool blues + warm amber. Day: warm golds + soft greens. Fantasy: rich purples. |
| Resolution | 768×1344 (FLUX schnell) or 1024×1792 (Gemini), both 9:16 portrait |
| Fallback | 20 pre-generated "generic scene" illustrations categorized: forest, ocean, space, castle, cave, mountain, village, underwater, sky, cozy-room |

---

### Sound Design — Complete Audio Architecture

#### Five Audio Layers (Simultaneous)

| Layer | Source | Volume | Behavior |
|---|---|---|---|
| 1. Narration (TTS) | ElevenLabs Flash v2.5 streaming WebSocket | 1.0 (master) | Word-synced, character voices, primary audio |
| 2. Ambient Soundscape | Pre-loaded .mp3 (Freesound.org), 15–30s loops | 0.15–0.25 | Cross-fades between scenes (2s), matched to illustration |
| 3. Story SFX | Pre-loaded short .mp3 clips (<3s each) | 0.4–0.6 | Triggered on `[sfx]` tags: thunder, splash, roar, giggle, whoosh, etc. |
| 4. UI SFX | Pre-loaded .mp3 clips | 0.3 | Button taps, page turns, magic wand activation, star formation |
| 5. Background Music | Optional: AI-generated ambient or licensed tracks | 0.08–0.12 | Barely perceptible, mood-matched, loops indefinitely |

#### Ambient Soundscape Library

| Scene Type | Sound | File | Duration |
|---|---|---|---|
| Forest | Crickets, gentle wind, distant owl | `amb_forest.mp3` | 30s loop |
| Ocean | Gentle waves, distant seagulls | `amb_ocean.mp3` | 25s loop |
| Space | Deep ambient hum, electronic twinkle | `amb_space.mp3` | 30s loop |
| Castle | Echoing halls, distant fireplace, wind | `amb_castle.mp3` | 25s loop |
| Underwater | Bubbles, whale song, muffled water | `amb_underwater.mp3` | 30s loop |
| Cave | Dripping water, echoes, gentle wind | `amb_cave.mp3` | 25s loop |
| Village | Distant activity, birds, breeze | `amb_village.mp3` | 30s loop |
| Night/Bedroom | Crickets, soft clock tick, wind | `amb_night.mp3` | 30s loop |

#### SFX Trigger Map

| Tag from AI | Sound | When |
|---|---|---|
| `[sfx:thunder]` | Thunder rumble | Storms, scary moments |
| `[sfx:splash]` | Water splash | Ocean, rain, jumping in water |
| `[sfx:roar]` | Animal roar (gentle) | Dinosaurs, dragons, lions |
| `[sfx:giggle]` | Child giggle | Funny moments |
| `[sfx:whoosh]` | Wind whoosh | Flying, running, magic spells |
| `[sfx:sparkle]` | Magical chime | Discovery, transformation, magic |
| `[sfx:footsteps]` | Soft footsteps | Walking, exploring |
| `[sfx:door]` | Creaky door | Entering new areas |
| `[sfx:heartbeat]` | Gentle heartbeat | Suspense, anticipation |
| `[sfx:birdsong]` | Birds singing | Morning, nature, peaceful |

#### Progressive Wind-Down Protocol

| Timer % | Narration | Ambient | Particles | Colors | Companion |
|---|---|---|---|---|---|
| 0–70% | Normal speed, normal expression | 100% volume | 100% count, 100% speed | Normal palette | Story-appropriate emotions |
| 70–80% | Speed ×0.95, stability +0.05 | 80% volume | 85% count, 80% speed | +5% amber tint | Calmer reactions |
| 80–90% | Speed ×0.90, stability +0.10 | 60% volume | 70% count, 60% speed | +10% amber, -10% saturation | Occasional yawns |
| 90–95% | Speed ×0.85, whisper-like | 40% volume | 50% count, 40% speed | +15% amber, -20% saturation | Sleepy eyes, slow blinks |
| 95–100% | Concluding narration, very gentle | 20% volume | 30% count, 20% speed | Heavy amber wash | Nodding off, content smile |
| Story end | Final words trail off softly | Fades to 0 over 5s | Fade to 0 | Fades to black over 5s | Sleepy wave goodbye |
