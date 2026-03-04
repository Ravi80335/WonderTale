# WonderTale UX/UI Spec — Part 9
# State Machines & Technical Architecture

> **Document Series:** WonderTale UX/UI Implementation Specification
> **Part:** 9 of 10 · **Version:** 2.0 · **Date:** February 2026

---

## 9.1 App-Level State Machine

### Top-Level States & Transitions

| Current State | Event | Next State | Transition |
|---|---|---|---|
| `SPLASH` | Assets loaded + first launch | `ONBOARDING` | Fade dissolve (1.5s) |
| `SPLASH` | Assets loaded + returning user | `HOME` | Fade dissolve (1.5s) |
| `ONBOARDING` | Complete step 1d | `HOME` | Curtain open (1.5s) |
| `HOME` | Tap Story CTA / theme pill | `VOICE_INPUT` | Zoom ripple (600ms) |
| `HOME` | Tap Library icon | `LIBRARY` | Slide left (400ms) |
| `HOME` | Tap Parent lock icon | `PARENT_GATE` | Slide up (300ms) |
| `PARENT_GATE` | Correct math answer | `PARENT_DASHBOARD` | Fade (300ms) |
| `PARENT_GATE` | Wrong answer / back | `HOME` | Slide down (300ms) |
| `PARENT_DASHBOARD` | Back button | `HOME` | Slide down (300ms) |
| `LIBRARY` | Back button | `HOME` | Slide right (400ms) |
| `LIBRARY` | Tap star → Replay | `LIVING_STORYBOOK` (replay) | Star burst (800ms) |
| `VOICE_INPUT` | Story confirmed ("Yes!") | `STORY_LAUNCH` | Golden vortex (2.5s) |
| `VOICE_INPUT` | Back gesture | `HOME` | Fade (400ms) |
| `STORY_LAUNCH` | Vortex complete | `LIVING_STORYBOOK` | Direct reveal |
| `LIVING_STORYBOOK` | Story ends naturally | `STORY_COMPLETION` | Star formation (5s) |
| `LIVING_STORYBOOK` | Session timer expires | `STORY_COMPLETION` | Wind-down → star (8s) |
| `STORY_COMPLETION` | "Tell Another Story" | `VOICE_INPUT` | Star ripple (800ms) |
| `STORY_COMPLETION` | "Time to Sleep" | `SLEEP_FADE` | Slow dim (5s) → app bg |

### Living Storybook Sub-State Machine

```
                          ┌──────────────────┐
                          │                  │
        ┌─────────────────│    NARRATING     │◄──────────────┐
        │                 │  (default state) │               │
        │                 └──┬───┬───┬───┬──┘               │
        │                    │   │   │   │                   │
        │    [scene_change]  │   │   │   │ [story_end]      │
        │    marker          │   │   │   │                   │
        ▼                    │   │   │   ▼                   │
┌───────────────┐            │   │   │  ┌──────────┐        │
│    SCENE_     │            │   │   │  │CONCLUDING│        │
│ TRANSITIONING │────────────┘   │   │  └────┬─────┘        │
│  (1.5-2s)     │  (complete)    │   │       │              │
└───────────────┘                │   │       ▼              │
        │                        │   │  ┌──────────┐        │
        │ (image not ready)      │   │  │  EXIT →  │        │
        ▼                        │   │  │COMPLETION│        │
┌───────────────┐                │   │  └──────────┘        │
│ IMAGE_LOADING │                │   │                      │
│ (Story Crystal│────────────────┘   │                      │
│  3-15s)       │  (image ready)     │                      │
└───────────────┘                    │                      │
                                     │                      │
        Magic Wand tap ──────────────┘                      │
        or wake word                                        │
        │                                                   │
        ▼                                                   │
┌───────────────┐                                           │
│ INTERRUPTION  │                                           │
│  MODE         │                                           │
│               ├──── "continue" ───────────────────────────┘
│               │
│               ├──── factual question ──────┐
│               │                            ▼
│               │                    ┌───────────────┐
│               │                    │   RESEARCH    │
│               │                    │   OVERLAY     │──── fact delivered ──┐
│               │                    │   (8-15s)     │                     │
│               │                    └───────────────┘                     │
│               │                                                         │
│               ├──── story redirect ──┐                                  │
│               │                      ▼                                  │
│               │              ┌───────────────┐                          │
│               │              │  STORY_SHIFT  │                          │
│               │              │  (choice anim │──── new scene ───────────┘
│               │              │   1.8s)       │       ↓
│               │              └───────────────┘   NARRATING
│               │                                  (resumes)
│               ├──── AI choice point ──┐
│               │                       ▼
│               │               ┌───────────────┐
│               │               │    CHOICE     │
│               │               │  PRESENTING   │
│               │               │               │──── selected ──── STORY_SHIFT
│               │               └───────────────┘
│               │
└───────────────┘

Pause button (any sub-state) ──▶ PAUSED
PAUSED + Play button ──▶ (previous sub-state)

Timer ≥ 70% (any sub-state) ──▶ WIND_DOWN modifier
WIND_DOWN modifies: slower text, warmer colors, lower volume
WIND_DOWN + Timer ≥ 95% ──▶ CONCLUDING
```

