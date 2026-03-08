// screens/StoryLibrary.tsx — Spec §7.2: Story Constellation View
// Uses shared ConstellationCanvas component — real stories from AppContext

import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { getStoryDetails } from "../lib/api";
import { pickRenderableMediaUrl } from "../lib/media";
import StarField from "../components/StarField";
import ConstellationCanvas from "../components/ConstellationCanvas";
import ParentGate from "./ParentGate";
import type { RecentStory } from "../types";

export default function StoryLibrary() {
  const {
    recentStories,
    setScreen,
    setCurrentStoryTopic,
    setStorySegments,
    setStoryChoices,
    setQuizQuestions,
    setCurrentResearchFact,
    setCurrentIllustrationUrl,
    setLibrarySlideDirection,
    setIsReplaySession,
    setReplaySource,
    setActiveStoryRouteId,
    setStoryIllustrations,
    setStoryChapters,
  } = useApp();
  const { profile, userId } = useAuth();
  const [selectedStory, setSelectedStory] = useState<RecentStory | null>(null);
  const [showParentGate, setShowParentGate] = useState(false);
  const [loadingStoryId, setLoadingStoryId] = useState<string | null>(null);
  const orderedStories = useMemo(
    () => [...recentStories].sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()).reverse(),
    [recentStories],
  );

  const handleReplay = async (story: RecentStory) => {
    if (!userId || !story.id) return;

    setLoadingStoryId(story.id);
    try {
      const details = await getStoryDetails(userId, story.id);

      // Hydrate the AppContext so LivingStorybookScreen can just replay it
      setStorySegments(details.segments);
      setStoryChoices(details.choices.length > 0 ? details.choices : null);
      setQuizQuestions(details.quiz.length > 0 ? details.quiz : null);

      // We seed the research panel with the first fact from the research block if available
      setCurrentResearchFact(details.research?.facts?.[0] ?? details.segments[0] ?? null);

      // Seed full illustrations array and explicit chapter boundaries for replay
      setStoryIllustrations(details.illustrations ?? []);
      setStoryChapters(details.chapters ?? []);
      setCurrentIllustrationUrl(pickRenderableMediaUrl(details.illustrations?.[0], story.thumbnailUrl));

      setCurrentStoryTopic(story.title);
      setActiveStoryRouteId(story.id);
      setReplaySource("library");
      flushSync(() => setLibrarySlideDirection("left"));
      setIsReplaySession(true);
      setScreen("LIVING_STORYBOOK");
    } catch (e) {
      console.error("Failed to load full story details", e);
      // Fallback is to not navigate if we fail to fetch
    } finally {
      if (loadingStoryId === story.id) setLoadingStoryId(null);
    }
  };

  const handleHome = () => {
    flushSync(() => setLibrarySlideDirection("right"));
    setScreen("HOME");
  };
  const handleNewStory = () => {
    setCurrentStoryTopic("");
    setIsReplaySession(false);
    setReplaySource(null);
    setActiveStoryRouteId(null);
    setScreen("VOICE_INPUT");
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        margin: "0 auto",
        maxWidth: 480,
        background: "var(--wt-bg-story)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        boxShadow: "0 0 40px rgba(0,0,0,0.5)",
      }}
    >
      {/* Starry sky background */}
      <div style={{ position: "absolute", inset: 0, zIndex: 0 }}>
        <StarField count={40} />
      </div>

      {/* ── Header ── */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          padding: "calc(18px + env(safe-area-inset-top)) 20px 20px",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          zIndex: 10,
          background: "linear-gradient(180deg, rgba(10,10,20,0.92) 0%, rgba(10,10,20,0.6) 70%, transparent 100%)",
        }}
      >
        {/* Title block */}
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h1
              style={{
                fontFamily: "var(--wt-font-display)",
                fontSize: 26,
                fontWeight: 800,
                color: "var(--wt-text-primary)",
                letterSpacing: "-0.3px",
                lineHeight: 1,
                margin: 0,
              }}
            >
              My Stories
            </h1>
            {/* <span
              style={{
                fontSize: 18,
                filter: "drop-shadow(0 0 8px rgba(255,209,102,0.8))",
              }}
            >
              ✦
            </span> */}
          </div>
          <p
            style={{
              fontFamily: "var(--wt-font-primary)",
              fontSize: 13,
              color: "var(--wt-text-muted)",
              margin: 0,
              letterSpacing: "0.02em",
            }}
          >
            {profile.name ? `${profile.name}'s constellation` : "Your story constellation"}
          </p>
        </div>

        {/* Star count badge */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, type: "spring", stiffness: 260, damping: 20 }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "rgba(45,53,97,0.75)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,248,240,0.12)",
            padding: "6px 14px",
            borderRadius: 30,
            marginTop: 2,
          }}
        >
          <span style={{ fontSize: 14 }}>⭐</span>
          <span
            style={{
              fontFamily: "var(--wt-font-primary)",
              fontSize: 14,
              fontWeight: 700,
              color: "var(--wt-accent-gold)",
            }}
          >
            {recentStories.length}
          </span>
          <span
            style={{
              fontFamily: "var(--wt-font-primary)",
              fontSize: 12,
              color: "var(--wt-text-muted)",
            }}
          >
            {recentStories.length === 1 ? "story" : "stories"}
          </span>
        </motion.div>
      </div>

      {/* ── Constellation Canvas — full interactive area ── */}
      <div style={{ flex: 1, position: "relative", zIndex: 2 }}>
        <ConstellationCanvas
          profile={profile}
          stories={orderedStories}
          mode="library"
          onStarSelect={(story) => setSelectedStory(story)}
          onProfileTap={() => setShowParentGate(true)}
        />
      </div>

      {/* ── Story Detail Card ── */}
      <AnimatePresence>
        {selectedStory && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.4 }}
            style={{
              position: "absolute",
              bottom: 24,
              left: 16,
              right: 16,
              background: "rgba(26,31,58,0.95)",
              backdropFilter: "blur(18px)",
              WebkitBackdropFilter: "blur(18px)",
              borderRadius: "var(--wt-radius-lg)",
              border: "1px solid rgba(255,248,240,0.12)",
              padding: 16,
              zIndex: 30,
              boxShadow: "0 16px 40px rgba(0,0,0,0.6)",
            }}
          >
            {/* Close */}
            <button
              onClick={() => setSelectedStory(null)}
              style={{
                position: "absolute",
                top: -12,
                right: -12,
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "var(--wt-bg-surface)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "var(--wt-text-primary)",
                cursor: "pointer",
                fontSize: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ✕
            </button>

            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              {/* Thumbnail */}
              <div
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: "var(--wt-radius-md)",
                  flexShrink: 0,
                  background: selectedStory.thumbnailUrl
                    ? `url(${selectedStory.thumbnailUrl}) center/cover`
                    : selectedStory.thumbnailBase64
                      ? `url(${selectedStory.thumbnailBase64}) center/cover`
                      : "var(--wt-gradient-dusk)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.5)",
                }}
              >
                {!(selectedStory.thumbnailUrl || selectedStory.thumbnailBase64) && <span style={{ fontSize: 28 }}>✨</span>}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <h3
                  style={{
                    fontFamily: "var(--wt-font-primary)",
                    fontSize: 17,
                    fontWeight: 700,
                    color: "var(--wt-text-primary)",
                    marginBottom: 4,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {selectedStory.title}
                </h3>

                {/* Theme pills */}
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 5 }}>
                  {(selectedStory.themes ?? []).slice(0, 2).map((t) => (
                    <span
                      key={t}
                      style={{
                        fontSize: 11,
                        fontFamily: "var(--wt-font-primary)",
                        fontWeight: 600,
                        color: "var(--wt-accent-amber)",
                        background: "rgba(240,183,117,0.12)",
                        border: "1px solid rgba(240,183,117,0.2)",
                        padding: "2px 9px",
                        borderRadius: 20,
                      }}
                    >
                      {t}
                    </span>
                  ))}
                </div>

                <p style={{ fontFamily: "var(--wt-font-primary)", fontSize: 12, color: "var(--wt-text-muted)" }}>
                  {new Date(selectedStory.completedAt).toLocaleDateString()} · {selectedStory.factsCount ?? 0} facts
                </p>
              </div>
            </div>

            {/* Expanded details */}
            <motion.div
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              style={{
                marginTop: 16,
                paddingTop: 16,
                borderTop: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <p style={{ fontSize: 13, color: "var(--wt-text-muted)", lineHeight: 1.5, marginBottom: 16 }}>
                {selectedStory.summary || "A wonderful adventure waiting to be revisited."}
              </p>

              {/* Quick Stats Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
                <div style={{ background: "rgba(0,0,0,0.2)", padding: 10, borderRadius: 8 }}>
                  <div style={{ fontSize: 10, color: "var(--wt-accent-amber)", textTransform: "uppercase", marginBottom: 2 }}>Facts Learned</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "rgba(255,255,255,0.9)" }}>{selectedStory.factsCount || 0}</div>
                </div>
                <div style={{ background: "rgba(0,0,0,0.2)", padding: 10, borderRadius: 8 }}>
                  <div style={{ fontSize: 10, color: "var(--wt-accent-amber)", textTransform: "uppercase", marginBottom: 2 }}>Top Theme</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "rgba(255,255,255,0.9)" }}>
                    {selectedStory.themes && selectedStory.themes[0] ? selectedStory.themes[0] : "Adventure"}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => handleReplay(selectedStory)}
                  disabled={loadingStoryId === selectedStory.id}
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: "12px",
                    background: "var(--wt-accent-gold)",
                    color: "var(--wt-text-on-accent)",
                    fontFamily: "var(--wt-font-primary)",
                    fontSize: 14,
                    fontWeight: 700,
                    border: "none",
                    cursor: loadingStoryId === selectedStory.id ? "default" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: loadingStoryId === selectedStory.id ? 0.7 : 1,
                  }}
                >
                  {loadingStoryId === selectedStory.id ? "Loading..." : "Replay Story"}
                </button>
                <button
                  onClick={() => setShowParentGate(true)}
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: "12px",
                    background: "transparent",
                    color: "var(--wt-text-secondary)",
                    fontFamily: "var(--wt-font-primary)",
                    fontSize: 14,
                    fontWeight: 500,
                    border: "1px solid rgba(255,248,240,0.12)",
                    cursor: "pointer",
                  }}
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Empty State ── */}
      <AnimatePresence>
        {recentStories.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "end",
              gap: 16,
              pointerEvents: "none",
              zIndex: 3,
            }}
          >
            <p
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 18,
                color: "var(--wt-text-muted)",
                textAlign: "center",
                padding: "0 48px",
                paddingBottom: "192px",
                fontStyle: "italic",
                lineHeight: 1.6,
              }}
            >
              Your first story star will appear here after your adventure!
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Bottom Action Buttons ── */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          padding: "20px 20px calc(24px + env(safe-area-inset-bottom))",
          display: "flex",
          gap: 12,
          zIndex: 20,
          // Soft fade so constellation shows through top of bar
          // background: "linear-gradient(0deg, rgba(10,10,20,0.88) 0%, rgba(10,10,20,0.7) 60%, transparent 100%)",
          // backdropFilter: "blur(6px)",
          // WebkitBackdropFilter: "blur(6px)",
        }}
      >
        {/* Home button */}
        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={handleHome}
          style={{
            flex: 1,
            height: 56,
            borderRadius: "var(--wt-radius-lg)",
            background: "rgba(45,53,97,0.65)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            border: "1px solid rgba(255,248,240,0.12)",
            color: "var(--wt-text-secondary)",
            fontFamily: "var(--wt-font-primary)",
            fontSize: 16,
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
          </svg>
          Home
        </motion.button>

        {/* New Story button — gold CTA */}
        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={handleNewStory}
          style={{
            flex: 2,
            height: 56,
            borderRadius: "var(--wt-radius-lg)",
            background: "var(--wt-accent-gold)",
            color: "var(--wt-text-on-accent)",
            fontFamily: "var(--wt-font-primary)",
            fontSize: 17,
            fontWeight: 700,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            border: "none",
            boxShadow: "0 0 24px rgba(255,209,102,0.4), 0 4px 16px rgba(0,0,0,0.3)",
          }}
        >
          New Story ✦
        </motion.button>
      </motion.div>

      {/* ── Parent Gate overlay — shown on profile hexagon tap ── */}
      <AnimatePresence>
        {showParentGate && (
          <ParentGate
            onPass={() => {
              setShowParentGate(false);
              setScreen("PARENT_DASHBOARD");
            }}
            onBack={() => setShowParentGate(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
