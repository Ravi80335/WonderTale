# WonderTale UX/UI Spec — Part 7
# Story Completion, Library, Companion Character & Gamification

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 7 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 7.1 Screen 7: Story Completion & Constellation

### Completion Transition (From Living Storybook, 5 seconds)

| Time | Visual | Audio |
|---|---|---|
| 0–1500ms | Final story line narrates with golden glow on each word. Illustration begins cross-dissolving to a serene starry night sky (deep indigo gradient). | Narration voice softens to near-whisper. Ambient fades. |
| 1500–3000ms | Sky fully visible. A bright point of light appears at center screen, growing from 1px to 16px with radiating light rays (8 rays, alternating length). Star pulses gently. | Single, clear bell chime. Ascending 3-note melody. |
| 3000–3500ms | Star "settles" — light rays retract slightly, star finds its resting brightness. Faint constellation lines may draw connecting to nearest existing story stars. | Soft "sparkle settle" sound |
| 3500–5000ms | Companion mini-face expands to 200px (center-bottom). Looks up at star with wonder. | Companion: "We made something beautiful tonight!" |
| 5000ms+ | Companion yawns gently: "That was a wonderful adventure." Star drifts upward toward its constellation position. | Soft, sleepy tone |

### Completion Screen Layout

```
┌──────────────────────────────────────┐
│                                      │
│  ✦   ·     ˚     ✦    ·  ˚         │  Animated starry sky
│     ╱  ╲                            │
│    ✦ ── ✦   ˚     ·                │  Previous story stars
│     ╲  ╱                  ✦         │  connected by faint lines
│      ✦                              │  (constellation)
│         ·          ˚                 │
│                                      │
│              ★                       │  NEW story star (glowing,
│           (pulsing)                  │  prominent, 20px)
│                                      │
│        ┌───────────────┐             │
│        │    SPARK      │             │  200px companion
│        │  (looking up  │             │  wonder expression
│        │   at star)    │             │
│        └───────────────┘             │
│                                      │
│  ╔══════════════════════════════╗    │  Story Summary Card
│  ║ 🖼️ "The Ocean Explorer"      ║    │  (glass-morphism bg)
│  ║                              ║    │
│  ║  🎨 Themes: Ocean, Discovery ║    │  thumbnail + title +
│  ║  📚 3 real facts learned     ║    │  themes + fact count
│  ║  ⏱️ 12 minutes               ║    │  + duration
│  ╚══════════════════════════════╝    │
│                                      │
│  ┌─────────────────────────────┐    │  Gold CTA, 75px
│  │   Tell Another Story ✦     │    │
│  └─────────────────────────────┘    │
│  ┌─────────────────────────────┐    │  Periwinkle secondary, 75px
│  │   Time to Sleep 🌙          │    │
│  └─────────────────────────────┘    │
│                                      │
└──────────────────────────────────────┘
```

### Story Summary Card Spec

| Property | Value |
|---|---|
| Size | Full-width minus 48px, auto-height (~140px) |
| Background | `rgba(26,31,58,0.8)` + `backdrop-filter: blur(12px)` |
| Border | 1px `rgba(255,248,240,0.1)` |
| Radius | `--wt-radius-lg` (24px) |
| Left section | Story illustration thumbnail (80×80px, rounded-md) |
| Title | `--wt-h3`, cream, max 2 lines |
| Metadata | Icon + label pairs: themes (color-coded pills), fact count, duration |
| Entry animation | Slides up from bottom (300ms ease-out-quad), 500ms after star settles |

### Action Buttons

| Button | Style | Action |
|---|---|---|
| "Tell Another Story ✦" | 75px height, `--wt-accent-gold` bg, `--wt-text-on-accent`, `--wt-radius-lg` | Star sends golden energy outward (ripple, 800ms) → transitions to Voice Input |
| "Time to Sleep 🌙" | 75px height, `--wt-accent-periwinkle` bg (muted), cream text, `--wt-radius-lg` | Companion does sleepy wave → screen slowly dims to pure black over 5 seconds → soft lullaby note fades → app backgrounds |

---

## 7.2 Screen 8: Story Library (Constellation View)

### The Night Sky