---

## 9.2 Voice Input State Machine

```
                    ┌───────┐
        ┌──────────▶│ IDLE  │◄──────────┐
        │           └───┬───┘           │
        │               │               │
        │     mic tap / │               │
        │     VAD       │               │ "change it"
        │               ▼               │
        │         ┌───────────┐         │
        │         │ LISTENING │         │
        │         └─────┬─────┘         │
        │               │               │
        │     silence   │               │
        │     >2s       │               │
        │               ▼               │
        │        ┌────────────┐         │
        │        │ PROCESSING │─────────┘
        │        └──────┬─────┘   (parse failure)
        │               │
        │     AI parse  │
        │     success   │
        │               ▼
        │        ┌────────────┐
        │        │ CONFIRMING │
        │        └──┬─────┬──┘
        │           │     │
        │    "yes"  │     │ "change it"
        │           │     │
        │           ▼     └──────────────┘
        │     ┌───────────┐
        │     │ LAUNCHING  │──▶ LIVING_STORYBOOK
        │     └───────────┘
        │
        │  (silence >5s in IDLE)
        │           │
        │           ▼
        │  ┌────────────────┐
        └──│ SUGGESTIONS    │
           │ (3 cards shown)│
           └────────────────┘
              │ tap card = pre-fill topic → CONFIRMING
```

---

## 9.3 Technical Stack

### Frontend

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Framework | Next.js (App Router) | 15+ | SSR, routing, API routes, Vercel deploy |
| Language | TypeScript | 5.x | Type safety for complex state |
| Styling | Tailwind CSS + CSS Modules | 4.x | Utility-first + custom animations |
| State | Zustand | 5.x | Lightweight global state (app state, story session, child profile) |
| Character | Rive (`@rive-app/react-canvas`) | Latest | Companion emotion state machine |
| UI Animation | Framer Motion | 12.x | Transitions, text reveals, layout |
| Micro Animation | Lottie (`lottie-react`) | Latest | Sparkles, loading, magic effects |
| Particles | Custom Canvas 2D | N/A | Ambient particles, sparkle trails |
| Audio | Howler.js | 2.x | Soundscapes, SFX, audio layering |

### Backend / AI

| Layer | Technology | Purpose |
|---|---|---|
| Voice Conversation | Gemini Live API (`gemini-live-2.5-flash-native-audio`) | Bidirectional voice WebSocket, barge-in, affective dialog |
| Agent Orchestration | Google ADK | 5-agent pipeline coordination |
| Story Generation | Gemini 2.5 Flash (LlmAgent) | Story text with emotion tags + structure markers |
| Research | Google Search Grounding (LlmAgent) | Real facts for story enrichment |
| Image Generation | Gemini Image Gen / FLUX schnell (fal.ai) | Story illustrations (9:16, watercolor style) |
| TTS | ElevenLabs Flash v2.5 | Companion voice narration with streaming |
| Hosting | Google Cloud Run | Backend API + ADK orchestration |
| Frontend Deploy | Vercel (free tier) | Next.js deployment |

