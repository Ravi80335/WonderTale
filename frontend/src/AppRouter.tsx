import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { App as CapApp } from '@capacitor/app';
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
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const isHeroBgVisible = screen === "ONBOARDING";

  useRouteScreenSync(screen);

  // Android hardware back button — always confirm exit (app uses custom screen
  // state routing, so browser history entries don't map reliably to app screens).
  useEffect(() => {
    const listener = CapApp.addListener('backButton', () => {
      setShowExitConfirm((prev) => !prev);
    });
    return () => { listener.then((h) => h.remove()); };
  }, []);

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

      {/* Android back-button exit confirmation */}
      <AnimatePresence>
        {showExitConfirm && (
          <motion.div
            key="exit-confirm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              position: "fixed", inset: 0, zIndex: 200,
              display: "flex", alignItems: "center", justifyContent: "center",
              padding: "0 28px",
              background: "rgba(10,4,26,0.6)",
              backdropFilter: "blur(4px)",
            }}
            onClick={() => setShowExitConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.88, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.88, y: 20, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "var(--wt-bg-surface)",
                border: "1px solid rgba(255,248,240,0.1)",
                borderRadius: "var(--wt-radius-lg)",
                boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                padding: "28px 24px 24px",
                maxWidth: 300, width: "100%",
                display: "flex", flexDirection: "column", alignItems: "center", gap: 16,
                textAlign: "center",
              }}
            >
              <p style={{ fontFamily: "var(--wt-font-primary)", fontSize: 17, fontWeight: 600, color: "var(--wt-text-primary)", margin: 0, lineHeight: 1.4 }}>
                Leave WonderTale?
              </p>
              <p style={{ fontFamily: "var(--wt-font-primary)", fontSize: 14, color: "var(--wt-text-muted)", margin: 0, lineHeight: 1.5 }}>
                Your stories are saved and ready when you come back!
              </p>
              <div style={{ display: "flex", gap: 10, width: "100%" }}>
                <button
                  onClick={() => setShowExitConfirm(false)}
                  style={{
                    flex: 1, fontFamily: "var(--wt-font-primary)", fontSize: 15, fontWeight: 600,
                    color: "var(--wt-text-primary)", background: "rgba(255,248,240,0.08)",
                    border: "1px solid rgba(255,248,240,0.12)", borderRadius: "var(--wt-radius-md)",
                    padding: "12px 0", cursor: "pointer",
                  }}
                >
                  Stay
                </button>
                <button
                  onClick={() => CapApp.exitApp()}
                  style={{
                    flex: 1, fontFamily: "var(--wt-font-primary)", fontSize: 15, fontWeight: 700,
                    color: "var(--wt-text-on-accent)", background: "var(--wt-accent-gold)",
                    border: "none", borderRadius: "var(--wt-radius-md)",
                    padding: "12px 0", cursor: "pointer",
                    boxShadow: "var(--wt-glow-gold)",
                  }}
                >
                  Exit
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
