# WonderTale UX/UI Spec — Part 10
# 3-Week Implementation Timeline & Demo-Day Optimization

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 10 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 10.1 Three-Week Implementation Timeline

### Week 1: Foundation (Days 1–7) — ~50 hours

| Day | Focus | Tasks | Deliverable | Est. Hours |
|---|---|---|---|---|
| **1** | Project Setup | Next.js 15 init, TypeScript config, Tailwind 4 setup, design token CSS variables, folder structure, Zustand store skeleton, Vercel deployment | Running app shell on Vercel with dark theme | 6–8h |
| **2** | Layout System | Home screen layout (companion zone, CTA, cards), Living Storybook layer stack (illustration bg + text panel overlay), responsive breakpoints | Pixel-accurate Home screen + story layout skeleton | 6–8h |
| **3** | Voice + AI Pipeline | Gemini Live API WebSocket connection, voice activity detection, basic story prompt capture, streaming text response from Story Architect agent | Speak to app → see streamed text response | 8–10h |
| **4** | Text Streaming | Word-by-word text panel: `<StreamingWord>` component, magic cursor (CSS glow dot), per-word fade-in (80ms), sentence pauses, paragraph scrolling | Text streams word-by-word with cursor animation | 6–8h |
| **5** | TTS Integration | ElevenLabs Flash v2.5 streaming WebSocket, word-level timestamp sync, karaoke-style word highlighting during narration | Story narrates aloud with synchronized word highlights | 6–8h |
| **6** | Image Generation | FLUX schnell (fal.ai) or Gemini Image API integration, 9:16 portrait images, basic pre-fetch pipeline (generate next while current narrates) | Illustrations appear during story (basic crossfade) | 6–8h |
| **7** | Audio Foundation | Howler.js setup, 8 ambient soundscapes loaded, SFX sprite sheet, basic audio layer management, scene-matched ambient playback | Immersive audio plays during story with ambient matching scene | 4–6h |

**Week 1 Milestone:** End-to-end story flow works: Voice input → AI generates story → text streams word-by-word → TTS narrates → illustrations appear → ambient audio plays. Rough but functional.

---

### Week 2: Polish & Interactivity (Days 8–14) — ~55 hours

| Day | Focus | Tasks | Deliverable | Est. Hours |
|---|---|---|---|---|
| **8** | Rive Companion | Import/create Spark Rive asset (use Rive community template as base), wire 6 core emotion states (idle, listening, excited, scared, happy, sleepy), mount at Home + mini-face | Companion reacts to story emotions | 8–10h |
| **9** | Scene Transitions | Framer Motion: golden particle wash between scenes (Canvas 2D particles), illustration crossfade choreography, Story Crystal loading state (Lottie orb + shatter) | Polished scene transitions | 8–10h |
| **10** | Kinetic Typography | Emotion tag parser (AI structured output), 5 word effect CSS classes (scary shake, happy bounce, whisper shrink, loud scale, wonder float), Framer Motion variants per emotion | Emotional words get visual effects during streaming | 6–8h |
| **11** | Interruption System | Magic Wand button (gold circle, breathing pulse, glow), interruption overlay (golden edge glow, companion expand 64→180px, waveform), voice re-capture, story redirect pipeline | Child can interrupt and redirect mid-story | 8–10h |
| **12** | Choice Cards | AI generates 2 choice options (structured output), illustrated cards (160×220px), entry animation (bounce from sides), selection effect (glow + explode to particles), Story Shift transition | Branching story choices with visual cards | 8–10h |
| **13** | Research Visualization | Enchanted Encyclopedia: Lottie book-open animation (LottieFiles preset), butterfly particles (Canvas 2D, 8–12 orbiting), extensible search loop, fact card display, companion reads fact | Magical research visualization end-to-end | 8–10h |
| **14** | Integration Testing | Wire all overlays together, test interruption→research→resume flow, test interruption→choice→story shift flow, fix timing/sync issues | All interactive overlays working together seamlessly | 6–8h |

**Week 2 Milestone:** The Living Storybook is complete with all interactive modes: kinetic text, scene transitions, companion reactions, interruption, choices, and research visualization all working together.

---

### Week 3: Bedtime Features, Flow & Demo (Days 15–21) — ~50 hours

