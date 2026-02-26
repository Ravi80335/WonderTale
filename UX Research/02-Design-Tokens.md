# WonderTale UX/UI Spec — Part 2
# Design Token System

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 2 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 2.1 Color Tokens

All colors are implemented as CSS custom properties (`--wt-*`) and extended into Tailwind theme config. **Dark mode is the ONLY mode** — this is a bedtime app.

### Background Colors

| Token | Hex | RGB | Usage | Notes |
|---|---|---|---|---|
| `--wt-bg-primary` | `#121212` | `18, 18, 18` | Main app background | Material Dark baseline |
| `--wt-bg-secondary` | `#1A1F3A` | `26, 31, 58` | Card backgrounds, panels | Deep indigo warmth |
| `--wt-bg-surface` | `#2D3561` | `45, 53, 97` | Elevated surfaces, companion bg | Lighter indigo layer |
| `--wt-bg-story` | `#0D0D1A` | `13, 13, 26` | Story canvas behind illustrations | Near-black, very deep |
| `--wt-bg-overlay` | `rgba(13,13,26,0.85)` | — | Text panel over illustrations | Semi-transparent story overlay |
| `--wt-bg-glass` | `rgba(26,31,58,0.8)` | — | Glass-morphism cards | With `backdrop-filter: blur(12px)` |

### Text Colors

| Token | Hex | Contrast on `#121212` | Usage |
|---|---|---|---|
| `--wt-text-primary` | `#FFF8F0` | **15.2:1** (AAA) | Main story text, headings |
| `--wt-text-secondary` | `#C8C0B8` | **9.1:1** (AAA) | Supporting text, companion labels |
| `--wt-text-muted` | `#8B8898` | **5.2:1** (AA) | Timestamps, metadata, hints |
| `--wt-text-on-accent` | `#1A1A2E` | **8.4:1** on gold (AAA) | Text on golden buttons |

### Accent / Interactive Colors

| Token | Hex | Usage | Semantic Meaning |
|---|---|---|---|
| `--wt-accent-amber` | `#F0B775` | Warm highlights, companion glow, links | Warmth, guidance |
| `--wt-accent-gold` | `#FFD166` | CTA buttons, interactive elements, Magic Wand | Action, interaction |
| `--wt-accent-rose` | `#D4838F` | Love/friendship story themes, hearts | Emotion, love |
| `--wt-accent-sage` | `#7FB685` | Nature story themes, calm moments | Calm, nature |
| `--wt-accent-periwinkle` | `#8B9FD4` | Space/dream themes, sleep elements | Wonder, dreams |
| `--wt-accent-coral` | `#E88B72` | Adventure/fire themes, excitement | Energy, adventure |
| `--wt-error` | `#E85D5D` | Companion "confused" state only | Never shown as error text |

### Decorative / Effect Colors

| Token | Value | Usage |
|---|---|---|
| `--wt-glow-gold` | `0 0 20px rgba(255,209,102,0.3)` | Magic Wand idle glow |
| `--wt-glow-gold-active` | `0 0 40px rgba(255,209,102,0.6)` | Magic Wand active/pressed glow |
| `--wt-glow-amber` | `0 0 16px rgba(240,183,117,0.25)` | Companion ambient glow |
| `--wt-gradient-dusk` | `linear-gradient(180deg, #2D3561 0%, #1A1F3A 50%, #0D0D1A 100%)` | Scene transition gradient |
| `--wt-gradient-story-panel` | `linear-gradient(180deg, transparent 0%, rgba(13,13,26,0.85) 30%)` | Text panel fade overlay |
| `--wt-particle-gold` | `#FFD166` at 80% opacity | Sparkle particles |
| `--wt-particle-amber` | `#F0B775` at 60% opacity | Ambient glow particles |

### Theme-Based Scene Palettes

The illustration overlay receives a subtle color tint based on story theme:

| Story Theme | Overlay Tint | Particle Color | Ambient Sound |
|---|---|---|---|
| Ocean / Underwater | `rgba(59,130,180,0.08)` | Cyan-white bubbles | Gentle waves, whale song |
| Space / Astronomy | `rgba(88,86,168,0.08)` | White-blue stars | Deep ambient hum, twinkle |
| Forest / Nature | `rgba(76,140,90,0.08)` | Green-gold fireflies | Crickets, rustling leaves |
| Fantasy / Castle | `rgba(128,70,130,0.08)` | Purple-gold sparkles | Mystical strings, wind |
| Dinosaurs / History | `rgba(160,100,50,0.08)` | Amber embers | Distant drums, rumbles |
| Friendly Scary | `rgba(100,60,120,0.10)` | Pale blue wisps | Gentle creaks, owls |

