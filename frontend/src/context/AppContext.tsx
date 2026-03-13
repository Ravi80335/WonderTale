import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';
import type { AppScreen, RecentStory, StoryBookSubState, StoryChoiceOption, QuizQuestion, QuizProgressEntry } from "../types";
import type { Suggestion } from "../screens/home/types";
import { hasOnboarded, markOnboarded } from "../lib/storage";
import { listStories } from "../lib/api";
import { fetchSuggestions } from "../lib/suggestionsApi";
import { useAuth } from "./AuthContext";

// ─────────────────────────────────
// Context Shape
// ─────────────────────────────────

interface AppContextValue {
  // Navigation
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;

  // Onboarding & Transitions
  isFirstLaunch: boolean;
  completeOnboarding: (target?: AppScreen) => void;
  triggerCurtain: boolean;
  curtainTarget: AppScreen | null;
  performCurtainTransition: (target: AppScreen, delayMs?: number) => void;
  resetCurtain: () => void;
  curtainDelay: number;
  setCurtainDelay: (delay: number) => void;

  // Story Session
  currentStoryTopic: string;
  setCurrentStoryTopic: (topic: string) => void;
  currentIllustrationUrl: string | null;
  setCurrentIllustrationUrl: (url: string | null) => void;
  storyBookState: StoryBookSubState;
  setStoryBookState: (state: StoryBookSubState) => void;
  // Latest research fact received from backend (for DiscoverPanel)
  currentResearchFact: string | null;
  setCurrentResearchFact: (fact: string | null) => void;
  // All story segments accumulated from accessibility_text messages
  storySegments: string[];
  setStorySegments: (segments: string[] | ((prev: string[]) => string[])) => void;
  // AI-generated story continuation choices (story_choices message)
  storyChoices: StoryChoiceOption[] | null;
  setStoryChoices: (choices: StoryChoiceOption[] | null) => void;
  // Quiz questions for Discover panel (quiz_data message)
  quizQuestions: QuizQuestion[] | null;
  setQuizQuestions: (questions: QuizQuestion[] | null) => void;

  /** Dynamic suggestions fetched once from the scheduler API (empty until loaded). */
  suggestions: Suggestion[];

  recentStories: RecentStory[];
  updateStories: (stories: RecentStory[]) => void;
  librarySlideDirection: "left" | "right";
  setLibrarySlideDirection: (dir: "left" | "right") => void;
  isReplaySession: boolean;
  setIsReplaySession: (val: boolean) => void;
  replaySource: "home" | "library" | null;
  setReplaySource: (source: "home" | "library" | null) => void;
  activeStoryRouteId: string | null;
  setActiveStoryRouteId: (id: string | null) => void;
  /** Flat array of illustration URLs indexed by segment (empty strings for unsaved slots) */
  storyIllustrations: string[];
  setStoryIllustrations: (illustrations: string[]) => void;
  /** Explicit chapter boundaries from DB — each entry is {chapterIndex, startSegmentIndex} */
  storyChapters: { chapterIndex: number; startSegmentIndex: number }[];
  setStoryChapters: (chapters: { chapterIndex: number; startSegmentIndex: number }[]) => void;
  /** Quiz progress loaded by replay callers — consumed once by LivingStorybookScreen. */
  savedQuizProgress: QuizProgressEntry[];
  setSavedQuizProgress: (entries: QuizProgressEntry[]) => void;
}

// ─────────────────────────────────
// Context
// ─────────────────────────────────

const AppContext = createContext<AppContextValue | null>(null);

// ─────────────────────────────────
// Provider
// ─────────────────────────────────