| Day | Focus | Tasks | Deliverable | Est. Hours |
|---|---|---|---|---|
| **15** | Wind-Down Protocol | Progressive dimming (CSS filter + opacity schedules), volume reduction (Howler.js), TTS speed/stability changes, companion sleepy state trigger, amber color shift overlay | Graceful bedtime transition over last 30% of session | 5–6h |
| **16** | Story Completion | Star formation animation (CSS + Framer Motion: point→star→rays→settle), constellation preview (Canvas 2D: stars + lines), story summary card, "Another Story" / "Time to Sleep" buttons | Complete story ending with star reward | 6–8h |
| **17** | Onboarding Flow | 4-screen wizard (Welcome, Profile, Accessibility toggles, Companion Naming), curtain-open transition, companion reactions per step | Polished first-launch experience | 6–8h |
| **18** | Home Screen Polish | Time-aware bedroom background, companion tap interactions, recent story cards, quick theme pills, bottom navigation, Library constellation view (basic) | Complete Home screen + basic Library | 6–8h |
| **19** | Accessibility | Dyslexia mode toggle (font swap, spacing changes, syllable highlighting), ADHD pacing mode (shorter segments, enhanced progress), autism structure mode (chapter markers, transition warnings) | All 3 accessibility modes functional | 6–8h |
| **20** | End-to-End QA | 5+ full story sessions testing all flows, edge case handling (API failures, slow images, interrupted sessions), performance profiling (target: 60fps animations, <3s first meaningful paint) | Stable, demo-ready build | 6–8h |
| **21** | Demo Video | Script writing, screen recording (OBS), voiceover recording, editing (splice key moments), YouTube upload (allow processing time), Devpost submission | Submitted <4 minute demo video | 6–8h |

**Week 3 Milestone:** Complete, polished, demo-ready application with all core features, accessibility modes, and a compelling demo video.

---

## 10.2 Risk Mitigation Plan

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| Image generation too slow (>10s) | Medium | High | Story Crystal absorbs 3–15s; pre-fetch pipeline covers >90% of cases; 20 pre-generated fallback illustrations |
| ElevenLabs rate limit / downtime | Low | High | Pre-record 15–20 key companion lines; Web Speech API as emergency TTS fallback |
| Rive character too complex to build in time | Medium | Medium | Start with community template; reduce to 6 states (cut laughing, casting_spell); worst case: use Lottie sprite animation (less interactive but faster) |
| Gemini Live API latency spikes | Medium | Medium | Add 500ms buffer animations; companion "thinking" state absorbs variable latency |
| Kinetic typography sync issues | Medium | Low | Fall back to basic fade-in-only (no emotion effects); emotion tags become enhancement, not requirement |
| Demo day: live API fails | Low | Critical | **Pre-record backup demo video**. Have cached story data for offline demo mode. |

---

## 10.3 Cut List (If Running Behind)

Priority order — cut from bottom up:

| Priority | Feature | Cut Saves | Minimal Alternative |
|---|---|---|---|
| P0 (never cut) | Voice input → text streaming → TTS narration → illustrations | — | This IS the product |
| P0 (never cut) | Companion character (at least 4 states) | — | Reduce to idle + listening + excited + sleepy |
| P1 (cut last) | Kinetic typography (emotion words) | 6–8h | Basic fade-in only, no emotion effects |
| P1 (cut last) | Scene transition particles | 6–8h | Simple crossfade (CSS only) instead of particle wash |
| P2 | Research visualization (Enchanted Encyclopedia) | 8–10h | Simple fact card popup (no book animation) |
| P2 | Choice cards (illustrated) | 6–8h | Voice-only choices ("Should we go left or right?") |
| P3 | Story Constellation / Library | 6–8h | Simple list of past stories |
| P3 | Onboarding flow | 6–8h | Hardcode child profile for demo |
| P3 | Wind-down protocol | 4–6h | Story just ends (no progressive dimming) |
| P4 | Story Garden | 4–6h | Skip entirely (constellation is enough) |
| P4 | Parent Dashboard | 4–6h | Skip entirely (hardcode settings) |
| P4 | Alternative research visualizations | 6–8h | Enchanted Encyclopedia only |

---

## 10.4 Demo-Day Optimization Checklist

### Must-Show Moments (Ranked by Judge Impact for 40% Innovation Score)

| Rank | Moment | Duration | Why It Scores |
|---|---|---|---|
| **1** | Story Launch Transition (golden vortex → first illustration + narration) | 3–5s | Demonstrates voice→AI→image→narration pipeline in one cinematic moment |
| **2** | Kinetic Typography ("The dragon ROARED!" with shake + companion scared) | 5–8s | Shows real-time emotion processing + multimodal text innovation |
| **3** | Enchanted Encyclopedia (child asks "How fast are cheetahs?" → book → butterflies → fact) | 12–15s | The "wow" no competitor has — AI research as magical spectacle |
| **4** | Story Interruption (child says "Make it a friendly dragon!" → story shifts) | 8–12s | Proves LIVE, context-aware, bidirectional interaction |
| **5** | Dyslexia Mode Toggle (before/after text comparison) | 3–5s | Shows accessibility is engineered in, not bolted on |
| **6** | Wind-Down Protocol (final 30s: softer voice, dimming, sleepy companion, star) | 15–20s | Demonstrates bedtime context understanding — unique in category |
| **7** | Story Constellation (night sky with stars, tap to see past story) | 5–8s | Shows persistence, collection, emotional reward system |

