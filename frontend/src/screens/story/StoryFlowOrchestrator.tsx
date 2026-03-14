import { useEffect, useState, useRef } from "react";
import { matchPath, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useSession } from "../../context/SessionContext";
import { useApp } from "../../context/AppContext";
import { useAuth } from "../../context/AuthContext";
import { getStoryDetails } from "../../lib/api";
import { pickRenderableMediaUrl } from "../../lib/media";
import VoiceInputScreen from "./VoiceInputScreen";
import StoryTransitionScreen from "./StoryTransitionScreen";
import LivingStorybookScreen from "./LivingStorybookScreen";
import StoryCompletionScreen from "./StoryCompletionScreen";
import type { AppScreen } from "../../types";

interface StoryFlowOrchestratorProps {
  screen: AppScreen;
  currentStoryTopic: string;
  setCurrentStoryTopic: (topic: string) => void;
  setScreen: (screen: AppScreen) => void;
  setIsReplaySession: (val: boolean) => void;
  replaySource: "home" | "library" | null;
  setReplaySource: (source: "home" | "library" | null) => void;
  setActiveStoryRouteId: (id: string | null) => void;
  setLibrarySlideDirection: (dir: "left" | "right") => void;
  performCurtainTransition: (target: AppScreen, delayMs?: number) => void;
}