```
┌──────────────────────────────────────┐
│  ← Back             My Stories ✦     │  Header (transparent over sky)
│                                      │
│                    ✦                 │
│        ✦ ──── ✦         ·           │
│        │ ╲              ˚            │  Story stars, positioned
│        ✦  ✦     ˚                   │  pseudo-randomly but
│  "The Dragon           ✦            │  clustered by theme
│   Cluster"    ·    ✦ ──── ✦         │
│                    │ ╲               │  Constellation lines
│         ˚          ✦  ✦             │  connect same-theme stars
│                   "The Ocean         │
│    ·               Arc"    ·         │  Constellation names
│              ˚                ✦      │  appear near clusters
│   ✦                    ·             │
│        ·        ✦    ˚               │
│                                      │
│            ┌───────────────┐         │  Companion at bottom
│            │    SPARK      │         │  looking up at sky
│            │  (stargazing) │         │
│            └───────────────┘         │
│                                      │
└──────────────────────────────────────┘
```

### Star Specifications

| Property | Value |
|---|---|
| Star size | 12–20px based on story length (longer = larger/brighter) |
| Star color | Theme-coded: Blue (#8B9FD4) ocean, Green (#7FB685) nature, Amber (#F0B775) fantasy, Rose (#D4838F) adventure, Gold (#FFD166) space |
| Star glow | `box-shadow: 0 0 [size]px [color] at 40% opacity` |
| Star animation | Gentle twinkle: opacity 0.7→1→0.7, 2–4s random duration per star |
| Constellation lines | 1px `rgba(255,248,240,0.15)`, drawn with animated `stroke-dashoffset` over 1s on first view |
| Constellation names | `--wt-caption` (14px), `--wt-text-muted`, positioned near cluster center, fades in after lines draw |
| Star tap | Star expands to 32px + mini story card appears (see below) |
| Star positioning | Algorithm: cluster by theme (within 120px radius per theme), random within cluster, minimum 40px between stars |

### Star Detail Card (On Tap)

```
┌─────────────────────────────────┐
│ ┌────────┐  "The Ocean Explorer"│  280×180px card
│ │ thumb  │                      │  glass-morphism bg
│ │ illust │  🌊 Ocean, Discovery │
│ │        │  📚 3 facts · 12 min│
│ └────────┘                      │
│                                 │
│   ┌─────────┐  ┌─────────┐    │
│   │ Replay ▶│  │  Share   │    │  Two small action buttons
│   └─────────┘  └─────────┘    │
└─────────────────────────────────┘
```

| Property | Value |
|---|---|
| Size | 280×180px |
| Background | `rgba(26,31,58,0.9)` + `backdrop-filter: blur(16px)` |
| Entry | Scale from 0.5 → 1.0, opacity 0 → 1, 300ms `ease-bounce` from star position |
| Dismiss | Tap outside card → card shrinks back to star position and vanishes |
| Replay button | Navigates to Living Storybook with saved story in replay mode (re-narrates, shows saved illustrations) |

### Empty State (No Stories Yet)

| Element | Value |
|---|---|
| Sky | 3–5 very faint "ghost stars" (8px, 15% opacity) scattered |
| Labels | Near ghost stars: "Your first adventure...", "...awaits here" in `--wt-text-muted`, italics |
| Companion | At bottom, looking up at empty sky with hopeful expression |
| Companion voice | "What a beautiful sky! Soon it'll be full of our stories!" |
| CTA | "Create your first story ✦" golden button at bottom |

### Navigation

| Gesture | Action |
|---|---|
| Pan (drag) | Move viewport across night sky |
| Pinch to zoom | Zoom in to see individual stars / zoom out to see full constellation |
| Double-tap | Reset view to fit all stars |
| Tap star | Expand star → show detail card |
| Tap outside card | Dismiss detail card, star shrinks back |
| Back button | Slide-right transition back to Home |

---

## 7.3 Screen 9: Parent Dashboard

### Gate Mechanism

| Property | Value |
|---|---|
| Trigger | Tap lock icon in bottom nav |
| Gate type | Math problem: "What is [14 + 23]?" — random 2-digit addition |
| Why math | Proven COPPA-friendly pattern: blocks children while frictionless for parents. No PIN to forget. |
| Input | Numeric keypad (parent-facing, standard style) |
| Failure | "Try again!" — generates new problem. No lockout. |
| Success | Slide-up transition to dashboard |

### Dashboard Layout

```
┌──────────────────────────────────────┐
│  ← Back           Parent Dashboard   │
├──────────────────────────────────────┤
│                                      │
│  CHILD PROFILE                       │
│  ┌──────────────────────────────┐    │
│  │ 👤 Maya, Age 8               │    │  Editable: name, age,
│  │ ❤️ Dinosaurs, Space, Ocean    │    │  interests
│  │ 📝 Edit Profile →            │    │
│  └──────────────────────────────┘    │
│                                      │
│  ACCESSIBILITY                       │
│  ┌──────────────────────────────┐    │
│  │ Dyslexia Mode           [●] │    │  All toggles from
│  │ ADHD Pacing             [○] │    │  onboarding Screen 1c
│  │ Predictable Structure   [○] │    │  with live preview
│  │ Reading Level     [████░░]  │    │
│  │ Always Read Aloud       [●] │    │
│  │ Session Timer     [15 min▼] │    │
│  └──────────────────────────────┘    │
│                                      │
│  STORY INSIGHTS                      │
│  ┌──────────────────────────────┐    │
│  │ 📖 12 stories created        │    │  Warm, card-based
│  │ 🔬 34 real facts discovered  │    │  presentation —
│  │ 🎨 Favorite: Ocean (5 stories)│   │  NOT clinical charts
│  │ ⏱️ Avg session: 14 minutes   │    │
│  └──────────────────────────────┘    │
│                                      │
│  CONTENT CONTROLS                    │
│  ┌──────────────────────────────┐    │
│  │ Blocked themes:     [none ▼] │    │  Theme blocklist
│  │ Max story intensity: [●●●○○] │    │  5-step slider
│  │ Language:          [English▼] │    │
│  └──────────────────────────────┘    │
│                                      │
│  SESSION HISTORY                     │
│  ┌──────────────────────────────┐    │
│  │ Feb 24 · "Ocean Explorer" 12m│    │  Scrollable list
│  │ Feb 23 · "Space Whale"   15m│    │  Tap → full story text
│  │ Feb 22 · "Dino Painter"  10m│    │
│  │ See all →                    │    │
│  └──────────────────────────────┘    │
│                                      │
│  About · Privacy · Contact           │  Footer links
└──────────────────────────────────────┘
```

### Dashboard Design Notes

| Principle | Implementation |
|---|---|
| Not the child's UI | Background: `--wt-bg-secondary` (slightly lighter), standard toggle switches, no companion character, no animations beyond basic transitions |
| Warm but professional | Card-based layout, rounded corners, readable text. Feels like a thoughtful parenting app. |
| Live preview | Accessibility toggles show real-time preview of text changes in a sample panel |
| No judgment | Insights are presented positively: "34 real facts discovered!" not "Your child used the app for 2 hours" |
| Session history | Each entry is tappable → shows full story text, illustrations used, facts discovered. Allows parent to see exactly what their child experienced. |

---

## 7.4 AI Companion Character: "Spark" — Complete Spec

### Character Design Attributes

| Attribute | Specification | Rationale |
|---|---|---|
| Species | Fox-owl hybrid: round body, large expressive eyes, ear-like tufts that move independently, fluffy tail | Novel (not a real animal = no expectations), warm/wise = perfect storyteller archetype |
| Body color | Warm amber-orange (#F0B775) with cream belly (#FFF8F0) | Matches app palette. Warm, approachable, gender-neutral |
| Eye color | Deep indigo (#2D3561) with sparkle highlight | Eyes are the primary expression tool |
| Proportions | Head = 45% of body height (chibi/kawaii ratio) | Large head triggers cuteness response (neoteny principle), appeals to ages 4–10 |
| Constellation mark | Small constellation pattern on forehead, glows blue-gold during research | Connects to Story Constellation gamification; visual feedback during research |
| Satchel | Small brown leather bag on side | Holds the Enchanted Encyclopedia; gives character narrative utility |
| Size range | 64px (mini) to 240px (full) depending on context | Scales appropriately from corner presence to center-stage |
| Line weight | 2–3px outlines, no hard edges, all corners rounded | Soft, non-threatening, storybook illustration quality |
| Art style | "Ghibli meets Duolingo" — hand-drawn feel, simple shapes, warm palette | Sophisticated enough for parents to respect, cute enough for kids to love |

### Rive State Machine: All 12 Emotion States

**File:** `spark-companion.riv`
**State Machine Name:** "SparkController"
**Artboard:** 512×512px working size, exported at 2× for retina
**Target file size:** <150KB
**Runtime:** `@rive-app/react-canvas`

| ID | State Name | Eyes | Ears | Mouth | Body | Tail | Trigger Context |
|---|---|---|---|---|---|---|---|
| 0 | `idle_home` | Neutral-happy, slow blink (3–5s interval) | Relaxed, slight twitch (8–12s) | Gentle smile | Sitting, subtle breathing | Slow swish (4s cycle) | Home screen default |
| 1 | `listening_eager` | Wide, bright, sparkle dots | Forward, fully perked | Open smile | Leaning forward 10° | Quick wag | Voice input IDLE |
| 2 | `listening_active` | Focused, one slightly squinted | One tilted toward sound source | Slight "o" | Head tilt 15° | Still | Child is speaking |
| 3 | `thinking` | Looking up-left, slight squint | One up, one sideways | Pursed | Tapping chin with paw | Slow thoughtful curl | Processing input |
| 4 | `excited` | Sparkle stars in eyes, wide | Straight up, vibrating | Wide grin, teeth showing | Bouncing up/down (3 bounces) | Rapid wag | Story confirmed, choice made |
| 5 | `story_idle` | Gentle, content, slow blink | Relaxed | Warm smile | Subtle breathing, still | Gentle sway | Normal narration (mini-face) |
| 6 | `story_scared` | Wide, dilated pupils | Flat against head | Open "eek" | Covering mouth with paws, slight tremble | Puffed up, still | Scary story moment |
| 7 | `story_happy` | Bright, crescent shapes | Up and perky | Big smile | Slight bounce, arms out | Happy wag | Happy story moment |
| 8 | `story_curious` | One raised eyebrow, glasses appear | One tilted forward | "Hmm" expression | Leaning forward, hand on chin | Thoughtful curl | Research/fact moment |
| 9 | `story_laughing` | Squeezed shut, tears of joy | Bouncing | Wide open laugh | Shaking with laughter, belly holding | Wagging wildly | Funny story moment |
| 10 | `story_sleepy` | Half-closed, heavy lids | Drooping gently | Small yawn → content smile | Slow nodding, listing to one side | Tucked around body | Wind-down phase |
| 11 | `casting_spell` | Focused, determined, slight glow | Back, streamlined | Determined line | Arm raised with sparkle trail from paw | Extended, balanced | Story launch / magic |

**State transitions:** 200ms blend between any two states via Rive's built-in state machine interpolation.
**Idle states (0, 5, 10):** Loop continuously.
**Reaction states (1–4, 6–9, 11):** Play once (1–3s) then auto-return to the contextual idle.

### Companion Voice Design

| Property | Value |
|---|---|
| Voice provider | ElevenLabs Text-to-Speech, Flash v2.5 model |
| Latency | ~75ms first byte (streaming WebSocket) |
| Voice character | Warm, slightly high-pitched, gender-neutral. Think: favorite older sibling reading aloud. Not cartoonish. Not robotic. Slightly imperfect, natural. |
| Narration mode | Expressive storytelling: pace varies (faster=action, slower=wonder), pitch varies (higher=excitement, lower=suspense), whispers during quiet moments |
| Character voices | When story has dialogue, narrator's voice subtly shifts — growly for dragons, squeaky for mice, deep for giants, whispery for fairies — controlled via ElevenLabs style/stability params |
| Speaking rate | Default: 1.0×. Wind-down: 0.85×. Action: 1.1× |
| Stability | Default: 0.5. Calm scenes: 0.7 (more consistent = more soothing) |
| Similarity boost | 0.75 (maintains voice identity across sessions) |
| Streaming sync | Word-level timestamps from ElevenLabs WebSocket drive text highlight sync |
| Fallback | Pre-recorded audio for 15–20 key companion lines (greetings, reactions, research prompts). Browser Web Speech API as emergency TTS fallback. |

### Companion Personality Guidelines (for AI System Prompt)

| Trait | Description | Example |
|---|---|---|
| Warm | Always kind, never sarcastic or dismissive | "That's such a great idea!" (never "That's... interesting.") |
| Curious | Genuinely excited about facts and discovery | "Wow, I didn't know that! Did you?" |
| Patient | Never rushes, never shows frustration | Waits indefinitely for choices. "Take your time!" |
| Playful | Makes gentle jokes, uses fun sound effects | "The dragon said ROAR! ...well, more like 'roar?' It was a shy dragon." |
| Encouraging | Celebrates every creative choice the child makes | "A dragon who loves painting?! That's the best idea I've heard all day!" |
| Sleepy (bedtime) | Naturally winds down as story concludes | "That was such an adventure... *yawn* ...I think even the stars are getting sleepy." |
| NEVER negative | No sadness at absence, no disappointment, no guilt | After 30 days away: "I'm so happy to see you! I've been dreaming up stories!" |

---

## 7.5 Gamification Architecture

### Core Philosophy

WonderTale gamification is built on **intrinsic motivation and creative expansion** — never loss aversion, guilt, or competitive pressure. The test: "Would this mechanic make a child anxious about NOT using the app?" If yes → rejected.

### Gamification Framework

| ✅ Mechanic (USED) | Implementation | Why It Works |
|---|---|---|
| **Collection** | Story Constellation — each story = a star in personal night sky | Building a collection is satisfying without pressure. Stars never disappear. |
| **Unlockables** | New themes, companion accessories, story genres at milestones | Expanding creative possibilities feels like a gift, not a goal |
| **Creative expression** | Naming companion, choosing story directions, being the hero | Agency and ownership are the deepest engagement drivers |
| **Progress visibility** | Constellation grows, Story Garden blooms | Visual progress without numerical scoring |
| **Surprise discovery** | "Spark found something new!" after milestone | Unexpected rewards trigger dopamine without dependency patterns |
| **Personalization** | Companion remembers preferences, names, past choices | Feeling "known" creates emotional bond |

| ❌ Mechanic (BANNED) | Why Rejected |
|---|---|
| **Daily streaks** | Creates anxiety and guilt — especially harmful in a bedtime context where missing a night should feel fine |
| **Leaderboards** | Competition has zero place in a bedtime/creative experience. Children should never compare stories. |
| **Loss mechanics** | Garden that wilts, companion that gets sad = emotional manipulation of minors |
| **Guilt notifications** | "We miss you!", "Spark is lonely!" = dark pattern targeting children |
| **Score/point systems** | Extrinsic rewards (scores) undermine intrinsic creative motivation (research: Deci & Ryan) |
| **Countdown timers** | Artificial urgency conflicts with calm, bedtime-appropriate pacing |
| **Premium gates** | "Unlock this theme for $1.99!" in the child's experience = never |

### Unlock Progression Table

| Milestone | Unlock | Visual Reward | Companion Reaction |
|---|---|---|---|
| First story completed | Story Constellation view + first star | Star formation celebration (10s) | "Look! Our first star! It's beautiful!" |
| 3 stories | New theme: "Underwater Kingdom" | Theme card with ocean illustration slides in | "I found something special! Want to explore the ocean?" |
| 5 stories | Companion accessory: "Explorer Hat" | Hat materializes on Spark's head with sparkle burst | "Look what I found! How do I look?" *poses* |
| 3 same-theme stories | Constellation named | Lines connect stars, name writes in golden ink | "Our [theme] stories made a constellation! I'll call it [name]!" |
| First research fact | "Fact Collector" badge | Small golden badge icon near constellation | "We discovered our first real fact together!" |
| 10 facts | Wisdom Telescope visualization unlocked | Companion discovers telescope in satchel with surprise | "What's this in my bag?! A magic telescope!" |
| 10 stories | New companion option: "Luna" (owl) | Luna flies in during completion, introduces self | "Meet my friend Luna! She knows all about nighttime." |
| 15 stories | Story Garden fully grown + decorative fountain | Fountain appears with satisfying water animation | "Our garden is so beautiful! Look at this fountain!" |
| Custom name given | Companion uses name throughout all interactions | Name sparkles above head permanently | Immediate joy reaction |

### The Story Garden

Secondary visual progression — a small illustrated garden that grows but **NEVER degrades.**

| Activity | Garden Effect |
|---|---|
| Complete a story | New plant/flower appears (randomized from 15 illustrated plants) |
| Complete 5 stories | Decorative element: lantern, fountain, bird bath, wind chime |
| Complete 10 stories | Garden gains a small pond with gentle ripple animation |
| Complete 15 stories | Butterfly/firefly ambient particles in garden |
| Return after 1+ days | Companion: "Your garden has been enjoying the sunshine! Look how lovely it is!" |
| Return after 7+ days | Companion: "I'm so happy to see you! I've been daydreaming about our next story!" |
| Return after 30+ days | Companion: "What an adventure just seeing you again! Ready to make more stories?" |

**Critical rule:** Plants NEVER wilt. Flowers NEVER die. Garden NEVER degrades. No visual indicators of absence. Only positive growth.

### Garden Technical Spec

| Property | Value |
|---|---|
| View | Accessible from Home screen (swipe up on companion, or small garden icon) |
| Size | Full-screen view, illustrated garden scene |
| Plant types | 15 pre-illustrated plants: sunflower, rose, fern, mushroom, cactus, tulip, lavender, daisy, ivy, cherry blossom, bamboo, succulent, lily pad, moss, wildflower |
| Plant placement | Semi-random within garden grid zones, no overlap |
| Plant animation | Gentle sway in breeze (CSS `transform: rotate(±2deg)`, 3–5s cycle) |
| Decorative items | Lantern (flickering glow), fountain (water particle loop), bird bath (occasional bird visit), wind chime (tinkle on interaction) |
| Interaction | Tap any plant → companion comments on it: "This sunflower grew from our ocean story!" |
