import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';
import type { AppScreen, ChildProfile, RecentStory, StoryBookSubState, StoryChoiceOption, QuizQuestion } from '../types';
import {
  loadProfile,
  saveProfile,
  loadStories,
  saveStory,
  hasOnboarded,
  markOnboarded,
  DEFAULT_PROFILE,
} from '../lib/storage';

// ─────────────────────────────────
// Context Shape
// ─────────────────────────────────

interface AppContextValue {
  // Navigation
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;

  // Onboarding
  isFirstLaunch: boolean;
  completeOnboarding: () => void;
  triggerCurtain: boolean;

  // Child Profile
  profile: ChildProfile;
  updateProfile: (partial: Partial<ChildProfile>) => void;

  // Accessibility (shorthand applied to <html> classes)
  applyAccessibilityClasses: () => void;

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

  // Recent Stories (library)
  recentStories: RecentStory[];
  addStory: (story: RecentStory) => void;
}

// ─────────────────────────────────
// Context
// ─────────────────────────────────

const AppContext = createContext<AppContextValue | null>(null);

// ─────────────────────────────────
// Provider
// ─────────────────────────────────

export function AppProvider({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<AppScreen>('SPLASH');
  const [isFirstLaunch] = useState<boolean>(!hasOnboarded());
  const [profile, setProfile] = useState<ChildProfile>(loadProfile() ?? DEFAULT_PROFILE);
  const [currentStoryTopic, setCurrentStoryTopic] = useState('');
  const [currentIllustrationUrl, setCurrentIllustrationUrl] = useState<string | null>(null);
  const [storyBookState, setStoryBookState] = useState<StoryBookSubState>('NARRATING');
  const [currentResearchFact, setCurrentResearchFact] = useState<string | null>(null);
  const [storySegments, setStorySegments] = useState<string[]>([]);
  const [storyChoices, setStoryChoices] = useState<StoryChoiceOption[] | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[] | null>(null);
  const [recentStories, setRecentStories] = useState<RecentStory[]>(loadStories());
  const [triggerCurtain, setTriggerCurtain] = useState(false);

  console.log("screen: ", screen);

  // Sync accessibility classes to <html> on profile change
  const applyAccessibilityClasses = useCallback(() => {
    const html = document.documentElement;
    if (profile.accessibility.dyslexiaMode) {
      html.classList.add('dyslexia-mode');
    } else {
      html.classList.remove('dyslexia-mode');
    }
  }, [profile.accessibility.dyslexiaMode]);

  useEffect(() => {
    applyAccessibilityClasses();
  }, [applyAccessibilityClasses]);

  const updateProfile = useCallback((partial: Partial<ChildProfile>) => {
    setProfile((prev) => {
      const updated = { ...prev, ...partial };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const completeOnboarding = useCallback(() => {
    markOnboarded();
    setTriggerCurtain(true);
    // The actual setScreen('HOME') is now handled by the CurtainTransition in App.tsx
    // after the doors close part-way through the animation.
  }, []);

  const addStory = useCallback((story: RecentStory) => {
    saveStory(story);
    setRecentStories(loadStories());
  }, []);

  return (
    <AppContext.Provider
      value={{
        screen,
        setScreen,
        isFirstLaunch,
        completeOnboarding,
        triggerCurtain,
        profile,
        updateProfile,
        applyAccessibilityClasses,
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
        recentStories,
        addStory,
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
