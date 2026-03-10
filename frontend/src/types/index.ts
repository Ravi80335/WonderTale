// WonderTale TypeScript Types — based on Spec §9.3

import type { SubscriptionInfo } from "./subscription";

// ─────────────────────────────────
// App Navigation / Screen States
// ─────────────────────────────────

export type AppScreen =
  | "ONBOARDING"
  | "HOME"
  | "VOICE_INPUT"
  | "STORY_TRANSITION"
  | "STORY_LAUNCH"
  | "LIVING_STORYBOOK"
  | "STORY_COMPLETION"
  | "LIBRARY"
  | "PARENT_GATE"
  | "PARENT_DASHBOARD"
  | "SUBSCRIPTION";

// ─────────────────────────────────
// Child Profile
// ─────────────────────────────────

export type ReadingLevel = 1 | 2 | 3 | 4 | 5;
export type SessionTimer = 10 | 15 | 20 | 30 | null; // null = no limit

export interface AccessibilitySettings {
  dyslexiaMode: boolean;
  adhdPacing: boolean;
  autismStructure: boolean;
  readingLevel: ReadingLevel;
  alwaysReadAloud: boolean;
  sessionTimerMinutes: SessionTimer;
}

export interface ChildProgress {
  storiesCompleted: number;
  factsDiscovered: number;
  themesUsed: Record<string, number>;
  unlockedThemes: string[];
  unlockedAccessories: string[];
  companionOptions: string[];
  gardenPlants: string[];
  gardenDecorations: string[];
}

export interface ChildProfile {
  name: string;
  age: number;
  interests: string[]; // e.g. ['dinosaurs', 'space', 'ocean']
  companionName: string; // Default: 'Spark'
  accessibility: AccessibilitySettings;
  progress: ChildProgress;
  subscription?: SubscriptionInfo | null;
}

// ─────────────────────────────────
// Voice Input State Machine
// ─────────────────────────────────

export type VoiceInputState =
  | 'IDLE'
  | 'CONFIRMING'
  | 'LAUNCHING'
  | 'SUGGESTIONS';

// ─────────────────────────────────
// Living Storybook Sub-States
// ─────────────────────────────────

export type StoryBookSubState =
  | 'NARRATING'
  | 'SCENE_TRANSITIONING'
  | 'IMAGE_LOADING'
  | 'PAUSED'
  | 'INTERRUPTION'
  | 'RESEARCH'
  | 'CHOICE'
  | 'WIND_DOWN'
  | 'CONCLUDING';

// ─────────────────────────────────
// WebSocket Message Types (Spec §README Protocol)
// ─────────────────────────────────

export type WordEmotion =
  | 'scary'
  | 'happy'
  | 'whisper'
  | 'loud'
  | 'wonder'
  | 'fact'
  | 'action'
  | 'emphasis'
  | 'quoted'
  | null;

export type AmbientScene =
  | 'forest'
  | 'ocean'
  | 'space'
  | 'castle'
  | 'underwater'
  | 'cave'
  | 'village'
  | 'night';

export interface StoryChoiceOption {
  label: string;
  description: string;
  image_prompt?: string;
  story_direction?: string;
}

