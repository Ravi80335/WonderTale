import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useSession } from "../../context/SessionContext";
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
  const { startSession, endSession, sessionStatus } = useSession();
  const [storyTopic, setStoryTopic] = useState("");

  useEffect(() => {
    if (sessionStatus === "ACTIVE" && screen === "VOICE_INPUT") {
      setScreen("STORY_TRANSITION");
    }
  }, [sessionStatus, screen, setScreen]);

  const handleStoryLaunch = (topic: string, mode: "audio" | "text" = "audio") => {
    setStoryTopic(topic);
    setCurrentStoryTopic(topic);
    setActiveStoryRouteId("live");
    setIsReplaySession(false);
    setReplaySource(null);
    startSession(topic, mode);
  };

  const handleStoryEnd = (wasReplay?: boolean) => {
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
    </>
  );
}
