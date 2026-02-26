# WonderTale UX/UI Spec — Part 8
# Accessibility Implementation Matrix

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 8 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 8.1 Accessibility Philosophy

Accessibility is not a feature list — it is the **strategic core** of WonderTale. The Gemini Live Agent Challenge weights Innovation & Multimodal UX at 40%. Accessibility-driven design naturally produces the most innovative multimodal UX because it FORCES genuine multi-channel thinking.

| Designing For... | Forces Us To Build... | Which Benefits ALL Children |
|---|---|---|
| Dyslexia | Excellent typography, syllable support, audio-first delivery | Better readability at all levels |
| ADHD | Engaging pacing, visual rewards, short segments, minimal distraction | Better attention for every child |
| Autism Spectrum | Predictable structure, transition warnings, sensory controls | Reduced cognitive load, clearer UX |
| Motor impairment | Voice-first, large targets, minimal simultaneous inputs | Easier bedtime use (drowsy, one-handed) |
| Visual impairment | High contrast, screen reader support, audio narration | Better nighttime readability |
| Auditory processing | Synchronized text + audio, visual SFX cues | Multimodal reinforcement for all |

---

## 8.2 Dyslexia Support — Detailed Implementation

### Typography Overrides (`.dyslexia-mode` CSS class)

```css
.dyslexia-mode {
  --wt-font-primary: 'OpenDyslexic', 'Lexie Readable', sans-serif;
  --wt-letter-spacing: 0.12em;
  --wt-word-spacing: 0.45em;
  --wt-line-height-body: 2.0;
  --wt-max-line-width: 50ch;
  --wt-paragraph-gap: 24px;
}

.dyslexia-mode .story-text {
  font-family: var(--wt-font-primary);
  letter-spacing: var(--wt-letter-spacing);
  word-spacing: var(--wt-word-spacing);
  line-height: var(--wt-line-height-body);
  max-width: var(--wt-max-line-width);
}
```

### Feature Details

| Feature | Default Mode | Dyslexia Mode | Implementation |
|---|---|---|---|
| Font family | Nunito (rounded sans-serif) | OpenDyslexic (weighted bottoms reduce rotation confusion for b/d, p/q) | CSS class toggle on `<html>` |
| Letter spacing | 0.01em | 0.12em | CSS `letter-spacing` |
| Word spacing | 0.25em | 0.45em | CSS `word-spacing` |
| Line height | 1.65–1.7 | 2.0 | CSS `line-height` |
| Max line width | 60 characters | 50 characters (shorter lines reduce return-sweep errors) | CSS `max-width: 50ch` |
| Text alignment | Left | Left (enforced — justified text creates uneven spacing) | CSS `text-align: left !important` |
| Paragraph spacing | 16px | 24px | CSS `margin-bottom` |
| Syllable highlighting | Off | On — alternating amber/cream background per syllable | JS syllable detection + CSS `background` spans |
| Current-word highlight | Amber underline during TTS | Amber underline + background highlight during TTS | CSS `text-decoration` + `background-color` |
| Background color | Dark (`#0D0D1A`) | Slightly warmed dark (`#0F0D1A` — marginal cream tint) | CSS `background-color` |

### Syllable Highlighting Algorithm

```
Input:  "dinosaur"
Output: "di" (amber bg) + "no" (cream bg) + "saur" (amber bg)

Input:  "magnificent"  
Output: "mag" (amber) + "ni" (cream) + "fi" (amber) + "cent" (cream)
```

| Property | Value |
|---|---|
| Library | `syllable` npm package (English hyphenation) |
| Amber highlight | `background: rgba(240,183,117,0.15)` |
| Cream highlight | `background: rgba(255,248,240,0.08)` |
| Transition | No transition (instant, to avoid distracting animation) |
| Toggle | Active only when dyslexia mode is ON |

### Reading Ruler (Stretch Goal)

A semi-transparent overlay that highlights the current line being read, dimming lines above and below. Follows TTS word position.