// Incoming server messages
export interface WsThinkingMessage     { type: 'thinking' }
export interface WsToolCallMessage     { type: 'tool_call'; name: string }
export interface WsToolResultMessage   { type: 'tool_result'; name: string }
export interface WsTranscriptionMessage {
  type: 'transcription';
  text: string;
  partial?: boolean;
}
export interface WsUserTranscriptionMessage {
  type: "user_transcription";
  text: string;
}
export interface WsTurnCompleteMessage { type: 'turn_complete' }
export interface WsInterruptedMessage  { type: 'interrupted' }
export interface WsSessionResumptionMessage {
  type: 'session_resumption';
  token: string;
}
export interface WsIllustrationMessage {
  type: "illustration";
  data?: string; // base64
  url?: string; // R2 public URL
  alt: string;
  segment_index: number;
  total_segments: number;
}
export interface WsAccessibilityTextMessage {
  type: "accessibility_text";
  text: string;
  segment_index: number;
  total_segments: number;
}
export interface WsErrorMessage {
  type: "error";
  message: string;
}
export interface QuizQuestion {
  question: string;
  options: string[]; // exactly 3 options
  answer_idx: number;
  hint: string;
}
export interface WsStoryChoicesMessage {
  type: "story_choices";
  choices: StoryChoiceOption[];
}
export interface WsQuizDataMessage {
  type: "quiz_data";
  questions: QuizQuestion[];
}
export interface WsSubscriptionInfoMessage {
  type: "subscription_info";
  tier: string;
  status: string;
  audio_mode_allowed: boolean;
  max_illustrations_per_story: number;
  stories_used_today: number;
  max_stories_per_day: number;
  trial_end: string | null;
  days_left: number | null;
  is_active: boolean;
}
export interface WsSubscriptionExpiredMessage {
  type: "subscription_expired";
}
export interface WsLimitReachedMessage {
  type: "limit_reached";
  limit_type: "stories" | "illustrations";
  message: string;
}
export interface WsStoryIdMessage {
  type: "story_id";
  story_id: string;
}

export interface QuizProgressEntry {
  question_idx: number;
  selected_idx: number;
  is_correct: boolean;
  revealed: boolean;
  answered_at: string | null;
}

export type WsServerMessage =
  | WsThinkingMessage
  | WsToolCallMessage
  | WsToolResultMessage
  | WsTranscriptionMessage
  | WsUserTranscriptionMessage
  | WsTurnCompleteMessage
  | WsInterruptedMessage
  | WsSessionResumptionMessage
  | WsIllustrationMessage
  | WsAccessibilityTextMessage
  | WsErrorMessage
  | WsStoryChoicesMessage
  | WsQuizDataMessage
  | WsSubscriptionInfoMessage
  | WsSubscriptionExpiredMessage
  | WsLimitReachedMessage
  | WsStoryIdMessage;

// Outgoing client messages
export interface WsTextMessage {
  type: "text";
  text: string;
}
export interface WsProfileMessage {
  type: "profile";
  is_resume?: boolean;
  /** Story topic for fresh sessions — backend uses it to skip the greeting loop. */
  pending_topic?: string;
  profile: {
    name: string;
    age: number;
    interests: string[];
    accessibility: AccessibilitySettings;
  };
}
export type WsClientMessage = WsTextMessage | WsProfileMessage;

// ─────────────────────────────────
// Story Chapter / Slide Tracking
// ─────────────────────────────────

/** Marks the start of a story chapter in the flat slides array. */
export interface ChapterData {
  startSlideIdx: number;
  illustrationUrl: string | null;
}

// ─────────────────────────────────
// Story Session
// ─────────────────────────────────

export interface StoryWord {
  text: string;
  emotion: WordEmotion;
}

export interface RecentStory {
  id: string;
  title: string;
  summary: string;
  thumbnailBase64?: string;
  thumbnailUrl?: string; // R2 API
  themes: string[];
  factsCount: number;
  completedAt: string; // ISO date string
}

// ─────────────────────────────────
// Research Result
// ─────────────────────────────────

export interface ResearchResult {
  fact: string;
  fact_narration: string;
  subject_description: string;
  source?: string;
  confidence: number;
}

// ─────────────────────────────────
// Companion States  (maps to Rive states — TODO Rive)
// ─────────────────────────────────

export type CompanionState =
  | "idle_home"
  | "listening_eager"
  | "listening_active"
  | "listening_delighted"
  | "thinking"
  | "excited"
  | "casting_spell"
  | "confused"
  | "sleepy"
  | "story_idle"
  | "story_scared"
  | "story_happy"
  | "story_wonder"
  | "story_curious"
  | "story_laughing"
  | "story_sleepy";