### API Contracts

#### Story Stream (Backend → Frontend, Server-Sent Events)

```typescript
type StoryChunk = {
  type: 'text' | 'scene_change' | 'choice' | 'research' | 'sfx' | 'emotion_state' | 'end';
  
  // For type: 'text'
  text?: string;              // The word or phrase
  emotion?: 'scary' | 'happy' | 'whisper' | 'loud' | 'wonder' | 'fact' | 'action' | null;
  
  // For type: 'scene_change'
  scene_prompt?: string;      // Image generation prompt
  ambient?: string;           // Ambient sound key ('forest', 'ocean', etc.)
  
  // For type: 'choice'
  choices?: {
    label: string;            // 2-4 word label
    description: string;      // Full description for AI
    image_prompt: string;     // Illustration generation prompt
    story_direction: string;  // Next story beat
  }[];
  
  // For type: 'research'
  query?: string;             // Research query to send to Search API
  
  // For type: 'sfx'
  sfx_key?: string;           // Sound effect key ('thunder', 'splash', etc.)
  
  // For type: 'emotion_state'
  companion_state?: string;   // Rive state to trigger ('story_scared', etc.)
  
  // For type: 'end'
  title?: string;             // Auto-generated story title
  summary?: string;           // Brief story summary for library
  facts_count?: number;       // Number of facts researched
}
```

#### Research Result (Backend → Frontend)

```typescript
type ResearchResult = {
  fact: string;               // 1-2 sentence fact for display
  fact_narration: string;     // Companion's in-character reading of the fact
  subject_description: string; // For generating fact card illustration
  source?: string;            // Optional source attribution
  confidence: number;         // 0-1 confidence score
}
```

#### Child Profile (Zustand Store)

```typescript
type ChildProfile = {
  name: string;
  age: number;
  interests: string[];        // ['dinosaurs', 'space', 'ocean']
  companionName: string;      // Default: 'Spark'
  
  accessibility: {
    dyslexiaMode: boolean;
    adhdPacing: boolean;
    autismStructure: boolean;
    readingLevel: 1 | 2 | 3 | 4 | 5;  // Emerging → Confident
    alwaysReadAloud: boolean;
    sessionTimerMinutes: 10 | 15 | 20 | 30 | null;
  };
  
  progress: {
    storiesCompleted: number;
    factsDiscovered: number;
    themesUsed: Record<string, number>;
    unlockedThemes: string[];
    unlockedAccessories: string[];
    companionOptions: string[];  // ['spark', 'luna']
    gardenPlants: string[];
    gardenDecorations: string[];
  };
}
```

### Component Architecture

