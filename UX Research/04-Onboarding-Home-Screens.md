# WonderTale UX/UI Spec — Part 4
# Screen Specs: Onboarding Flow & Home Screen

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 4 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 4.1 Screen 1a: Welcome / Companion Introduction

**Purpose:** First moment of emotional connection. The child meets Spark.

### Layout (Portrait, 390×844px)

```
┌─────────────────────────────────┐
│          (status bar)           │  48px
├─────────────────────────────────┤
│                                 │
│                                 │
│     ✦  ·  ˚  ✦  ·              │  Animated star field
│          ˚    ✦    ·            │  (background)
│                                 │
│        ┌───────────────┐        │
│        │               │        │
│        │    SPARK      │        │  240×240px Rive character
│        │   (waves)     │        │  center-screen, ~40% from top
│        │               │        │
│        └───────────────┘        │
│                                 │
│    "Hi there! I'm Spark!"       │  --wt-h2, cream, centered
│    "I love telling stories."    │  --wt-body, secondary color
│                                 │
│                                 │
│  ┌─────────────────────────────┐│
│  │       Let's Go! ✦           ││  75px height, gold bg, full-width
│  └─────────────────────────────┘│  minus 48px horizontal padding
│                                 │
│     I'm a parent →              │  --wt-body-small, muted, underline
│                                 │
└─────────────────────────────────┘
```

### Component Specifications

