# WonderTale UX/UI Spec — Part 3
# Screen Architecture & Navigation Map

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 3 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 3.1 Complete Screen Inventory

WonderTale consists of **9 primary screens** organized into 3 experience phases, plus 4 overlay states that appear on top of the Living Storybook.

### Phase 1: Setup (First Launch Only)

| # | Screen | Purpose | Time on Screen |
|---|---|---|---|
| 1a | Welcome / Companion Intro | Meet Spark, establish emotional bond | 10–15s |
| 1b | Child Profile Setup | Name, age, interests (3 steps) | 30–60s |
| 1c | Accessibility Setup | Parent-facing toggles (optional) | 20–40s |
| 1d | Companion Naming | Name the companion (delight moment) | 10–20s |

### Phase 2: Hub (Always Accessible)

| # | Screen | Purpose | Entry Point |
|---|---|---|---|
| 2 | Home / Story Launcher | Central hub, start new story | App launch (returning user) |
| 8 | Story Library (Constellation) | Browse past stories as stars | Bottom nav from Home |
| 9 | Parent Dashboard | Settings, accessibility, analytics | PIN-gated from Home |

### Phase 3: Story Session (Linear, No Side-Navigation)

| # | Screen | Purpose | Duration |
|---|---|---|---|
| 3 | Voice Input / Story Creation | Child speaks story wish | 15–45s |
| 4 | Living Storybook (CORE) | Narration + illustration + audio | 5–20 min |
| 7 | Story Completion | Celebration + constellation + sleep | 30–60s |

### Overlay States (On Top of Living Storybook)

| # | Overlay | Trigger | Duration |
|---|---|---|---|
| 5a | Interruption Mode | Magic Wand tap or wake word | 5–30s |
| 5b | Choice Cards | AI-generated story branch point | 5–20s |
| 6 | Research Visualization | Child asks factual question | 8–15s |

---

## 3.2 Navigation Flow Diagram (Text)

```
┌─────────────────────────────────────────────────────────┐
│                    APP LAUNCH                            │
│                       │                                  │
│              ┌────────┴────────┐                         │
│              │                 │                         │
│        First Launch?      Returning?                     │
│              │                 │                         │
│              ▼                 ▼                         │
│    ┌──────────────┐   ┌──────────────┐                  │
│    │  ONBOARDING  │   │     HOME     │◄─────────────┐   │
│    │  (1a→1b→1c   │   │    Screen    │              │   │
│    │   →1d)       │   │              │              │   │
│    └──────┬───────┘   └──┬───┬───┬──┘              │   │
│           │              │   │   │                  │   │
│     Curtain Open         │   │   │                  │   │
│           │              │   │   │                  │   │
│           ▼              │   │   │                  │   │
│    ┌──────────────┐      │   │   │                  │   │
│    │     HOME     │◄─────┘   │   │                  │   │
│    └──────────────┘          │   │                  │   │
│                              │   │                  │   │
│         ┌────────────────────┘   │                  │   │
│         │                        │                  │   │
│         ▼                        ▼                  │   │
│  ┌──────────────┐    ┌────────────────┐             │   │
│  │ STORY LIBRARY │    │ PARENT DASHBOARD│             │   │
│  │ (Constellation)│    │   (PIN-gated)  │             │   │
│  └──────┬───────┘    └────────────────┘             │   │
│         │ (back)                                     │   │
│         └────────────────────────────────────────────┘   │
│                                                         │
│  ═══════════════ STORY SESSION (locked-in) ════════════  │
│                                                         │
│    HOME ──tap CTA──▶ ┌──────────────┐                   │
│                       │  VOICE INPUT  │                  │
│                       │   Screen 3    │                  │
│                       └──────┬───────┘                  │
│                              │ Golden Vortex             │
│                              ▼                          │
│                    ┌───────────────────┐                 │
│                    │  LIVING STORYBOOK │                 │
│                    │     Screen 4      │◄──────────┐    │
│                    │                   │           │    │
│                    │  ┌─────────────┐  │           │    │
│                    │  │ INTERRUPTION│  │   (resume) │    │
│                    │  │  Overlay 5a │──┘           │    │
│                    │  └─────────────┘              │    │
│                    │  ┌─────────────┐              │    │
│                    │  │ CHOICE CARDS│              │    │
│                    │  │  Overlay 5b │──┘           │    │
│                    │  └─────────────┘              │    │
│                    │  ┌─────────────┐              │    │
│                    │  │  RESEARCH   │              │    │
│                    │  │  Overlay 6  │──┘           │    │
│                    │  └─────────────┘              │    │
│                    │                   │              │
│                    └────────┬──────────┘              │
│                             │ Story ends              │
│                             ▼                         │
│                    ┌───────────────────┐              │
│                    │ STORY COMPLETION  │              │
│                    │     Screen 7      │              │
│                    └───┬──────────┬────┘              │
│                        │          │                   │
│               "Another Story" "Time to Sleep"         │
│                        │          │                   │
│                        ▼          ▼                   │
│                  VOICE INPUT   SLEEP FADE             │
│                  (Screen 3)   (dims to black)         │
│                                                       │
└───────────────────────────────────────────────────────┘
```

