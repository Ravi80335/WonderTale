// App.tsx — Top-level screen router
// Built per Spec §9.1 App-Level State Machine

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from './context/ThemeContext';

// Persistent hero illustration shared between Splash and Onboarding
import heroIllustration from './assets/hero-illustration.jpg';
import { WELCOME_BG_POSITION } from './screens/onboarding/OnboardingFlow';

// Components
import CurtainTransition from "./components/CurtainTransition";
import SplashScreen from './components/SplashScreen';
import { SessionProvider, useSession } from './context/SessionContext';

// Screens
import OnboardingFlow from './screens/onboarding/OnboardingFlow';
import HomeScreen from './screens/HomeScreen';
import StoryLibrary from './screens/StoryLibrary';
import ParentGate from './screens/ParentGate';
import ParentDashboard from './screens/ParentDashboard';
import VoiceInputScreen from './screens/story/VoiceInputScreen';
import StoryTransitionScreen from "./screens/story/StoryTransitionScreen";
import LivingStorybookScreen from './screens/story/LivingStorybookScreen';
import StoryCompletionScreen from './screens/story/StoryCompletionScreen';


function AppRouter() {
  const {
    screen,
    setScreen,
    isFirstLaunch,
    currentStoryTopic,
    setCurrentStoryTopic,
    performCurtainTransition,
    librarySlideDirection,
    setLibrarySlideDirection,
    setIsReplaySession,
  } = useApp();
  const { userId } = useAuth();
  const { startSession, endSession, sessionStatus } = useSession();
  const [storyTopic, setStoryTopic] = useState("");
  // Tracks the hero background pan position — driven by OnboardingFlow step changes
  const [heroBgPos, setHeroBgPos] = useState(WELCOME_BG_POSITION);

  const isHeroBgVisible = screen === "SPLASH" || screen === "ONBOARDING";

  // SPLASH: transition after 1.5s. Reroute if no active user.
  useEffect(() => {
    if (screen !== "SPLASH") return;
    const t = setTimeout(() => {
      setScreen(!userId || isFirstLaunch ? "ONBOARDING" : "HOME");
    }, 1500);
    return () => clearTimeout(t);
  }, [screen, isFirstLaunch, userId, setScreen]);

  // Once the backend sends its first event, advance from VoiceInputScreen →
  // StoryTransitionScreen. The transition animation covers any remaining latency.
  useEffect(() => {
    if (sessionStatus === "ACTIVE" && screen === "VOICE_INPUT") {
      setScreen("STORY_TRANSITION");
    }
  }, [sessionStatus, screen, setScreen]);

  const handleStoryLaunch = (topic: string, mode: "audio" | "text" = "audio") => {
    setStoryTopic(topic);
    setCurrentStoryTopic(topic);
    setIsReplaySession(false);
    // Connect immediately so the backend starts working while the user still
    // sees the VoiceInputScreen (companion casting-spell animation).
    // Navigation to STORY_TRANSITION happens above when sessionStatus → ACTIVE.
    startSession(topic, mode);
  };

  const handleStoryEnd = (wasReplay?: boolean) => {
    endSession();
    if (wasReplay) {
      setLibrarySlideDirection("left");
      setScreen("LIBRARY");
    } else {
      setScreen("STORY_COMPLETION");
    }
  };
  const handleAnotherStory = () => setScreen("VOICE_INPUT");
  const handleSleep = () => performCurtainTransition("HOME", 2000);
  const handleParentPass = () => setScreen("PARENT_DASHBOARD");

  return (
    <div style={{ position: "relative", minHeight: "100vh", background: "var(--wt-bg-primary)" }}>
      {/* ── Persistent hero background ───────────────────────────────────
           Lives OUTSIDE AnimatePresence so it never fades when the screen
           switches from SPLASH to ONBOARDING. Only fades in/out at the
           edges (entering splash, leaving onboarding for HOME).         */}
      <AnimatePresence>
        {isHeroBgVisible && (
          <motion.div
            key="hero-bg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 0,
              backgroundImage: `url(${heroIllustration})`,
              backgroundSize: "cover",
              backgroundPosition: heroBgPos,
              // CSS transition handles the pan; framer-motion handles opacity only
              transition: "background-position 1.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
              willChange: "background-position",
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Splash + Onboarding content layers ──────────────────────────
           Separate AnimatePresence (default "sync" mode) so splash content
           and onboarding content cross-fade simultaneously — the hero bg
           layer above remains fully opaque throughout.                  */}
      <AnimatePresence>
        {screen === "SPLASH" && (
          <motion.div
            key="splash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            style={{ position: "fixed", inset: 0, zIndex: 1 }}
          >
            <SplashScreen />
          </motion.div>
        )}
        {screen === "ONBOARDING" && (
          <motion.div
            key="onboarding"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{ position: "fixed", inset: 0, zIndex: 1 }}
          >
            <OnboardingFlow onBgChange={setHeroBgPos} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── All screen transitions — sync crossfade (no mode="wait" flash) ── */}
      <AnimatePresence>
        {screen === "HOME" && (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            style={{ position: "fixed", inset: 0 }}
          >
            <HomeScreen />
          </motion.div>
        )}

        {screen === "LIBRARY" && (
          <motion.div
            key="library"
            initial={{ x: librarySlideDirection === "left" ? "-100%" : "100%" }}
            animate={{ x: 0 }}
            exit={{ x: librarySlideDirection === "left" ? "-100%" : "100%" }}
            transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ position: "fixed", inset: 0 }}
          >
            <StoryLibrary />
          </motion.div>
        )}

        {screen === "PARENT_GATE" && (
          <motion.div
            key="parent-gate"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            style={{ position: "fixed", inset: 0 }}
          >
            <HomeScreen />
            <ParentGate onPass={handleParentPass} onBack={() => setScreen("HOME")} />
          </motion.div>
        )}

        {screen === "PARENT_DASHBOARD" && (
          <motion.div
            key="parent-dash"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            style={{ position: "fixed", inset: 0 }}
          >
            <ParentDashboard />
          </motion.div>
        )}

        {screen === "VOICE_INPUT" && (
          <motion.div
            key="voice"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            style={{ position: "fixed", inset: 0 }}
          >
            <VoiceInputScreen onLaunch={handleStoryLaunch} onBack={() => setScreen("HOME")} />
          </motion.div>
        )}

        {screen === "STORY_TRANSITION" && (
          // Full-screen — transition owns its own cinematic sequence
          <motion.div
            key="story-transition"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ position: "fixed", inset: 0 }}
          >
            <StoryTransitionScreen topic={storyTopic || currentStoryTopic} onComplete={() => setScreen("LIVING_STORYBOOK")} />
          </motion.div>
        )}

        {screen === "LIVING_STORYBOOK" && (
          <motion.div
            key="storybook"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            style={{ position: "fixed", inset: 0 }}
          >
            <LivingStorybookScreen topic={storyTopic || currentStoryTopic} onStoryEnd={handleStoryEnd} />
          </motion.div>
        )}

        {screen === "STORY_COMPLETION" && (
          <motion.div
            key="completion"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            style={{ position: "fixed", inset: 0 }}
          >
            <StoryCompletionScreen topic={storyTopic || currentStoryTopic} onAnotherStory={handleAnotherStory} onSleep={handleSleep} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Curtain transition overlay */}
      <CurtainTransition />
    </div>
  );
}

// ── Root app wrapped in provider ──────────────────────────

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppProvider>
          <SessionProvider>
            <AppRouter />
          </SessionProvider>
        </AppProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
