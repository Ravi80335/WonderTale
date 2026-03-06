// screens/story/StoryCompletionScreen.tsx — Spec §7.1: Screen 7
// Uses shared ConstellationCanvas in 'completion' mode for the birth animation
// 5-phase sequence: SKY_FORMING → STAR_BIRTH → STAR_SETTLING → COMPANION_RISES → CONTENT_REVEALS

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import StarField from '../../components/StarField';
import LottiePlayer from "../../components/LottiePlayer";
import ConstellationCanvas from '../../components/ConstellationCanvas';
import { useApp } from '../../context/AppContext';
import type { RecentStory } from '../../types';
import { listStories } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import mascotJoyUrl from "../../assets/lottie/mascot_joy.lottie?url";
import mascotIdleUrl from "../../assets/lottie/mascot_idle.lottie?url";

type CompletionPhase =
  | "SKY_FORMING" // 0–1500ms: sky fades in, existing constellation draws
  | "STAR_BIRTH" // 1500–3800ms: line + star birth animation
  | "COMPANION_RISES" // 3800–5200ms: companion slides up
  | "CONTENT_REVEALS"; // 5200ms+: card + buttons

interface StoryCompletionScreenProps {
  topic: string;
  onAnotherStory: () => void;
  onSleep: () => void;
}