export default function StoryFlowOrchestrator({
  screen,
  currentStoryTopic,
  setCurrentStoryTopic,
  setScreen,
  setIsReplaySession,
  replaySource,
  setReplaySource,
  setActiveStoryRouteId,
  setLibrarySlideDirection,
  performCurtainTransition,
}: StoryFlowOrchestratorProps) {
  const { startSession, endSession, sessionStatus, sessionError, isConnected } = useSession();
  const {
    isReplaySession,
    setStorySegments,
    setStoryChoices,
    setQuizQuestions,
    setCurrentResearchFact,
    setCurrentIllustrationUrl,
    setStoryIllustrations,
    setStoryChapters,
    setSavedQuizProgress,
  } = useApp();
  const { userId } = useAuth();
  const location = useLocation();
  const [storyTopic, setStoryTopic] = useState("");
  const [showDisconnectError, setShowDisconnectError] = useState(false);
  const [storyContentStarted, setStoryContentStarted] = useState(false);

  const displayError = showDisconnectError || !!sessionError;

  // Track previous connection state to detect drops
  const prevConnectedRef = useRef(isConnected);

  useEffect(() => {
    // If we transition from connected -> disconnected while in an active story
    // screen (and it's not a replay), it means the connection dropped unexpectedly.
    if (
      prevConnectedRef.current &&
      !isConnected &&
      sessionStatus !== "IDLE" &&
      !isReplaySession &&
      !storyContentStarted &&
      (screen === "STORY_TRANSITION" || screen === "LIVING_STORYBOOK")
    ) {
      setShowDisconnectError(true);
    }
    prevConnectedRef.current = isConnected;
  }, [isConnected, sessionStatus, screen, isReplaySession]);

  useEffect(() => {
    if (sessionStatus === "ACTIVE" && screen === "VOICE_INPUT") {
      setScreen("STORY_TRANSITION");
    }
  }, [sessionStatus, screen, setScreen]);

  // ── Deep-link / refresh hydration ──────────────────────────────────────────
  // When the URL is /story/:id (not "live") and no WS session is active, fetch
  // story data from the API so the user can view a previously generated story.
  // This replaces the old useRouteScreenSync hydration which couldn't access
  // SessionContext (it lives outside SessionProvider).
  // Tracks the storyId currently being fetched. Set synchronously (before await)
  // so a second effect run for the same id is a no-op — prevents double-fetch on
  // dep changes that arrive before the first fetch completes (e.g. sessionStatus
  // or location settling after initial navigation). Cleared only on error so the
  // user can retry; on success the guard stays set for the lifetime of this mount.
  const fetchingForIdRef = useRef<string | null>(null);

  useEffect(() => {
    const storyMatch = matchPath("/story/:storyId", location.pathname);
    const routeStoryId = storyMatch?.params.storyId ? decodeURIComponent(storyMatch.params.storyId) : null;
    if (!routeStoryId || routeStoryId === "live" || !userId) return;

    // Live session — story data arrives via WebSocket, not API.
    if (sessionStatus !== "IDLE") return;

    // Already fetching for this storyId — skip duplicate run.
    if (fetchingForIdRef.current === routeStoryId) return;
    fetchingForIdRef.current = routeStoryId;

    // Clear stale quiz progress from any previously viewed story immediately
    // so LivingStorybookScreen initialises with a clean slate.
    setSavedQuizProgress([]);

    let cancelled = false;
    const hydrate = async () => {
      try {
        const details = await getStoryDetails(userId, routeStoryId);
        if (cancelled) return;
        setStorySegments(details.segments);
        setStoryChoices(details.choices.length > 0 ? details.choices : null);
        setQuizQuestions(details.quiz.length > 0 ? details.quiz : null);
        setCurrentResearchFact(details.research?.facts?.[0] ?? details.segments[0] ?? null);
        setCurrentIllustrationUrl(pickRenderableMediaUrl(details.illustrations?.[0], details.thumbnailUrl));
        setCurrentStoryTopic(details.title);
        setStoryIllustrations(details.illustrations ?? []);
        setStoryChapters(details.chapters ?? []);
        setSavedQuizProgress(details.quizProgress ?? []);
        setIsReplaySession(true);
      } catch (err) {
        console.error("Failed to hydrate story from route", err);
        if (!cancelled) {
          fetchingForIdRef.current = null; // allow retry on error
          // Must call setScreen("HOME") — not just navigate("/").
          // navigate("/") alone leaves screen === "LIVING_STORYBOOK", so
          // useRouteScreenSync immediately pushes back to /story/:id → re-fires hydrate → infinite loop.
          setScreen("HOME");
          setActiveStoryRouteId(null);
        }
      }
    };

    hydrate();
    return () => {
      cancelled = true;
      fetchingForIdRef.current = null; // allow re-hydration if location genuinely changes
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, userId, sessionStatus]);

  const handleStoryLaunch = (topic: string, mode: "audio" | "text" = "audio") => {
    setStoryContentStarted(false);
    setSavedQuizProgress([]);
    setStoryTopic(topic);
    setCurrentStoryTopic(topic);
    setActiveStoryRouteId("live");
    setIsReplaySession(false);
    setReplaySource(null);
    startSession(topic, mode);
  };

  const handleStoryEnd = (wasReplay?: boolean) => {
    setStoryContentStarted(false);
    endSession();
    setActiveStoryRouteId(null);
    if (wasReplay) {
      if (replaySource === "home") {
        setScreen("HOME");
      } else {
        setLibrarySlideDirection("left");
        setScreen("LIBRARY");
      }
    } else {
      setScreen("STORY_COMPLETION");
    }
    setReplaySource(null);
  };

  const handleVoiceInputBack = () => {
    endSession();
    setActiveStoryRouteId(null);
    setIsReplaySession(false);
    setReplaySource(null);
    setCurrentStoryTopic("");
    setScreen("HOME");
  };

  const handleAnotherStory = () => {
    endSession();
    setActiveStoryRouteId(null);
    setIsReplaySession(false);
    setReplaySource(null);
    setCurrentStoryTopic("");
    setScreen("VOICE_INPUT");
  };
  const handleSleep = () => performCurtainTransition("HOME", 3000);

  const handleDisconnectHome = () => {
    setShowDisconnectError(false);
    endSession();
    setActiveStoryRouteId(null);
    setIsReplaySession(false);
    setReplaySource(null);
    setCurrentStoryTopic("");
    setScreen("HOME");
  };

  return (
    <>
      {screen === "VOICE_INPUT" && (
        <motion.div
          key="voice"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          style={{ position: "fixed", inset: 0 }}
        >
          <VoiceInputScreen onLaunch={handleStoryLaunch} onBack={handleVoiceInputBack} />
        </motion.div>
      )}

      {screen === "STORY_TRANSITION" && (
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
          <LivingStorybookScreen topic={storyTopic || currentStoryTopic} onStoryEnd={handleStoryEnd} onFirstContent={() => setStoryContentStarted(true)} />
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

      {/* Disconnect / Error Overlay */}
      <AnimatePresence>
        {displayError && (
          <motion.div
            key="disconnect-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 100, // Above everything
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 28px",
            }}
          >
            <motion.div
              initial={{ scale: 0.88, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.05 }}
              style={{
                background: "var(--wt-bg-surface)",
                border: "1px solid rgba(255,248,240,0.1)",
                borderRadius: "var(--wt-radius-lg)",
                boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
                padding: "36px 28px 28px",
                maxWidth: 340,
                width: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 16,
                textAlign: "center",
              }}
            >
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                style={{ fontSize: 52, lineHeight: 1, filter: "drop-shadow(0 0 16px rgba(255,209,102,0.4))" }}
              >
                🪄
              </motion.div>

              <h2
                style={{
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 20,
                  fontWeight: 600,
                  color: "var(--wt-text-primary)",
                  margin: 0,
                  lineHeight: 1.3,
                }}
              >
                Oops! The Magic Wand Slipped!
              </h2>

              <p
                style={{
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 15,
                  color: "var(--wt-text-muted)",
                  margin: 0,
                  lineHeight: 1.6,
                }}
              >
                We lost our connection to the story realm. Let's go back home and try casting the spell again!
              </p>

              <div
                style={{
                  width: 48,
                  height: 1.5,
                  borderRadius: 2,
                  background: "linear-gradient(90deg, transparent, rgba(255,209,102,0.4), transparent)",
                }}
              />

              <button
                onClick={handleDisconnectHome}
                style={{
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 16,
                  fontWeight: 700,
                  color: "var(--wt-text-on-accent)",
                  background: "var(--wt-accent-gold)",
                  border: "none",
                  borderRadius: "var(--wt-radius-lg)",
                  padding: "14px 32px",
                  cursor: "pointer",
                  boxShadow: "var(--wt-glow-gold)",
                  width: "100%",
                  letterSpacing: "0.03em",
                }}
              >
                Go to Home
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