### Demo Video Structure (3:45 target)

| Time | Section | Content |
|---|---|---|
| **0:00–0:35** | The Hook | Personal story: "My niece Maya is 8. She's brilliant — names every dinosaur. But she can't read about them. She has dyslexia and ADHD." Statistics. No technology yet. |
| **0:35–0:55** | The Problem | Show a child struggling with a textbook. "1 in 5 children has a learning difference. Their teachers spend 10 hours per week creating adapted materials." |
| **0:55–2:45** | Live Demo | Full story session: voice input → launch → narration with kinetic text → scene transition → interruption → research fact → choice cards → wind-down → star formation. Show ALL 7 must-show moments. |
| **2:45–3:15** | Architecture Flash | Diagram (15s): "5 specialized agents through Google ADK — conversation, research, story, illustration, accessibility — all on Google Cloud." Quick Cloud Console proof. |
| **3:15–3:45** | Impact Close | "Maya can now learn about anything she's curious about — in a way that works for her brain." Broader impact: 20% neurodivergent population, immigrant children, cultural preservation. "Every child deserves a story told just for them." |

### Technical Safeguards for Demo

| Safeguard | Implementation |
|---|---|
| Pre-generated illustrations | Cache 3–4 illustrations for the demo story. If live gen fails, cached images display seamlessly. |
| Pre-recorded narration | Record full demo narration audio as fallback. Can overlay if ElevenLabs has issues. |
| Hard-coded demo path | Create a "demo mode" flag that uses predetermined story text + illustrations. Live API runs in parallel for authenticity, but demo mode is the safety net. |
| Offline-capable demo | Service worker caches all static assets. Ambient audio, SFX, companion Rive file all local. Only AI generation needs network. |
| Multiple recording takes | Record 3+ takes of the demo. Use the best segments from each. Never rely on a single take. |
| YouTube processing buffer | Upload 6+ hours before deadline. YouTube processing can take 2–4 hours for HD. |

---

## 10.5 Success Metrics (Post-Hackathon Evaluation)

| Metric | Target | Measurement |
|---|---|---|
| Demo video watch-through rate | >90% (judges watch entire 3:45) | Compelling opening + zero boring moments |
| "Wow" moment clarity | Judges identify ≥3 innovative features | Kinetic text + research viz + wind-down are unmissable |
| Technical showcase completeness | All required tech visible: Gemini Live, ADK, Search, Image Gen, Cloud | Architecture slide + live demo covers each |
| Accessibility depth | Judges note accessibility as "built-in, not bolted on" | Live toggle demo + Maya's story framing |
| Emotional response | Judges feel the impact of the problem + solution | Personal opening + "every child deserves" closing |
| Feasibility perception | Judges believe this could become a real product | Polished UI + working demo + broader impact vision |

---

## 10.6 Document Series Index

| Doc | Title | Contents |
|---|---|---|
| **Part 1** | Design Philosophy & Core Principles | Anti-chatbot manifesto, 5 design pillars, design metaphors, anti-patterns |
| **Part 2** | Design Token System | Colors, typography, spacing, layout, animation/motion tokens |
| **Part 3** | Screen Architecture & Navigation Map | Screen inventory, flow diagram, state matrix, transitions, viewport |
| **Part 4** | Onboarding & Home Screen Specs | Screens 1a–1d (onboarding), Screen 2 (Home) with full layout specs |
| **Part 5** | Voice Input & Living Storybook | Screen 3 (voice), Screen 4 (core experience): text streaming, kinetic typography, illustrations, audio |
| **Part 6** | Interruption, Choices & Research | Magic Wand, interruption mode, choice cards, Enchanted Encyclopedia |
| **Part 7** | Completion, Library, Companion & Gamification | Star formation, constellation, parent dashboard, Spark character spec, ethical gamification |
| **Part 8** | Accessibility Implementation Matrix | Dyslexia, ADHD, autism, motor, visual impairment support |
| **Part 9** | State Machines & Technical Architecture | App state machine, sub-states, tech stack, API contracts, component tree |
| **Part 10** | Implementation Timeline & Demo Optimization | 3-week plan, risk mitigation, cut list, demo checklist, success metrics |

---

*End of WonderTale UX/UI Implementation Specification.*
*Total specification: 10 documents covering every screen, component, animation, state, and technical decision.*
*Optimized for Gemini Live Agent Challenge — 40% Innovation & Multimodal UX scoring.*