### Progressive Dimming Protocol

After the session timer reaches 70%, the color system activates bedtime transitions:

| Timer % | Background Luminance | Accent Saturation | Particle Opacity | Effect |
|---|---|---|---|---|
| 0–70% | 100% (normal) | 100% | 100% | Full experience |
| 70–80% | 95% | 90% | 85% | Subtle dimming begins |
| 80–90% | 88% | 80% | 70% | Noticeably calmer |
| 90–95% | 80% | 70% | 50% | Sleepy atmosphere |
| 95–100% | 70% | 60% | 30% | Near-sleep, very calm |
| Story end | Fades to `#000000` over 5s | 0% | 0% | Gentle darkness |

---

## 2.2 Typography Scale

### Font Stack

```css
--wt-font-primary: 'Nunito', 'Quicksand', system-ui, sans-serif;
--wt-font-display: 'Baloo 2', 'Nunito', system-ui, sans-serif;
--wt-font-dyslexia: 'OpenDyslexic', 'Lexie Readable', sans-serif;
```

**Why Nunito:** Rounded terminals, single-story "a" and "g" (easier for early readers), open apertures, clear I/l/1 distinction, free via Google Fonts (~45KB for 4 weights), excellent multilingual support.

### Type Scale

| Token | Size | Weight | Line Height | Letter Spacing | Usage |
|---|---|---|---|---|---|
| `--wt-display` | 48px / 3rem | 800 (ExtraBold) | 1.1 | -0.02em | Story title splash screens |
| `--wt-h1` | 36px / 2.25rem | 700 (Bold) | 1.2 | -0.01em | Chapter titles, screen headers |
| `--wt-h2` | 28px / 1.75rem | 700 (Bold) | 1.25 | 0 | Section headers, choice card labels |
| `--wt-h3` | 22px / 1.375rem | 600 (SemiBold) | 1.3 | 0 | Sub-headers, companion name tag |
| `--wt-body-large` | 24px / 1.5rem | 400 (Regular) | 1.7 | 0.01em | Story text (ages 4–6 mode) |
| `--wt-body` | 20px / 1.25rem | 400 (Regular) | 1.65 | 0.01em | Story text (ages 7–10 mode) |
| `--wt-body-small` | 16px / 1rem | 400 (Regular) | 1.5 | 0 | UI labels, metadata |
| `--wt-caption` | 14px / 0.875rem | 500 (Medium) | 1.4 | 0.02em | Fact callouts, tooltips |
| `--wt-fact` | 20px / 1.25rem | 700 (Bold) | 1.5 | 0 | Research facts displayed in story |

### Dyslexia Mode Overrides

When `.dyslexia-mode` class is active on `<html>`:

| Property | Default | Dyslexia Mode | Research Basis |
|---|---|---|---|
| Font family | Nunito | OpenDyslexic | Weighted letter bottoms reduce rotation confusion |
| Letter spacing | 0.01em | 0.12em | Zorzi et al. (2012): 5.4% reading speed improvement |
| Word spacing | 0.25em | 0.45em | Reduces crowding effect between words |
| Line height | 1.65 | 2.0 | Prevents line-tracking errors |
| Max line width | 60ch | 50ch | Shorter lines reduce return-sweep errors |
| Text alignment | Left | Left (enforced) | Justified text creates uneven spacing |
| Paragraph gap | 16px | 24px | Visual "breathing room" between chunks |
| Syllable highlight | Off | On (amber/cream alternation) | Aids decoding by breaking words visually |

### ADHD Pacing Text Adjustments

| Property | Default | ADHD Mode |
|---|---|---|
| Sentences per segment | 3–4 | 2–3 |
| Paragraph break animation | 800ms pause | 1000ms pause (longer breath) |
| Progress bar | Thin (3px) | Thicker (6px) + animated fill |
| Word reveal speed | 120–150 WPM | 100–130 WPM (slightly slower) |
| Kinetic word effects | Normal scale | Enhanced scale (+20% amplitude) |

---

## 2.3 Spacing & Layout Tokens

### Spacing Scale

| Token | Value | Usage |
|---|---|---|
| `--wt-space-2xs` | 2px | Hairline borders, divider spacing |
| `--wt-space-xs` | 4px | Icon internal padding, micro-gaps |
| `--wt-space-sm` | 8px | Inline element spacing, small gaps |
| `--wt-space-md` | 16px | Card padding, component gaps |
| `--wt-space-lg` | 24px | Section spacing, major gaps |
| `--wt-space-xl` | 32px | Screen section divisions |
| `--wt-space-2xl` | 48px | Major layout divisions, hero spacing |
| `--wt-space-3xl` | 64px | Full section separators |

