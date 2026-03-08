# WonderTale — Frontend

React 19 + TypeScript + Vite 7 + TailwindCSS v4 client for the WonderTale AI storytelling companion.

---

## Stack

| Tool | Version | Purpose |
| ---- | ------- | ------- |
| React | 19 | UI component model |
| TypeScript | 5+ | Type safety |
| Vite | 7 | Dev server + bundler |
| TailwindCSS | v4 | Utility-first styling |
| Framer Motion | 12+ | Screen transitions + animations |

---

## Quick Start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # Production build → dist/
npm run preview    # Preview production build
```

Requires the backend running at `http://localhost:8000` (or set `VITE_API_BASE`).

---

## Environment Variables

| Variable | Default | Description |
| -------- | ------- | ----------- |
| `VITE_API_BASE` | `http://localhost:8000/api` | Backend REST API base URL |

Create a `.env.local` file to override:

```
VITE_API_BASE=https://your-cloud-run-url.run.app/api
```

---

## Project Structure

```
src/
├── App.tsx                        # Provider hierarchy root + splash screen
├── AppRouter.tsx                  # Screen routing with Framer Motion transitions
│
├── context/
│   ├── AppContext.tsx             # App-wide state: screen, story session, library
│   ├── AuthContext.tsx            # UUID identity + child profile management
│   ├── SessionContext.tsx         # WebSocket + AudioContext lifecycle
│   ├── SubscriptionContext.tsx    # Subscription state, tier info, WS updates
│   └── ThemeContext.tsx           # CSS variable theme switching
│
├── screens/
│   ├── onboarding/
│   │   ├── OnboardingFlow.tsx     # Multi-step onboarding coordinator
│   │   ├── WelcomeScreen.tsx
│   │   ├── ProfileSetup.tsx       # Name, age, interests
│   │   ├── CompanionNaming.tsx    # Custom companion name
│   │   └── AccessibilitySetup.tsx # Dyslexia / ADHD / autism modes
│   ├── home/
│   │   ├── HomeHeader.tsx
│   │   ├── MascotDisplay.tsx
│   │   ├── RecentStoriesRow.tsx
│   │   ├── StoryInputBar.tsx
│   │   └── SuggestionCarousel.tsx
│   ├── story/
│   │   ├── VoiceInputScreen.tsx       # Topic entry: mic → Gemini Live (audio mode) or text input (text mode)
│   │   ├── StoryTransitionScreen.tsx  # Cinematic curtain + crystal loader
│   │   ├── LivingStorybookScreen.tsx  # Main story experience (700+ lines)
│   │   └── StoryCompletionScreen.tsx  # End card
│   ├── HomeScreen.tsx
│   ├── StoryLibrary.tsx           # Past stories grid + replay
│   ├── ParentGate.tsx             # PIN-based parent area guard
│   ├── ParentDashboard.tsx        # Accessibility settings + subscription status
│   └── SubscriptionScreen.tsx     # Tier cards, trial activation, usage meter
│
├── components/
│   ├── story/
│   │   ├── StoryIllustrationLayer.tsx  # z1 full-bleed background image
│   │   ├── StoryTextPanel.tsx          # z10 word-by-word text + slide progress
│   │   ├── StoryControlsBar.tsx        # z30 Discover / Wand / End buttons
│   │   ├── DiscoverPanel.tsx           # z50 research recap + quiz overlay
│   │   ├── ChoiceOverlay.tsx           # z50 narrative branch picker
│   │   └── InterruptionOverlay.tsx     # z40 wand tap panel
│   ├── SplashScreen.tsx
│   ├── CurtainTransition.tsx
│   ├── AmbientParticles.tsx
│   ├── AudioWaveform.tsx
│   └── BottomNav.tsx
│
├── hooks/
│   ├── useWebSocket.ts            # WS connection, binary + JSON routing
│   ├── useAudioCapture.ts         # Microphone → 16kHz PCM via AudioWorklet
│   └── useAudioPlayback.ts        # 24kHz PCM gapless playback via AudioContext
│
├── lib/
│   ├── api.ts                     # Profiles + stories REST client
│   ├── subscriptionApi.ts         # Subscription REST client
│   ├── auth.ts                    # UUID identity (localStorage)
│   └── storage.ts                 # localStorage helpers for profile + onboarding state
│
└── types/
    ├── index.ts                   # All app types: AppScreen, ChildProfile, WsServerMessage, …
    └── subscription.ts            # SubscriptionTier, SubscriptionStatus, SubscriptionInfo, TIER_DETAILS
```

---

## Screen Flow

```
ONBOARDING
    ↓ (complete)
HOME ←──────────────────────────────────────────────────┐
  ↓ (tap mic / type topic)                              │
VOICE_INPUT                                             │
  ↓ (confirm topic)                                     │
STORY_TRANSITION                                        │
  ↓ (WS connected + profile sent)                       │
LIVING_STORYBOOK ──→ STORY_COMPLETION ─────────────────→┘
                          │
HOME ←────────── LIBRARY ─┘

HOME ──→ PARENT_GATE ──→ PARENT_DASHBOARD ──→ SUBSCRIPTION
```

---

## WebSocket Message Handling

The `SessionContext` owns the single WebSocket connection. It routes messages to:

- **Audio frames** → `useAudioPlayback`
- **`illustration`** → `AppContext.setCurrentIllustrationUrl`
- **Everything else** → registered component handler via `setMessageHandler`

`LivingStorybookScreen` registers the active message handler during a live session and handles all story-specific message types:

| Message type | Action |
| ------------ | ------ |
| `accessibility_text` | Add slide to word-by-word display |
| `illustration` | Update scene indicator |
| `story_choices` | Store for Wand overlay |
| `quiz_data` | Store for Discover panel |
| `transcription` | Accumulate for Discover panel recap |
| `subscription_info` | Update SubscriptionContext |
| `subscription_expired` | Log warning |
| `limit_reached` | Log warning |
| `error` | Log error, clear loading state |

---

## Accessibility Modes

Managed via `AuthContext` and applied through CSS classes on `<html>`:

| Mode | CSS / Font effect |
| ---- | ---------------- |
| `dyslexiaMode` | `font-dyslexic` class → OpenDyslexic via CDN + `leading-[1.8]` + `tracking-wide` |
| `adhdPacing` | Short segments (3–4 sentences), animated progress dots |
| `autismStructure` | Predictable begin/middle/end structure, emotion labels |

---

## Audio Pipeline

```
getUserMedia()
    ↓
AudioWorklet (audio-capture-worklet.js)   ← captures at native rate (44.1/48kHz)
    ↓ resample to 16kHz Float32
WebSocket (binary frames, 50ms chunks)
    ↓
Server (Gemini Live API)
    ↓
WebSocket (binary PCM 24kHz)
    ↓
AudioContext + AudioWorklet (playback)
    ↓
Speaker
```