```
<App>
├── <SplashScreen />                    # Launch animation
├── <OnboardingFlow>                    # First-launch wizard
│   ├── <WelcomeScreen />              # Meet Spark
│   ├── <ProfileSetup />              # Name, age, interests
│   ├── <AccessibilitySetup />         # Parent toggles
│   └── <CompanionNaming />            # Name the companion
├── <HomeScreen>                        # Central hub
│   ├── <CompanionHome />              # Rive character + bedroom bg
│   ├── <StoryPromptCard />            # CTA + mic button
│   ├── <RecentStories />             # Horizontal card scroll
│   ├── <QuickThemes />               # Theme suggestion pills
│   └── <BottomNav />                 # Home, Library, Parent
├── <StorySession>                      # Story flow container
│   ├── <VoiceInput>                   # Capture story wish
│   │   ├── <IdeaBubbles />           # Floating background
│   │   ├── <CompanionListening />     # Rive character states
│   │   ├── <AudioWaveform />          # Voice visualization
│   │   └── <SuggestionCards />        # Timeout suggestions
│   ├── <StoryLaunch />               # Golden vortex transition
│   └── <LivingStorybook>             # CORE experience
│       ├── <StoryIllustration />      # Full-bleed AI image
│       ├── <AmbientParticles />       # Canvas 2D overlay
│       ├── <SceneProgress />          # Thin amber bar
│       ├── <StoryTextPanel>           # Bottom 35% text area
│       │   ├── <StreamingWord />      # Per-word animated span (×N)
│       │   └── <MagicCursor />        # Glowing writing cursor
│       ├── <CompanionMini />          # 64px reactive face
│       ├── <MagicWandButton />        # Interrupt trigger
│       ├── <PauseButton />            # Pause/play
│       ├── <InterruptionOverlay>      # Golden glow mode
│       │   ├── <CompanionExpanded />  # 180px listening state
│       │   └── <AudioWaveform />      # Voice capture
│       ├── <ChoiceOverlay>            # Story branch cards
│       │   └── <ChoiceCard /> (×2)    # Illustrated options
│       ├── <ResearchOverlay>          # Enchanted Encyclopedia
│       │   ├── <EnchantedBook />      # Lottie/Rive animation
│       │   ├── <FactButterflies />    # Canvas 2D particles
│       │   └── <FactCard />           # Fact display panel
│       └── <StoryCrystal />           # Loading state
├── <StoryCompletion>                   # Celebration + wind-down
│   ├── <StarFormation />              # New star animation
│   ├── <ConstellationPreview />       # Mini constellation view
│   ├── <StorySummaryCard />           # Title, themes, facts
│   └── <CompletionActions />          # "Another" / "Sleep"
├── <StoryLibrary>                      # Constellation view
│   ├── <NightSkyCanvas />             # Stars + constellation lines
│   ├── <StarDetailCard />             # Tap-to-expand info
│   └── <CompanionStargazing />        # Spark looking up
├── <ParentGate />                      # Math problem blocker
└── <ParentDashboard>                   # Settings + analytics
    ├── <ChildProfileEditor />
    ├── <AccessibilityToggles />
    ├── <StoryInsights />
    ├── <ContentControls />
    └── <SessionHistory />
```

### Audio Management (Howler.js)

```typescript
// Audio Manager singleton
class WonderTaleAudio {
  layers: {
    narration: Howl;          // TTS stream (managed by ElevenLabs SDK)
    ambient: Howl;            // Current scene soundscape (looping)
    sfx: Howl;                // Sound effects (sprite sheet)
    ui: Howl;                 // UI interaction sounds (sprite sheet)
    music: Howl;              // Background music (optional, very quiet)
  };
  
  windDownMultiplier: number; // 1.0 → 0.0 as session progresses
  
  crossfadeAmbient(newScene: string, duration: number = 2000);
  playSFX(key: string);
  applyWindDown(percentage: number);
  muteForInterruption();
  resumeFromInterruption();
}
```

### Pre-loaded Audio Assets

| Category | Files | Format | Total Size |
|---|---|---|---|
| Ambient (8 scenes) | `amb_forest.mp3`, `amb_ocean.mp3`, `amb_space.mp3`, `amb_castle.mp3`, `amb_underwater.mp3`, `amb_cave.mp3`, `amb_village.mp3`, `amb_night.mp3` | MP3, 128kbps, mono | ~2.4MB |
| SFX (10 effects) | Single sprite sheet `sfx_all.mp3` with defined regions | MP3, 192kbps, stereo | ~0.8MB |
| UI sounds (6 effects) | Single sprite sheet `ui_all.mp3` | MP3, 128kbps, mono | ~0.3MB |
| Companion pre-recorded (15 lines) | `companion_lines.mp3` sprite | MP3, 128kbps, mono | ~0.5MB |
| **Total audio budget** | | | **~4MB** |