---

## 3.3 Screen State Matrix

Every screen has defined states to prevent edge cases from producing bare/broken screens.

### Home Screen States

| State | Visual | Companion | Content |
|---|---|---|---|
| **Default** (returning user, has stories) | Bedroom background, time-aware lighting | Sitting on cushion, idle breathing | Greeting, CTA, recent stories, theme pills |
| **First Story** (returning user, no stories yet) | Same bedroom, but emptier bookshelf | Extra animated, beckoning gesture | "Your first adventure awaits!", CTA prominent |
| **Time-Aware: Early Evening** (6–7pm) | Golden sunset through window | Energetic, wide awake | "Good evening, [name]!" |
| **Time-Aware: Dusk** (7–8pm) | Purple-orange sky through window | Calm, cozy | "Story time soon?" |
| **Time-Aware: Night** (8pm+) | Deep starry sky, lamp glow | Slightly sleepy, warm | "Ready for a bedtime story?" |
| **Loading** | Bedroom bg loads first (cached) | Waking-up stretch animation | Staggered content fade-in |
| **Error** (API unreachable) | Normal bedroom | Confused head-scratch | "Hmm, I'm having trouble thinking. Let's try again!" + retry button |

### Voice Input States

| State | Companion Animation | UI Elements | Audio |
|---|---|---|---|
| **IDLE** | `listening_eager` (leaning forward, ears perked) | Prompt text + pulsing mic button + floating idea bubbles | Soft ambient hum |
| **LISTENING** | `listening_active` (ear tilted toward child) | Active waveform visualization (amber), glow expanding from mic | Silent (recording) |
| **PROCESSING** | `thinking` (tapping chin with paw) | Waveform freezes → sparkle burst, text: "Ooh, I love that idea!" | Thinking chime (3 notes) |
| **CONFIRMING** | `excited` (bouncing) | Companion repeats topic aloud + 2 buttons: "Yes!" / "Change it" | Excited musical motif |
| **LAUNCHING** | `casting_spell` (waving wand) | Golden energy spirals from companion outward | Magic crescendo |
| **TIMEOUT** (silence >5s) | `listening_eager` + slight head tilt | 3 illustrated suggestion cards slide up from bottom | Gentle chime |
| **ERROR** (speech not understood) | `confused` (ear droop, head tilt) | "I didn't quite catch that! Try again?" + mic re-activates | Soft "whoops" sound |

### Living Storybook Sub-States

| Sub-State | Text Panel | Illustration | Companion Mini | Audio | Controls |
|---|---|---|---|---|---|
| **NARRATING** | Words streaming, cursor active | Current scene visible | Emotion-matched reaction | TTS + ambient + SFX | Wand + Pause visible |
| **SCENE_TRANSITIONING** | Paused, last paragraph at 80% opacity | Particle wash between old/new | Anticipatory look | Ambient crossfade | Controls dimmed |
| **IMAGE_LOADING** | Paused | Story Crystal animation | Curious expression | Crystal chimes | Controls dimmed |
| **PAUSED** | Frozen mid-word | Static, slight vignette | Sleeping/resting | Silence (ambient at 5%) | Play button replaces Pause |
| **INTERRUPTION** | Paused | Dimmed to 70% | Expanded (180px), listening | Waveform active | Wand glowing, golden border |
| **RESEARCH** | Paused | Dimmed, book overlay | Curious (glasses on) | Book sounds + companion voice | Book overlay active |
| **CHOICE** | Paused | Dimmed slightly | Describing choices aloud | Companion voice | Choice cards overlay |
| **WIND_DOWN** | Slower streaming, softer colors | Warmer tint overlay | Sleepy, yawning | Volume decreasing | Same but dimmer |
| **CONCLUDING** | Final sentences, golden glow | Fading to starry sky | Looking up in wonder | Soft lullaby note | Controls fade out |