export default function StoryCompletionScreen({ topic, onAnotherStory, onSleep }: StoryCompletionScreenProps) {
  const { recentStories, currentIllustrationUrl, storySegments, quizQuestions, updateStories } = useApp();
  const { userId, profile } = useAuth();
  const [phase, setPhase] = useState<CompletionPhase>("SKY_FORMING");
  const [newStory, setNewStory] = useState<RecentStory | null>(null);
  const [transitionState, setTransitionState] = useState<"IDLE" | "RESTARTING">("IDLE");
  const [mascotJoyDone, setMascotJoyDone] = useState(false);

  // Load newest story from API on mount
  useEffect(() => {
    if (!userId) return;
    listStories(userId)
      .then((apiStories) => {
        if (apiStories.length > 0) {
          setNewStory(apiStories[0]);
          updateStories(apiStories); // Sync the global library state
        } else {
          // Fallback if API fails
          setNewStory({
            id: crypto.randomUUID(),
            title: topic || "A magical adventure",
            summary: `${profile.name} went on an adventure!`,
            themes: profile.interests.slice(0, 2),
            factsCount: 3,
            completedAt: new Date().toISOString(),
          });
        }
      })
      .catch(console.error);

    const t1 = setTimeout(() => setPhase("STAR_BIRTH"), 1500);
    const t2 = setTimeout(() => setPhase("COMPANION_RISES"), 3800);
    const t3 = setTimeout(() => setPhase("CONTENT_REVEALS"), 5200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [userId, profile]); // Added dependencies since profile is used inside the fallback

  // recentStories from context — refreshed after addStory
  const stories = useMemo(() => recentStories, [recentStories]);
  const completionMessage = useMemo(() => {
    const name = profile.name || "friend";
    const hour = new Date().getHours();
    const seed = ((topic || "").length + name.length) % 3;

    if (hour >= 5 && hour < 12) {
      const options = [
        `What a beautiful morning adventure, ${name}!`,
        `You built a wonderful story to start the day, ${name}!`,
        `Your story spark is shining bright this morning, ${name}!`,
      ];
      return options[seed];
    }

    if (hour >= 12 && hour < 17) {
      const options = [`That was an amazing adventure, ${name}!`, `You just created something magical, ${name}!`, `What a fantastic story journey, ${name}!`];
      return options[seed];
    }

    if (hour >= 17 && hour < 21) {
      const options = [
        `What a cozy evening story, ${name}!`,
        `You ended the day with a beautiful adventure, ${name}!`,
        `That was a magical evening tale, ${name}!`,
      ];
      return options[seed];
    }

    const options = [
      `What a dreamy story before rest, ${name}!`,
      `You created a gentle late-night adventure, ${name}!`,
      `That was a lovely story to wind down, ${name}!`,
    ];
    return options[seed];
  }, [profile.name, topic]);
  const estimatedMinutes = useMemo(() => {
    const words = storySegments.join(" ").split(/\s+/).filter(Boolean).length;
    if (words <= 0) return 1;
    // Approximate read/listen pace for child-friendly narration
    return Math.max(1, Math.round(words / 120));
  }, [storySegments]);
  const completionThumb = newStory?.thumbnailUrl ?? newStory?.thumbnailBase64 ?? currentIllustrationUrl ?? null;
  const resolvedFactsCount = (newStory?.factsCount && newStory.factsCount > 0) ? newStory.factsCount : (quizQuestions?.length ?? 0);

  const handleAnotherStory = () => {
    if (transitionState !== "IDLE") return;
    setTransitionState("RESTARTING");
    setTimeout(() => onAnotherStory(), 900);
  };

  const handleSleepMode = () => {
    if (transitionState !== "IDLE") return;
    onSleep(); // Fast trigger: App.tsx handles the curtain overlay
  };

  const constellationReady = phase !== "SKY_FORMING";

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--wt-bg-story)", overflow: "hidden" }}>
      {/* ── Starry sky — fades in during SKY_FORMING ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 2, ease: "easeIn" }}
        style={{ position: "absolute", inset: 0, zIndex: 0 }}
      >
        <StarField count={40} />
      </motion.div>

      {/* ── Constellation Canvas (birth mode) ── */}
      <AnimatePresence>
        {constellationReady && newStory && (
          <motion.div
            key="constellation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            style={{ position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none" }}
          >
            <ConstellationCanvas profile={profile} stories={stories} mode="completion" newStory={newStory} highlightId={newStory.id} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Warm radial glow at new star birth position (top 25%) ── */}
      <AnimatePresence>
        {phase !== "SKY_FORMING" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.2 }}
            animate={{ opacity: 0.45, scale: 1 }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            style={{
              position: "absolute",
              top: "25%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: 260,
              height: 260,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(255,209,102,0.45) 0%, rgba(255,160,50,0.15) 50%, transparent 70%)",
              pointerEvents: "none",
              zIndex: 3,
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(phase === "COMPANION_RISES" || phase === "CONTENT_REVEALS") && (
          <motion.p
            key="made-beautiful"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            style={{
              position: "fixed",
              top: "calc(18px + env(safe-area-inset-top))",
              left: 20,
              margin: 0,
              zIndex: 25,
              fontFamily: "var(--wt-font-display)",
              fontSize: 16,
              fontWeight: 700,
              color: "var(--wt-accent-gold)",
              textShadow: "0 0 18px rgba(255,209,102,0.6), 0 2px 8px rgba(0,0,0,0.6)",
              lineHeight: 1.35,
            }}
          >
            {completionMessage} ✨
          </motion.p>
        )}
      </AnimatePresence>

      {/* ── Bottom content panel — always anchored to bottom ── */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "0 18px",
          paddingBottom: "calc(24px + env(safe-area-inset-bottom))",
          gap: 10,
          zIndex: 20,
        }}
      >
        {/* Companion — no speech bubble here anymore (moved to top-left) */}
        <AnimatePresence>
          {(phase === "COMPANION_RISES" || phase === "CONTENT_REVEALS") && (
            <motion.div
              key="companion-area"
              initial={{ y: 140, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 160, damping: 18 }}
              style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", width: "100%" }}
            >
              <LottiePlayer
                src={mascotJoyDone ? mascotIdleUrl : mascotJoyUrl}
                loop={mascotJoyDone}
                autoplay
                onComplete={!mascotJoyDone ? () => setMascotJoyDone(true) : undefined}
                style={{ width: 150, height: 150 }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Summary card */}
        <AnimatePresence>
          {phase === "CONTENT_REVEALS" && (
            <motion.div
              key="summary"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.25, 0.46, 0.45, 0.94] }}
              style={{
                width: "100%",
                background: "rgba(26,31,58,0.85)",
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
                borderRadius: "var(--wt-radius-lg)",
                border: "1px solid rgba(255,248,240,0.1)",
                padding: "12px 14px",
                display: "flex",
                gap: 12,
                alignItems: "center",
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "var(--wt-radius-md)",
                  flexShrink: 0,
                  background: completionThumb ? `url(${completionThumb}) center/cover` : "var(--wt-gradient-dusk)",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {!completionThumb && <span style={{ fontSize: 24 }}>✨</span>}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontFamily: "var(--wt-font-primary)",
                    fontSize: 16,
                    fontWeight: 700,
                    color: "var(--wt-text-primary)",
                    margin: "0 0 5px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {newStory?.title || topic || "A Magical Adventure"}
                </p>
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 4 }}>
                  {(newStory?.themes ?? []).slice(0, 2).map((t: string) => (
                    <span
                      key={t}
                      style={{
                        padding: "2px 9px",
                        borderRadius: 20,
                        fontSize: 11,
                        fontWeight: 600,
                        background: "rgba(255,209,102,0.12)",
                        border: "1px solid rgba(255,209,102,0.2)",
                        color: "var(--wt-accent-gold)",
                        fontFamily: "var(--wt-font-primary)",
                      }}
                    >
                      {t}
                    </span>
                  ))}
                </div>
                {/* <div style={{ display: "flex", gap: 12 }}>
                  <span style={{ fontSize: 11, color: "var(--wt-text-muted)", fontFamily: "var(--wt-font-primary)" }}>📚 {resolvedFactsCount} facts</span>
                  <span style={{ fontSize: 11, color: "var(--wt-text-muted)", fontFamily: "var(--wt-font-primary)" }}>⏱️ {estimatedMinutes} min</span>
                </div> */}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Action buttons */}
        <AnimatePresence>
          {phase === "CONTENT_REVEALS" && (
            <motion.div
              key="buttons"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.4 }}
              style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}
            >
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleAnotherStory}
                style={{
                  height: 70,
                  background: "var(--wt-accent-gold)",
                  color: "var(--wt-text-on-accent)",
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 20,
                  fontWeight: 700,
                  borderRadius: "var(--wt-radius-lg)",
                  border: "none",
                  cursor: "pointer",
                  boxShadow: "0 0 28px rgba(255,209,102,0.4)",
                }}
              >
                Tell Another Story ✦
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleSleepMode}
                style={{
                  height: 58,
                  background: "rgba(139,159,212,0.18)",
                  backdropFilter: "blur(8px)",
                  WebkitBackdropFilter: "blur(8px)",
                  color: "var(--wt-accent-periwinkle)",
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 17,
                  fontWeight: 600,
                  borderRadius: "var(--wt-radius-lg)",
                  border: "1px solid rgba(139,159,212,0.3)",
                  cursor: "pointer",
                }}
              >
                Time to Sleep 🌙
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Restart ripple */}
      <AnimatePresence>
        {transitionState === "RESTARTING" && (
          <motion.div
            initial={{ scale: 0, opacity: 0.95 }}
            animate={{ scale: 30, opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            style={{
              position: "absolute",
              top: "40%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: 50,
              height: 50,
              borderRadius: "50%",
              background: "radial-gradient(circle, var(--wt-accent-gold) 0%, rgba(255,209,102,0) 70%)",
              zIndex: 100,
              pointerEvents: "none",
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
