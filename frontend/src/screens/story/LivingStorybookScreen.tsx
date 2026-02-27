// screens/story/LivingStorybookScreen.tsx — Spec §5.2 + §6 (Core Experience)
// Layer stack: z1 Illustration → z5 Particles → z10 TextPanel → z12 Progress
//              → z20 Companion → z30 Controls → z40 Interruption → z50 Choice/Discover
//
// Visual layers are extracted to components/story/* — this file owns session
// lifecycle, WebSocket message handling, and state coordination only.

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import AmbientParticles from "../../components/AmbientParticles";
import CompanionPlaceholder from "../../components/CompanionPlaceholder";
import ChoiceOverlay from "../../components/story/ChoiceOverlay";
import InterruptionOverlay from "../../components/story/InterruptionOverlay";
import StoryCrystal from "../../components/story/StoryCrystal";
import StoryIllustrationLayer from "../../components/story/StoryIllustrationLayer";
import StoryTextPanel from "../../components/story/StoryTextPanel";
import StoryControlsBar from "../../components/story/StoryControlsBar";
import DiscoverPanel from "../../components/story/DiscoverPanel";
import { useApp } from "../../context/AppContext";
import { useWebSocket } from "../../hooks/useWebSocket";
import { useAudioCapture } from "../../hooks/useAudioCapture";
import { useAudioPlayback } from "../../hooks/useAudioPlayback";
import type { WordEmotion, AmbientScene, WsServerMessage } from "../../types";

// ── Types ─────────────────────────────────────────────────────────────────────

interface StoryWord {
  text: string;
  emotion: WordEmotion;
}