| Element | Property | Value |
|---|---|---|
| **Background** | Color | `#0D0D1A` (near-black) |
| **Star field** | Type | CSS `@keyframes` twinkle on 40–60 positioned dots |
| | Dot size | 1–3px, `--wt-text-primary` at 30–70% opacity |
| | Animation | Random opacity fade 0.3→0.8→0.3, 2–5s duration each |
| **Companion entry** | Animation | Swirl of golden sparkles (Lottie) → Spark fades in center |
| | Duration | 1500ms total (sparkles 0–800ms, character fade 800–1500ms) |
| | Rive state | `intro_wave` — Spark materializes, looks around, then waves |
| **Title text** | Font | `--wt-h2` (28px, Bold, Nunito) |
| | Color | `--wt-text-primary` (#FFF8F0) |
| | Animation | Fade in 400ms, 200ms after companion settles |
| **Subtitle text** | Font | `--wt-body` (20px, Regular) |
| | Color | `--wt-text-secondary` (#C8C0B8) |
| **CTA button** | Height | 75px |
| | Background | `--wt-accent-gold` (#FFD166) |
| | Text | "Let's Go! ✦" — `--wt-h3` (22px, SemiBold), color `--wt-text-on-accent` |
| | Border radius | `--wt-radius-lg` (24px) |
| | Glow | `box-shadow: 0 0 24px rgba(255,209,102,0.3)` |
| | Press effect | Scale to 0.96 (100ms), ripple from tap point |
| **Parent link** | Font | `--wt-body-small` (16px) |
| | Color | `--wt-text-muted` (#8B8898) |
| | Action | Routes to Accessibility Setup (Screen 1c) |

### Audio

| Event | Sound | Duration |
|---|---|---|
| Screen loads | Soft chime (ascending 3-note) | 1.5s |
| Companion appears | Magical "sparkle settle" whoosh | 0.8s |
| Companion speaks | TTS or pre-recorded: "Hi there! I'm Spark! I love telling stories. Want to make one together?" | ~4s |
| CTA tap | Happy "ding" + golden ripple swoosh | 0.5s |

### Exit Transition
On CTA tap: Companion does excited jump (Rive `excited` state) → golden ripple expands from button center → cross-fade to Screen 1b over 600ms.

---

## 4.2 Screen 1b: Child Profile Setup

**Purpose:** Collect name, age, and interests in a playful, non-form-like way.

### Step 1 of 3: "What's your name?"

```
┌─────────────────────────────────┐
│  ┌────┐                  · · ·  │  Companion (30% scale, top-left)
│  │Spark│                 ①②③   │  Progress dots (top-right)
│  └────┘                         │
│                                 │
│    "What's your name?"          │  --wt-h2, cream, centered
│                                 │
│  ┌─────────────────────────────┐│
│  │                             ││  Text input: 48px font, rounded-lg
│  │      Maya                   ││  Full-width, centered text
│  │                             ││  On-screen keyboard appears
│  └─────────────────────────────┘│
│                                 │
│        🎤 Say your name         │  Voice input alternative (amber mic)
│                                 │
│  ┌─────────────────────────────┐│
│  │         Next →              ││  75px gold CTA
│  └─────────────────────────────┘│
│                                 │
│   ┌──── keyboard ────────────┐  │
│   │                          │  │
│   └──────────────────────────┘  │
└─────────────────────────────────┘
```

| Element | Detail |
|---|---|
| Input field | 48px font (--wt-display weight 400), cream text on dark surface, 2px amber bottom border |
| Voice alternative | 48px mic circle below input, tapping activates voice capture for name |
| Companion reaction | When name is entered/spoken, Spark says: "Maya! What a wonderful name!" with `excited` state |
| Validation | Any non-empty string accepted. No restrictions. If voice input fails, falls back to keyboard. |

### Step 2 of 3: "How old are you?"

```
┌─────────────────────────────────┐
│  ┌────┐                  · ● ·  │
│  │Spark│                        │
│  └────┘                         │
│                                 │
│    "How old are you, Maya?"     │  Uses child's name!
│                                 │
│       ④  ⑤  ⑥                  │  Top row: ages 4, 5, 6
│                                 │
│         ⑦  ⑧                    │  Middle row: ages 7, 8
│                                 │
│       ⑨  ⑩  10+                 │  Bottom row: ages 9, 10, 10+
│                                 │
│                                 │
└─────────────────────────────────┘
```

| Element | Detail |
|---|---|
| Age buttons | 80px diameter circles, arranged in gentle arc pattern |
| Idle state | `--wt-bg-surface` fill, `--wt-text-primary` number, 2px border `rgba(255,248,240,0.1)` |
| Selected state | `--wt-accent-gold` fill, `--wt-text-on-accent` number, glow shadow, bounce animation (300ms) |
| Companion reaction | Different reaction per age: young ages → "You're going to love stories!", older → "Perfect age for adventures!" |
| Auto-advance | Selection auto-advances to Step 3 after 800ms (time for companion reaction) |

### Step 3 of 3: "What do you love?"

```
┌─────────────────────────────────┐
│  ┌────┐                  · · ●  │
│  │Spark│                        │
│  └────┘                         │
│    "What do you love, Maya?"    │
│                                 │
│  ┌──────┐  ┌──────┐  ┌──────┐  │
│  │ 🦕   │  │ 🚀   │  │ 🌊   │  │  Row 1: Dinosaurs, Space, Ocean
│  │Dinos │  │Space │  │Ocean │  │
│  └──────┘  └──────┘  └──────┘  │
│  ┌──────┐  ┌──────┐  ┌──────┐  │
│  │ 🐾   │  │ 🧚   │  │ 🦸   │  │  Row 2: Animals, Fairy Tales, Heroes
│  │Animal│  │Fairy │  │Heroes│  │
│  └──────┘  └──────┘  └──────┘  │
│  ┌──────┐  ┌──────┐            │
│  │ 🔬   │  │ 🎵   │            │  Row 3: Science, Music
│  │Science│  │Music │            │
│  └──────┘  └──────┘            │
│                                 │
│  ┌─────────────────────────────┐│
│  │       Let's start! ✦       ││  Gold CTA (appears after 1+ selection)
│  └─────────────────────────────┘│
└─────────────────────────────────┘
```

| Element | Detail |
|---|---|
| Interest cards | 108×120px each, 12px gap, rounded-md (16px) |
| Card content | Emoji/illustration (60×60px centered top), 1-word label below (--wt-body-small, centered) |
| Idle state | `--wt-bg-secondary` fill, subtle border |
| Selected state | `--wt-accent-gold` border (3px) + glow + slight scale to 1.05 (200ms bounce) |
| Multi-select | Allowed — up to 4 interests. Minimum 1 to proceed. |
| Companion reactions | Per category — claps for dinosaurs, peers through imaginary telescope for space, splashes for ocean, etc. Each reaction is a 1s Rive state triggered on selection. |
| CTA appearance | "Let's start!" button slides up from bottom (300ms) after first selection |

---

## 4.3 Screen 1c: Accessibility Setup (Parent-Facing)

**Purpose:** Parent configures accessibility needs. Only shown if "I'm a parent" was tapped, or accessible later from Parent Dashboard.

**Design note:** This screen uses slightly different styling — lighter background (`--wt-bg-secondary`), standard toggle switches, and a professional (not playful) tone. This is the ONE screen where parent-oriented UI is acceptable.

### Layout

```
┌─────────────────────────────────┐
│  ← Back          Accessibility  │  Header with back arrow
├─────────────────────────────────┤
│                                 │
│  Dyslexia-Friendly Text    [●] │  Toggle + live preview
│  ┌─────────────────────────────┐│
│  │ Preview: "The brave hero    ││  Shows text with current settings
│  │ climbed the mountain..."    ││  Updates live as toggles change
│  └─────────────────────────────┘│
│                                 │
│  Shorter Story Segments    [●] │  ADHD pacing toggle
│  Segments: 2-3 sentences       │  Subtext explains effect
│                                 │
│  Predictable Structure     [○] │  Autism scaffolding toggle
│  Always: Beginning→Middle→End  │
│                                 │
│  Reading Level                  │
│  ├──●──────────────────────┤   │  Slider: Emerging → Confident
│  Emerging    Developing  Confident
│                                 │
│  Always Read Aloud         [●] │  TTS toggle (on by default < age 7)
│                                 │
│  Session Timer                  │
│  ┌──────────────────────┐      │
│  │ 15 minutes        ▼  │      │  Dropdown selector
│  └──────────────────────┘      │
│  Options: 10 / 15 / 20 / 30 / No limit
│                                 │
│  ┌─────────────────────────────┐│
│  │         Save ✓              ││  Standard button (not gold — parent UI)
│  └─────────────────────────────┘│
└─────────────────────────────────┘
```

| Toggle | Default | Effect on Story |
|---|---|---|
| Dyslexia mode | OFF | Switches font, increases spacing, enables syllable highlighting |
| ADHD pacing | OFF | Reduces segments to 2–3 sentences, enhances progress bar |
| Autism structure | OFF | Forces Beginning/Middle/End, adds transition warnings |
| Reading level | Age-appropriate default | Controls vocabulary complexity in Story Architect prompt |
| Read aloud | ON for ages 4–6, OFF for 7+ | Controls whether TTS auto-plays |
| Session timer | 15 min | Sets wind-down trigger points |

### Live Preview

The preview panel at the top updates in real-time as toggles change:
- Dyslexia ON → font changes to OpenDyslexic, spacing increases visibly
- ADHD ON → text shows shorter paragraph with prominent progress bar
- Both ON → combined effects shown simultaneously

---

## 4.4 Screen 1d: Companion Naming

**Purpose:** Personalization delight. Optional but powerful emotional bonding moment.

### Layout

```
┌─────────────────────────────────┐
│                                 │
│        ✦  ˚  ·  ✦              │  Star field bg
│                                 │
│        ┌───────────────┐        │
│        │               │        │
│        │    SPARK      │        │  200×200px, `idle_home` state
│        │  (looking up  │        │
│        │   expectantly)│        │
│        └───────────────┘        │
│                                 │
│  "I'm your storytelling friend!"│  --wt-h3, cream
│  "You can call me Spark, or"    │  --wt-body, secondary
│  "give me any name you like!"   │
│                                 │
│  ┌────────┐ ┌────────┐         │  4 name suggestion cards
│  │ Spark  │ │ Luna   │         │  (2×2 grid)
│  └────────┘ └────────┘         │
│  ┌────────┐ ┌────────┐         │
│  │ Cosmo  │ │ Fable  │         │
│  └────────┘ └────────┘         │
│                                 │
│  ┌─────────────────────────────┐│
│  │   Or type a name...         ││  Optional text input
│  └─────────────────────────────┘│
│                                 │
│  ┌─────────────────────────────┐│
│  │   Start My First Story! ✦  ││  Gold CTA, 75px
│  └─────────────────────────────┘│
└─────────────────────────────────┘
```

| Element | Detail |
|---|---|
| Name cards | 150×56px each, rounded-md, `--wt-bg-surface` fill, `--wt-text-primary` |
| Selected card | Gold border + glow + bounce (300ms). Other cards dim to 50% opacity. |
| Companion reaction | On naming: does happy dance (`excited` + custom `name_joy` state). Name appears above head with sparkle effect (Lottie burst). |
| Companion voice | "I love that name! [Name] it is! Now let's make a story!" |
| Skip option | CTA always visible — if tapped without naming, defaults to "Spark" |

### Exit Transition: Curtain Open (to Home Screen)

This is the first "theatrical" moment — the overture to the main experience:

| Time | Event | Technology |
|---|---|---|
| 0ms | Two dark-purple curtain panels cover screen, seam at center | Two `div` elements, absolute positioned |
| 0–200ms | Curtains ripple slightly (anticipation) | CSS `transform: skewX(±2deg)` oscillation |
| 200–1000ms | Left curtain slides to `translateX(-105%)`, right to `translateX(105%)` | Framer Motion `animate` with `ease-dramatic` |
| 400ms | Golden light rays beam from widening gap | CSS `conic-gradient` expanding from center |
| 1000–1500ms | Curtains fully offscreen, light rays fade, Home revealed | Framer Motion opacity |
| 1500ms | Curtain divs removed from DOM | `AnimatePresence` exit complete |

---

## 4.5 Screen 2: Home / Story Launcher

**Purpose:** Central hub. The "living room" of the app. Start a new story, resume a recent one, or navigate to library/settings.

### Full Layout Specification

```
┌──────────────────────────────────────┐
│            (status bar)              │  48px, transparent
├──────────────────────────────────────┤
│                                      │
│   Good evening, Maya! ✦             │  92px zone
│   ─────────────────────              │  Greeting + night sky gradient
│                                      │
│  ┌──────────────────────────────┐    │
│  │ ╭─────────────────────────╮  │    │
│  │ │     ILLUSTRATED         │  │    │  300px Companion Zone
│  │ │     BEDROOM SCENE       │  │    │  Warm bedroom illustration
│  │ │                         │  │    │  with time-aware lighting
│  │ │    ┌──────────┐         │  │    │
│  │ │    │  SPARK   │  ✦ ˚   │  │    │  240×240px Rive companion
│  │ │    │ (sitting │  ·  ✦  │  │    │  on illustrated cushion
│  │ │    │  on      │        │  │    │
│  │ │    │ cushion) │        │  │    │
│  │ │    └──────────┘        │  │    │  8–12 ambient sparkle particles
│  │ ╰────────────────────────╯  │    │
│  └──────────────────────────────┘    │
│                                      │
│  ╔══════════════════════════════╗    │  140px Story Prompt Zone
│  ║                              ║    │
│  ║  What story shall we tell    ║    │  Glass-morphism card
│  ║       tonight? ✦             ║    │  rgba(45,53,97,0.8) + blur(12px)
│  ║                              ║    │
│  ║         ┌────┐               ║    │
│  ║         │ 🎤 │               ║    │  80px gold mic button, centered
│  ║         └────┘               ║    │  Breathing pulse animation
│  ╚══════════════════════════════╝    │
│                                      │
│  Recent Stories                      │  160px horizontal scroll zone
│  ┌────────┐ ┌────────┐ ┌────────┐   │
│  │ thumb  │ │ thumb  │ │ thumb  │   │  160×200px story cards
│  │        │ │        │ │        │   │  with illustration + title
│  │ Title  │ │ Title  │ │ Title  │   │
│  └────────┘ └────────┘ └────────┘   │
│                                      │
│  Try tonight:                        │  120px Quick Themes zone
│  ┌──────────┐ ┌──────────┐          │
│  │🦕 Dino   │ │🌊 Under- │          │  Illustrated pill buttons
│  │adventure │ │water     │          │  horizontal scroll
│  └──────────┘ └──────────┘          │
│                                      │
│  ──────────────────────────────      │
│  🏠        ⭐        🔒             │  40px bottom nav
│  Home    Library    Parent           │  3 icons, center-aligned
└──────────────────────────────────────┘
```

### Companion Character (Home State) — Detailed Spec

| Property | Value |
|---|---|
| **Rive file** | `spark-companion.riv` |
| **State machine** | "SparkController" |
| **Active state** | `idle_home` — breathing loop with occasional blink (every 3–5s) + ear twitch (every 8–12s) |
| **Canvas size** | 240×240px, centered over bedroom illustration |
| **Position** | Absolutely positioned, bottom of bedroom illustration, centered |
| **Ambient particles** | 8–12 golden sparkles (Canvas 2D) floating around companion |
| **Particle specs** | Size: 2–4px, opacity: 0.3–0.7, lifespan: 3–6s, drift: random walk ±30px |
| **Tap interaction** | Tap companion → random animation from pool: stretch, yawn, wave, look-around, spin |
| **Tap voice** | Random from: "Ready for a story?", "I've been dreaming up ideas!", "*happy humming*", "Hey [name]!" |
| **Time-awareness** | Background illustration shifts: golden sunset (6–7pm), dusky purple (7–8pm), starry night (8pm+). Implemented via CSS overlay tint that transitions over 1 minute when time threshold crosses. |

### Story Prompt Card — Detailed Spec

| Property | Value |
|---|---|
| **Container** | Full-width minus 32px padding, 120px height, `--wt-radius-lg` (24px) |
| **Background** | `rgba(45,53,97,0.8)` + `backdrop-filter: blur(12px)` |
| **Border** | 1px `rgba(255,248,240,0.08)` |
| **Prompt text** | "What story shall we tell tonight?" — `--wt-h3` (22px, SemiBold), cream, centered |
| **Text animation** | Subtle breathing: opacity 0.85→1→0.85, 4s cycle |
| **Mic button** | 80px circle, `--wt-accent-gold` bg, white mic icon (32px) |
| **Mic animation** | Scale 1.0→1.08→1.0 (2s ease-in-out infinite) + gold glow shadow pulses in sync |
| **Tap action** | Gold ripple (300ms) from tap center → zoom transition to Voice Input screen (600ms) |

### Recent Story Cards

| Property | Value |
|---|---|
| **Container** | Horizontal scroll, 16px gap between cards, 24px left padding |
| **Card size** | 160×200px |
| **Card content** | Illustration thumbnail (160×120px, top, rounded-t-md) + title (2 lines max, 14px, below) + progress dot |
| **Card style** | `--wt-radius-md` (16px), `--wt-bg-secondary`, 1px border `rgba(255,248,240,0.08)`, `shadow-md` |
| **Tap** | Scale to 0.96 (100ms) → navigate to Living Storybook in resume mode |
| **Scroll indicator** | 3 small dots (6px) below cards, amber for current position |
| **Empty state** | Single card with companion peeking over bookshelf + "Your stories will appear here" |

### Quick Theme Pills

| Property | Value |
|---|---|
| **Container** | Horizontal scroll, 12px gap, 24px left padding |
| **Pill size** | 140×48px (auto-width based on text) |
| **Pill content** | Emoji (24px) + label (14px, Medium), e.g., "🦕 Dino adventure" |
| **Pill style** | `--wt-radius-full`, `--wt-bg-surface`, 1px border `rgba(255,248,240,0.1)` |
| **Tap** | Pre-fills topic + navigates to Voice Input with confirming state |
| **Theme rotation** | Themes change daily/randomly from pool based on child's interests |

### Bottom Navigation

| Property | Value |
|---|---|
| **Height** | 40px + safe area inset |
| **Background** | `rgba(18,18,18,0.95)` + `backdrop-filter: blur(8px)` |
| **Icons** | 3 icons, equally spaced: Home (house), Library (constellation/stars), Parent (lock) |
| **Icon size** | 24px, `--wt-text-muted` inactive, `--wt-accent-gold` active |
| **Labels** | 10px below icon, `--wt-caption` size, same color rules |
| **Active indicator** | Small 4px amber dot below active icon |
| **Parent icon** | Lock symbol — tap triggers math-problem gate slide-up |
| **Hidden during story** | Bottom nav is NOT visible during story session (distraction-free) |