| Property | Value |
|---|---|
| Highlight band | Full-width, height = line-height (48px in dyslexia mode) |
| Highlight color | `rgba(240,183,117,0.08)` (very subtle amber) |
| Above/below | `rgba(13,13,26,0.3)` additional overlay (dims slightly) |
| Movement | Moves with TTS word sync, smooth transition to next line |
| Toggle | Separate sub-toggle within dyslexia settings |

---

## 8.3 ADHD Support — Detailed Implementation

### Pacing Modifications

| Feature | Default | ADHD Mode | Implementation |
|---|---|---|---|
| Sentences per segment | 3–4 | 2 (absolute max 3) | Story Architect system prompt parameter |
| Segment break | 800ms pause, paragraph scroll | 1000ms pause, prominent visual break (golden sparkle line) | Animation duration + Lottie divider |
| Word reveal speed | 120–150 WPM | 100–130 WPM (slightly slower, more dramatic) | Adjusts `--wt-word-stagger` timing |
| Illustration frequency | Every 3–5 segments | Every 2–3 segments (more frequent visual refreshes) | Story Architect `[scene_change]` frequency |
| Choice frequency | Every 2–4 scenes | Every 1–2 scenes (more frequent agency moments) | Story Architect parameter |
| Progress bar | 3px, amber, top of text panel | 6px, amber with animated fill pattern, more prominent | CSS height + gradient animation |

### Visual Attention Aids

| Feature | Implementation |
|---|---|
| Kinetic typography enhanced | Emotion word effects have +20% amplitude (bigger bounces, wider shakes) |
| Micro-celebration between segments | Quick sparkle burst (Lottie, 500ms) between segments as a micro-reward |
| Companion reactions more frequent | Mini-face reacts every 2 sentences instead of every 4 |
| Scene transition anticipation | Before scene change: text color briefly shifts to gold for last 3 words ("Something amazing is coming!") |
| Reduced idle time | If no interaction for 3 seconds during choices (vs. 8s default), companion gives gentle prompt |

### Distraction Minimization

| Principle | Implementation |
|---|---|
| Maximum 2 interactive elements during story | Only Magic Wand + Pause visible. No menus, settings, or navigation. |
| No notification badges | Nothing flashing, nothing demanding attention except the story itself |
| No visible UI chrome | No headers, toolbars, or status indicators beyond the thin progress bar |
| Controlled ambient particles | Particles move slowly and are low-opacity. Never visually competing with text. |
| Focus mode | When text is streaming, illustration dims to 85% brightness (text area gets relative emphasis) |

---

## 8.4 Autism Spectrum Support — Detailed Implementation

### Predictable Structure

| Feature | Implementation | Toggled By |
|---|---|---|
| Explicit story structure | Stories ALWAYS follow Beginning → Middle → End with visual chapter markers | `autism_structure` toggle |
| Chapter markers | Between sections: illustrated banner card slides in: "Chapter 2: The Discovery" (2s display) | Framer Motion slide-in |
| Visual outline | Small vertical progress indicator (left edge): 3 dots labeled B/M/E, current section highlighted | CSS positioned dots with amber fill |
| Story length prediction | Companion announces at start: "This story will have three parts!" | TTS at story start |
| No surprise endings | Story Architect forced to resolve all plot threads. No cliffhangers. No ambiguity. | System prompt constraint |

### Transition Warnings

| Transition Type | Warning | Lead Time |
|---|---|---|
| Scene change (illustration swap) | Subtle amber pulse at top of text panel + companion blink | 1 second before |
| Sound effect | Visual cue appears before sound: flash icon for lightning, water icon for splash | 0.5 seconds before |
| Choice cards appearing | Text: "Soon you'll get to choose what happens next!" (spoken + written) | 3 seconds before |
| Research overlay | Companion: "I'm going to look something up now!" (spoken, predictable phrase) | 1 second before |
| Story ending | Companion: "Our story is almost done. Let's see how it ends." | 30 seconds before |
| Session ending | Companion: "We have time for one more part of the story." | 2 minutes before |

### Sensory Controls