interface Props {
  topic: string;
  onStoryEnd: () => void;
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function LivingStorybookScreen({ topic, onStoryEnd }: Props) {
  const {
    currentIllustrationUrl,
    setCurrentIllustrationUrl,
    setStoryBookState,
    currentResearchFact,
    setCurrentResearchFact,
    storySegments,
    setStorySegments,
    storyChoices,
    setStoryChoices,
    quizQuestions,
    setQuizQuestions,
    profile,
  } = useApp();

  const [displayedWords, setDisplayedWords] = useState<StoryWord[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [showChoice, setShowChoice] = useState(false);
  const [showInterruption, setShowInterruption] = useState(false);
  const [showDiscover, setShowDiscover] = useState(false);
  const [storyDone, setStoryDone] = useState(false);
  const [showEndButton, setShowEndButton] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [wandInvitation, setWandInvitation] = useState(false);
  const [segmentProgress, setSegmentProgress] = useState({ current: 0, total: 1 });

  const pendingWordsRef = useRef<string[]>([]);
  const isPausedRef = useRef(false);
  isPausedRef.current = isPaused;
  const hasContentRef = useRef(false);
  const sessionInitRef = useRef(false);
  const resumeTokenRef = useRef<string | null>(
    sessionStorage.getItem("wondertale_resume_token")
  );

  // ── Audio ───────────────────────────────────────────────────────────────────

  const { enqueueChunk, stop: stopAudio } = useAudioPlayback();
  const { startCapture, stopCapture } = useAudioCapture();

  // ── WebSocket message handler ────────────────────────────────────────────────

  const handleMessage = useCallback(
    (msg: WsServerMessage) => {
      switch (msg.type) {
        case "thinking":
        case "tool_call":
          setImageLoading(true);
          setStoryBookState("IMAGE_LOADING");
          break;

        case "tool_result":
          setImageLoading(false);
          break;

        case "transcription": {
          const text = msg.text?.trim();
          if (!text) break;
          hasContentRef.current = true;
          const words = text.split(/\s+/).filter(Boolean);
          pendingWordsRef.current.push(...words);
          if (!msg.partial) {
            pendingWordsRef.current.push("\n");
          }
          setStoryBookState("NARRATING");
          setImageLoading(false);
          break;
        }

        case "turn_complete":
          setDisplayedWords((prev) => {
            if (pendingWordsRef.current.length === 0) return prev;
            const flush = pendingWordsRef.current
              .filter((w) => w !== "\n")
              .map((w) => ({ text: w, emotion: null as WordEmotion }));
            pendingWordsRef.current = [];
            return [...prev, ...flush];
          });
          if (hasContentRef.current) {
            setStoryDone(true);
          }
          break;

        case "interrupted":
          pendingWordsRef.current = [];
          stopAudio();
          setStoryBookState("NARRATING");
          break;

        case "illustration":
          if (msg.data) {
            setCurrentIllustrationUrl(msg.data);
            setImageLoading(false);
          }
          break;

        case "accessibility_text":
          // Accumulate all segments for the Discover panel
          setStorySegments((prev) => [...prev, msg.text]);
          // First segment also seeds the quick research fact
          if (msg.text && !currentResearchFact) {
            setCurrentResearchFact(msg.text);
          }
          setSegmentProgress({
            current: msg.segment_index ?? 0,
            total: msg.total_segments ?? 1,
          });
          break;

        case "story_choices":
          // Real AI-generated choices — surface the choice overlay automatically
          setStoryChoices(msg.choices);
          setShowChoice(true);
          setIsPaused(true);
          setStoryBookState("CHOICE");
          break;

        case "quiz_data":
          // Store quiz questions for the Discover panel (no overlay)
          setQuizQuestions(msg.questions);
          break;

        case "session_resumption":
          if (msg.token) {
            resumeTokenRef.current = msg.token;
            sessionStorage.setItem("wondertale_resume_token", msg.token);
          }
          break;

        case "error":
          console.error("[WonderTale WS Error]", msg.message);
          setImageLoading(false);
          break;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stopAudio, setCurrentIllustrationUrl, setStoryBookState, setCurrentResearchFact,
     setStorySegments, setStoryChoices, setQuizQuestions, currentResearchFact]
  );

  // ── WebSocket ────────────────────────────────────────────────────────────────

  const { isConnected, connect, disconnect, sendText, sendProfile, sendAudio } =
    useWebSocket({
      onAudioData: enqueueChunk,
      onMessage: handleMessage,
    });

  // ── Session init ─────────────────────────────────────────────────────────────

  useEffect(() => {
    if (sessionInitRef.current) return;
    sessionInitRef.current = true;

    connect(resumeTokenRef.current ?? undefined);

    const profileTimer = setTimeout(() => {
      sendProfile({
        type: "profile",
        profile: {
          name: profile.name,
          age: profile.age,
          interests: profile.interests,
          accessibility: profile.accessibility,
        },
      });
    }, 300);

    const topicTimer = setTimeout(() => {
      const prompt = topic ? `Tell me a story about ${topic}` : "Tell me a story!";
      sendText(prompt);
    }, 700);

    return () => {
      clearTimeout(profileTimer);
      clearTimeout(topicTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentionally run once on mount

  // ── Microphone for barge-in ──────────────────────────────────────────────────

  useEffect(() => {
    if (!isConnected) return;
    let active = true;
    startCapture((chunk) => {
      if (active) sendAudio(chunk);
    }).catch(() => {
      // Microphone unavailable — story continues in listen-only mode
    });
    return () => {
      active = false;
      stopCapture();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected]);

  // ── Cleanup on unmount ───────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      stopCapture();
      stopAudio();
      disconnect();
      sessionInitRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Word drain — renders pending words one-by-one at 120ms intervals ─────────

  useEffect(() => {
    const timer = setInterval(() => {
      if (isPausedRef.current) return;
      const word = pendingWordsRef.current.shift();
      if (!word || word === "\n") return;
      setDisplayedWords((prev) => [...prev, { text: word, emotion: null }]);
    }, 120);
    return () => clearInterval(timer);
  }, []);

  // ── Show end button after storyDone ─────────────────────────────────────────

  useEffect(() => {
    if (!storyDone) return;
    const t = setTimeout(() => setShowEndButton(true), 1800);
    return () => clearTimeout(t);
  }, [storyDone]);

  // ── Wand invitation every 30s ────────────────────────────────────────────────

  useEffect(() => {
    if (isPaused || showInterruption || showChoice) return;
    const t = setInterval(() => {
      setWandInvitation(true);
      setTimeout(() => setWandInvitation(false), 5000);
    }, 30000);
    return () => clearInterval(t);
  }, [isPaused, showInterruption, showChoice]);

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const handleWand = () => {
    setWandInvitation(false);
    setIsPaused(true);
    setShowInterruption(true);
    setStoryBookState("INTERRUPTION");
  };

  const handleDismissInterruption = () => {
    setShowInterruption(false);
    setIsPaused(false);
    setStoryBookState("NARRATING");
    sendText("Continue the story");
  };

  const handleSelectChoice = useCallback(
    (choice: { label: string; description: string }) => {
      setIsPaused(false);
      setShowInterruption(false);
      setShowChoice(false);
      setStoryBookState("NARRATING");
      // Reset story content for the new branch
      setDisplayedWords([]);
      pendingWordsRef.current = [];
      hasContentRef.current = false;
      setStoryDone(false);
      setShowEndButton(false);
      // Clear Discover data — new branch will deliver new segments + quiz
      setStorySegments([]);
      setStoryChoices(null);
      setQuizQuestions(null);
      setCurrentResearchFact(null);
      sendText(choice.label);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sendText, setStoryBookState, setStorySegments, setStoryChoices,
     setQuizQuestions, setCurrentResearchFact]
  );

  // ── Derived ──────────────────────────────────────────────────────────────────

  const ambientTheme: AmbientScene = "forest";
  const overlayActive = showInterruption || showChoice;
  const progressPct =
    segmentProgress.total > 1
      ? Math.min(100, (segmentProgress.current / segmentProgress.total) * 100)
      : Math.min(100, (displayedWords.length / 200) * 100);

  // Real AI choices when available, generic fallbacks otherwise
  const activeChoices = storyChoices ?? [
    { label: "Something surprising", description: "Take the story somewhere unexpected" },
    { label: "A quiet moment", description: "Slow down and explore the world" },
  ];

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--wt-bg-story)", overflow: "hidden" }}>

      {/* z1: Full-bleed illustration */}
      <StoryIllustrationLayer
        illustrationUrl={currentIllustrationUrl}
        dimmed={overlayActive}
      />

      {/* z5: Ambient particles */}
      <AmbientParticles theme={ambientTheme} count={30} />

      {/* z20: Companion Mini — 64px top-right, hides during overlays */}
      <motion.div
        style={{
          position: "fixed",
          top: "calc(16px + env(safe-area-inset-top))",
          right: 16,
          zIndex: "var(--wt-z-companion)" as unknown as number,
        }}
        animate={{ scale: overlayActive ? 0 : 1, opacity: overlayActive ? 0 : 1 }}
        transition={{ duration: 0.2 }}
      >
        <CompanionPlaceholder state="story_idle" size={64} />
      </motion.div>

      {/* z10: Story Text Panel */}
      <StoryTextPanel
        displayedWords={displayedWords}
        progressPct={progressPct}
        isPaused={isPaused}
        showInterruption={showInterruption}
        showChoice={showChoice}
      />

      {/* z30: Controls — Discover | Story Complete | Wand */}
      <StoryControlsBar
        onDiscover={() => {
          setShowDiscover(true);
          setIsPaused(true);
          setStoryBookState("RESEARCH");
        }}
        onWand={handleWand}
        showEndButton={showEndButton}
        onStoryEnd={onStoryEnd}
        wandInvitation={wandInvitation}
      />

      {/* z50: Discover Panel — story recap + real facts + interactive quiz */}
      <AnimatePresence>
        {showDiscover && (
          <DiscoverPanel
            storySegments={storySegments}
            researchFact={currentResearchFact}
            quizQuestions={quizQuestions}
            onDismiss={() => {
              setShowDiscover(false);
              setIsPaused(false);
              setStoryBookState("NARRATING");
            }}
          />
        )}
      </AnimatePresence>

      {/* z50: Choice Overlay — AI story branch cards */}
      <AnimatePresence>
        {showChoice && (
          <ChoiceOverlay
            choices={activeChoices}
            onSelect={(idx) => handleSelectChoice(activeChoices[idx])}
          />
        )}
      </AnimatePresence>

      {/* z40: Interruption Overlay — wand tap, voice + choice cards */}
      <AnimatePresence>
        {showInterruption && (
          <InterruptionOverlay
            onDismiss={handleDismissInterruption}
            choices={activeChoices}
            onSelectChoice={handleSelectChoice}
          />
        )}
      </AnimatePresence>

      {/* Crystalline loading indicator */}
      <AnimatePresence>{imageLoading && <StoryCrystal />}</AnimatePresence>
    </div>
  );
}