export function AppProvider({ children }: { children: ReactNode }) {
  const [isFirstLaunch] = useState<boolean>(!hasOnboarded());
  const { userId, isReady } = useAuth();
  const [screen, setScreen] = useState<AppScreen>(() => (!userId || isFirstLaunch ? "ONBOARDING" : "HOME"));
  const [currentStoryTopic, setCurrentStoryTopic] = useState("");
  const [currentIllustrationUrl, setCurrentIllustrationUrl] = useState<string | null>(null);
  const [storyBookState, setStoryBookState] = useState<StoryBookSubState>("NARRATING");
  const [currentResearchFact, setCurrentResearchFact] = useState<string | null>(null);
  const [storySegments, setStorySegments] = useState<string[]>([]);
  const [storyChoices, setStoryChoices] = useState<StoryChoiceOption[] | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[] | null>(null);
  const [recentStories, setRecentStories] = useState<RecentStory[]>([]);
  const [triggerCurtain, setTriggerCurtain] = useState(false);
  const [curtainTarget, setCurtainTarget] = useState<AppScreen | null>(null);
  const [librarySlideDirection, setLibrarySlideDirection] = useState<"left" | "right">("right");
  const [isReplaySession, setIsReplaySession] = useState(false);
  const [replaySource, setReplaySource] = useState<"home" | "library" | null>(null);
  const [activeStoryRouteId, setActiveStoryRouteId] = useState<string | null>(null);
  const [curtainDelay, setCurtainDelay] = useState(400);
  const [storyIllustrations, setStoryIllustrations] = useState<string[]>([]);
  const [storyChapters, setStoryChapters] = useState<{ chapterIndex: number; startSegmentIndex: number }[]>([]);
  const [savedQuizProgress, setSavedQuizProgress] = useState<QuizProgressEntry[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  // Fetch suggestions only after profile is confirmed (getProfile resolved)
  useEffect(() => {
    if (!isReady || !userId) return;
    fetchSuggestions().then((s) => { if (s.length > 0) setSuggestions(s); }).catch(() => {});
  }, [isReady, userId]);

  useEffect(() => {
    if (!userId || isFirstLaunch) return;
    const initData = async () => {
      try {
        const apiStories = await listStories(userId);
        if (apiStories && apiStories.length > 0) setRecentStories(apiStories);
      } catch (err) {
        console.error("Failed to load initial data from API", err);
      }
    };
    initData();
  }, [userId, isFirstLaunch]);

  const performCurtainTransition = useCallback((target: AppScreen, delayMs = 400) => {
    setCurtainTarget(target);
    setCurtainDelay(delayMs);
    setTriggerCurtain(true);
  }, []);

  const resetCurtain = useCallback(() => {
    setTriggerCurtain(false);
    setCurtainTarget(null);
    setCurtainDelay(400);
  }, []);

  const completeOnboarding = useCallback((target: AppScreen = "HOME") => {
    markOnboarded();
    performCurtainTransition(target);
  }, [performCurtainTransition]);

  const updateStories = useCallback((stories: RecentStory[]) => {
    setRecentStories(stories);
  }, []);

  return (
    <AppContext.Provider
      value={{
        screen,
        setScreen,
        isFirstLaunch,
        completeOnboarding,
        triggerCurtain,
        curtainTarget,
        curtainDelay,
        setCurtainDelay,
        performCurtainTransition,
        resetCurtain,
        currentStoryTopic,
        setCurrentStoryTopic,
        currentIllustrationUrl,
        setCurrentIllustrationUrl,
        storyBookState,
        setStoryBookState,
        currentResearchFact,
        setCurrentResearchFact,
        storySegments,
        setStorySegments,
        storyChoices,
        setStoryChoices,
        quizQuestions,
        setQuizQuestions,
        suggestions,
        recentStories,
        updateStories,
        librarySlideDirection,
        setLibrarySlideDirection,
        isReplaySession,
        setIsReplaySession,
        replaySource,
        setReplaySource,
        activeStoryRouteId,
        setActiveStoryRouteId,
        storyIllustrations,
        setStoryIllustrations,
        storyChapters,
        setStoryChapters,
        savedQuizProgress,
        setSavedQuizProgress,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

// ─────────────────────────────────
// Hook
// ─────────────────────────────────

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