| Control | Range | Default | Access |
|---|---|---|---|
| Master volume | 0–100% | 70% | Parent dashboard |
| SFX volume | 0–100% (independent) | 50% | Parent dashboard |
| Ambient volume | 0–100% (independent) | 30% | Parent dashboard |
| Particle intensity | Off / Low / Medium / High | Medium | Parent dashboard |
| Animation intensity | Reduced / Normal | Normal | Parent dashboard |
| Screen brightness cap | 50–100% | 100% | Parent dashboard |
| Vibration/haptics | On / Off | Off | Parent dashboard |

### Emotional Scaffolding

| Feature | Implementation |
|---|---|
| Emotion labeling | Before scary moments: "This part might feel a little scary. Is that okay?" (companion asks, waits for "yes" or "skip it") |
| Emotion check-ins | Every 5 minutes: companion briefly checks in via subtle expression change + optional: "How are you feeling about the story?" |
| Skip mechanism | If child says "skip" or "I don't like this," story immediately redirects to calmer content |
| Positive reframing | Scary moments always resolve positively within 30 seconds: "But then the dragon smiled!" |
| Social story support | Character interactions model appropriate social behavior: sharing, asking permission, expressing feelings |

### Choice Simplification

| Default | Autism Mode |
|---|---|
| 2 choices per branch point | 2 choices (same, but always concrete, never abstract) |
| Choices described verbally by companion | Same, but companion also says which feels "safer" vs. "more adventurous" |
| No timeout (ages 4–6) / 15s prompt (ages 7–10) | No timeout at any age. Infinite patience. |
| Verbal choices possible ("Follow the whale!") | Also accepted, but companion confirms choice explicitly before proceeding |

---

## 8.5 Motor Impairment Support

| Feature | Implementation |
|---|---|
| Voice-first design | ALL interactions available via voice (Magic Wand = wake word, choices = spoken) |
| 75px minimum touch targets | All interactive elements exceed minimum |
| 64px minimum gap | No adjacent tap targets closer than 64px |
| No multi-touch required | No pinch, no multi-finger gestures in story mode |
| No timed interactions | No countdown timers, no time-limited choices |
| One-handed operation | All controls reachable in bottom third of screen (portrait, right-handed bias with left-hand alternative in settings) |
| Swipe alternatives | Anywhere-tap advances story when TTS is off (instead of requiring specific button tap) |

---

## 8.6 Visual Impairment Support

| Feature | Implementation |
|---|---|
| High contrast mode | Activatable: text becomes pure white (#FFFFFF) on pure dark (#0A0A0A), accent colors increase saturation by 20% |
| Screen reader compatibility | All interactive elements have `aria-label`, `role`, `aria-live` for dynamic content |
| VoiceOver/TalkBack | Custom `aria-live="polite"` region for story text stream; companion reactions announced as `aria-live="assertive"` |
| Image alt text | Every AI-generated illustration gets auto-generated alt text from Gemini: "A watercolor illustration of a child and a glowing whale swimming in a deep blue ocean" |
| Audio descriptions | When TTS is active: illustration changes are described within narration: "As the scene changed to a vast underwater cave..." |
| Font size override | Respects system font size preferences (scales with `rem` units) |
| Reduced transparency | Option to replace glass-morphism with solid backgrounds for better contrast |

---

## 8.7 Accessibility Testing Checklist

| Test | Tool | Pass Criteria |
|---|---|---|
| Color contrast (text) | Chrome DevTools Accessibility audit | All text ≥ 4.5:1 (AA) on backgrounds; primary story text ≥ 7:1 (AAA) |
| Touch targets | Manual measurement | All targets ≥ 75×75px with ≥ 64px gaps |
| Screen reader flow | VoiceOver (iOS) / TalkBack (Android) | Logical reading order; all interactive elements announced; story text streams to live region |
| Keyboard navigation | Tab/Enter testing | All screens navigable without touch (for switch devices) |
| Motion sensitivity | `prefers-reduced-motion` media query | All animations instant, particles disabled, transitions become cuts |
| Dyslexia mode visual | Visual comparison | Font changes, spacing increases, syllable highlighting visible |
| ADHD pacing | Timing comparison | Segments shorter, breaks longer, progress bar prominent |
| Autism structure | Story structure audit | Clear B/M/E markers, transition warnings, no surprises |