### Border Radius

| Token | Value | Usage |
|---|---|---|
| `--wt-radius-sm` | 8px | Small buttons, tags, badges |
| `--wt-radius-md` | 16px | Cards, panels, text containers |
| `--wt-radius-lg` | 24px | Large cards, story panels, choice cards |
| `--wt-radius-xl` | 32px | Modal overlays, expanded panels |
| `--wt-radius-full` | 9999px | Circular buttons, avatars, mic button |

### Z-Index Stack

| Token | Value | Layer | Description |
|---|---|---|---|
| `--wt-z-illustration` | 1 | Story illustration (full-bleed background) | Behind everything |
| `--wt-z-particles` | 5 | Ambient particles (Canvas overlay) | Over illustration |
| `--wt-z-text-panel` | 10 | Story text panel (gradient overlay) | Over particles |
| `--wt-z-progress` | 12 | Scene progress bar | On text panel |
| `--wt-z-companion` | 20 | Companion mini-face (top-right) | Over text |
| `--wt-z-controls` | 30 | Magic Wand, Pause button | Over everything normal |
| `--wt-z-overlay` | 40 | Interruption mode glow | Over controls |
| `--wt-z-modal` | 50 | Choice cards, Research overlay | Top-level interactions |
| `--wt-z-system` | 60 | Parent gate, system alerts | Highest |

### Touch Target Rules (Children Age 4–10)

| Rule | Value | Source |
|---|---|---|
| Minimum touch target size | 75px × 75px | Nielsen Norman Group children study |
| Minimum gap between targets | 64px | Prevents accidental adjacent taps |
| Maximum interactive elements during story | 2 | Magic Wand + Pause only (minimizes distraction) |
| Choice card minimum size | 160px × 220px | Well above minimum; accommodates illustration |
| CTA button minimum height | 75px | Full-width minus 48px total horizontal padding |
| Mic button size | 80px–100px diameter | Central, unmissable |

---

## 2.4 Animation & Motion Tokens

### Easing Curves

| Token | Value | Usage | Feel |
|---|---|---|---|
| `--wt-ease-story` | `cubic-bezier(0.25, 0.46, 0.45, 0.94)` | Default story transitions | Smooth, natural deceleration |
| `--wt-ease-bounce` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Choice cards, companion reactions | Playful overshoot |
| `--wt-ease-gentle` | `cubic-bezier(0.4, 0, 0.2, 1)` | Fades, overlays, ambient | Soft, barely noticeable |
| `--wt-ease-spring` | Framer Motion `type: "spring", stiffness: 300, damping: 24` | Button presses, card selections | Responsive, physical |
| `--wt-ease-dramatic` | `cubic-bezier(0.7, 0, 0.3, 1)` | Curtain open, vortex transitions | Theatrical, cinematic |

### Duration Scale

| Token | Value | Usage |
|---|---|---|
| `--wt-duration-instant` | 100ms | Touch feedback, micro-interactions |
| `--wt-duration-fast` | 200ms | Button state changes, small reveals |
| `--wt-duration-normal` | 400ms | Panel slides, card appearances |
| `--wt-duration-slow` | 800ms | Scene transitions, illustration reveals |
| `--wt-duration-cinematic` | 1500ms | Full-screen reveals, curtain animations |
| `--wt-duration-dramatic` | 2500ms | Story launch vortex, star formation |

### Story-Specific Motion Values

| Token | Value | Usage |
|---|---|---|
| `--wt-word-fade-in` | 80ms | Per-word opacity + scale animation |
| `--wt-word-stagger` | 60ms | Delay between consecutive word appearances |
| `--wt-word-rate` | ~130 WPM (adjustable) | Overall story reading speed |
| `--wt-sentence-pause` | 400ms | Extra pause after period/exclamation |
| `--wt-paragraph-pause` | 800ms | Pause + scroll between paragraphs |
| `--wt-scene-transition` | 1500ms | Full scene change (dim → particles → reveal) |
| `--wt-cursor-glow-pulse` | 2s infinite | Magic writing cursor breathing animation |
| `--wt-particle-lifespan` | 3–6s (random) | Individual sparkle/firefly particle duration |
| `--wt-companion-state-blend` | 200ms | Time to blend between Rive emotion states |
| `--wt-audio-crossfade` | 2000ms | Ambient sound transition between scenes |

### Motion Accessibility

| Preference | Behavior |
|---|---|
| `prefers-reduced-motion: reduce` | All animations instant (0ms), particles disabled, transitions are cuts |
| Autism structure mode | Scene change warnings 1s before transition, no surprise animations |
| Wind-down mode | All animation durations increase by 30%, easing becomes more gentle |
