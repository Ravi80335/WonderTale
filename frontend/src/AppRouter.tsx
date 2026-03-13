import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from './context/AppContext';
import heroIllustration from './assets/hero-illustration.jpg';
import { WELCOME_BG_POSITION } from './screens/onboarding/OnboardingFlow';
import CurtainTransition from "./components/CurtainTransition";
import { SessionProvider } from "./context/SessionContext";
import { useRouteScreenSync } from "./hooks/useRouteScreenSync";
import OnboardingFlow from './screens/onboarding/OnboardingFlow';
import HomeScreen from './screens/HomeScreen';
import StoryLibrary from './screens/StoryLibrary';
import ParentGate from './screens/ParentGate';
import ParentDashboard from './screens/ParentDashboard';
import SubscriptionScreen from './screens/SubscriptionScreen';
import StoryFlowOrchestrator from "./screens/story/StoryFlowOrchestrator";

export default function AppRouter() {
  const {
    screen,
    setScreen,
    currentStoryTopic,
    setCurrentStoryTopic,
    performCurtainTransition,
    librarySlideDirection,
    setLibrarySlideDirection,
    setIsReplaySession,
    replaySource,
    setReplaySource,
    setActiveStoryRouteId,
  } = useApp();
  const [heroBgPos, setHeroBgPos] = useState(WELCOME_BG_POSITION);
  const [heroBgViewportHeight, setHeroBgViewportHeight] = useState<number | null>(null);

  const isHeroBgVisible = screen === "ONBOARDING";

  useRouteScreenSync(screen);

  const handleParentPass = () => setScreen("PARENT_DASHBOARD");

  useEffect(() => {
    if (!isHeroBgVisible) return;

    const getViewportHeight = () => Math.round(window.visualViewport?.height ?? window.innerHeight);

    const isEditableFocused = () => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return false;
      const tag = active.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || active.isContentEditable;
    };

    const syncHeight = () => {
      const nextHeight = getViewportHeight();
      setHeroBgViewportHeight((prev) => {
        if (prev === null) return nextHeight;
        if (isEditableFocused() && nextHeight < prev) return prev;
        return nextHeight;
      });
    };

    syncHeight();

    window.addEventListener("resize", syncHeight);
    window.visualViewport?.addEventListener("resize", syncHeight);

    return () => {
      window.removeEventListener("resize", syncHeight);
      window.visualViewport?.removeEventListener("resize", syncHeight);
    };
  }, [isHeroBgVisible]);

  return (
    <div style={{ position: "relative", minHeight: "100vh", background: "var(--wt-bg-primary)" }}>
      <AnimatePresence>
        {isHeroBgVisible && (
          <motion.div
            key="hero-bg"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: heroBgViewportHeight ? `${heroBgViewportHeight}px` : "100vh",
              zIndex: 0,
              backgroundImage: `url(${heroIllustration})`,
              backgroundSize: "cover",
              backgroundPosition: heroBgPos,
              transition: "background-position 1.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
              willChange: "background-position",
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {screen === "ONBOARDING" && (
          <motion.div
            key="onboarding"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: heroBgViewportHeight ? `${heroBgViewportHeight}px` : "100vh",
              zIndex: 1,
            }}
          >
            <OnboardingFlow onBgChange={setHeroBgPos} />
          </motion.div>
        )}
      </AnimatePresence>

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

        {screen === "SUBSCRIPTION" && (
          <motion.div
            key="subscription"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            style={{ position: "fixed", inset: 0 }}
          >
            <SubscriptionScreen />
          </motion.div>
        )}

        {(screen === "VOICE_INPUT" || screen === "STORY_TRANSITION" || screen === "LIVING_STORYBOOK" || screen === "STORY_COMPLETION") && (
          <SessionProvider>
            <StoryFlowOrchestrator
              screen={screen}
              currentStoryTopic={currentStoryTopic}
              setCurrentStoryTopic={setCurrentStoryTopic}
              setScreen={setScreen}
              setIsReplaySession={setIsReplaySession}
              replaySource={replaySource}
              setReplaySource={setReplaySource}
              setActiveStoryRouteId={setActiveStoryRouteId}
              setLibrarySlideDirection={setLibrarySlideDirection}
              performCurtainTransition={performCurtainTransition}
            />
          </SessionProvider>
        )}
      </AnimatePresence>

      <CurtainTransition />
    </div>
  );
}