---

## 3.4 Transition Map

Every screen-to-screen transition is specified with animation type and duration:

| From → To | Animation | Duration | Easing | Details |
|---|---|---|---|---|
| Splash → Onboarding | Fade dissolve | 1500ms | `ease-gentle` | Stars fade in, then companion materializes |
| Splash → Home | Fade dissolve | 1500ms | `ease-gentle` | Same as above but skips onboarding |
| Onboarding steps (1a→1b→1c→1d) | Horizontal slide left | 400ms | `ease-story` | Content slides, companion persists |
| Onboarding → Home | Curtain open | 1500ms | `ease-dramatic` | Two curtain panels part from center |
| Home → Voice Input | Zoom + ripple from CTA | 600ms | `ease-spring` | Ripple emanates from tap point, zoom into voice screen |
| Home → Library | Slide left | 400ms | `ease-story` | Standard horizontal nav transition |
| Home → Parent Gate | Slide up (half-sheet) | 300ms | `ease-gentle` | Math problem appears as bottom sheet |
| Parent Gate → Dashboard | Fade | 300ms | `ease-gentle` | Subtle transition, parent-facing |
| Voice Input → Living Storybook | Golden Vortex | 2500ms | `ease-dramatic` | The signature transition (see Part 5 for full spec) |
| Living Storybook → Interruption | Golden glow overlay | 600ms | `ease-gentle` | No screen change — overlay on top |
| Interruption → Living Storybook | Glow fade | 400ms | `ease-gentle` | Overlay dismisses, narration resumes |
| Living Storybook → Research | Book materializes | 1000ms | `ease-bounce` | Enchanted Encyclopedia appears as overlay |
| Research → Living Storybook | Book dissolves to sparkles | 1000ms | `ease-gentle` | Sparkles drift back into illustration |
| Living Storybook → Choice | Cards slide in from sides | 500ms | `ease-bounce` | Left card from left, right card from right |
| Choice → Living Storybook | Story Shift animation | 1800ms | `ease-dramatic` | Selected card explodes → particle wash → new scene |
| Living Storybook → Completion | Star formation | 5000ms | `ease-gentle` | Illustration → starry sky → star forms → constellation |
| Completion → Voice Input | Star burst → ripple | 800ms | `ease-spring` | Star sends energy outward, transitions to new input |
| Completion → Sleep | Slow dim to black | 5000ms | `ease-gentle` | Everything gradually fades, companion waves sleepily |
| Library → Home | Slide right | 400ms | `ease-story` | Reverse of entry |
| Dashboard → Home | Slide down | 300ms | `ease-gentle` | Reverse of entry |

---

## 3.5 Viewport & Orientation

| Property | Value | Rationale |
|---|---|---|
| **Primary orientation** | Portrait (locked) | Children hold devices vertically in bed; matches book metaphor |
| **Design viewport** | 390 × 844px (iPhone 14/15) | Most common children's device; scale with responsive breakpoints |
| **Minimum supported** | 360 × 640px | Older Android devices |
| **Maximum supported** | 428 × 926px (iPhone Plus/Max) | Largest common phone; tablet as stretch goal |
| **Safe areas** | Respect `env(safe-area-inset-*)` | Notch/Dynamic Island must not overlap controls |
| **Status bar** | Transparent overlay, light text | Blends with dark background |
| **Bottom home indicator** | 34px safe zone | Magic Wand positioned above this zone |

### Responsive Breakpoints

| Breakpoint | Width | Adjustments |
|---|---|---|
| `xs` | 360–389px | Reduce companion size to 200px, body text to 18px |
| `sm` (default) | 390–413px | Default design specs apply |
| `md` | 414–428px | Slight increase in horizontal padding |
| `tablet` (stretch) | 768px+ | Two-column: illustration left, text right (landscape) |
