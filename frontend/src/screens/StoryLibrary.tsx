// screens/StoryLibrary.tsx — Spec §7.2: Story Constellation View
// Uses shared ConstellationCanvas component — real stories from AppContext

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "../context/AppContext";
import StarField from "../components/StarField";
import ConstellationCanvas from "../components/ConstellationCanvas";
import type { RecentStory } from "../types";

export default function StoryLibrary() {
  const { recentStories, setScreen, setCurrentStoryTopic, profile } = useApp();
  const [selectedStory, setSelectedStory] = useState<RecentStory | null>(null);

  const handleReplay = (story: RecentStory) => {
    setCurrentStoryTopic(story.title);
    setScreen("LIVING_STORYBOOK");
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
        <StarField count={60} />
      </div>

      {/* Header */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          padding: "calc(20px + env(safe-area-inset-top)) 24px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          zIndex: 10,
          background: "linear-gradient(180deg, rgba(13,13,26,0.85) 0%, transparent 100%)",
        }}
      >
        <h1
          style={{
            fontFamily: "var(--wt-font-display)",
            fontSize: 24,
            fontWeight: 700,
            color: "var(--wt-text-primary)",
          }}
        >
          My Stories ✦
        </h1>
        <span
          style={{
            fontFamily: "var(--wt-font-primary)",
            fontSize: 13,
            color: "var(--wt-text-muted)",
            background: "rgba(45,53,97,0.6)",
            border: "1px solid rgba(255,248,240,0.1)",
            padding: "4px 12px",
            borderRadius: 20,
          }}
        >
          {recentStories.length} {recentStories.length === 1 ? "star" : "stars"}
        </span>
      </div>

      {/* ── Constellation Canvas — full interactive area ── */}
      <div style={{ flex: 1, position: "relative", zIndex: 2 }}>
        <ConstellationCanvas profile={profile} stories={recentStories} mode="library" onStarSelect={(story) => setSelectedStory(story)} />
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
              bottom: 80,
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
                  background: selectedStory.thumbnailBase64
                    ? `url(data:image/png;base64,${selectedStory.thumbnailBase64}) center/cover`
                    : "var(--wt-gradient-dusk)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.5)",
                }}
              >
                {!selectedStory.thumbnailBase64 && <span style={{ fontSize: 28 }}>✨</span>}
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

            {/* Actions */}
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button
                onClick={() => handleReplay(selectedStory)}
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: "var(--wt-radius-md)",
                  background: "var(--wt-accent-periwinkle)",
                  color: "var(--wt-text-on-accent)",
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 14,
                  fontWeight: 700,
                  border: "none",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                ▶ Replay
              </button>
              <button
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: "var(--wt-radius-md)",
                  background: "transparent",
                  color: "var(--wt-text-primary)",
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 14,
                  fontWeight: 500,
                  border: "1px solid rgba(255,248,240,0.18)",
                  cursor: "pointer",
                }}
              >
                Share
              </button>
            </div>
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
              justifyContent: "center",
              gap: 16,
              pointerEvents: "none",
              zIndex: 3,
            }}
          >
            <motion.span animate={{ scale: [1, 1.1, 1], opacity: [0.7, 1, 0.7] }} transition={{ duration: 3, repeat: Infinity }} style={{ fontSize: 72 }}>
              🦊
            </motion.span>
            <p
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 18,
                color: "var(--wt-text-muted)",
                textAlign: "center",
                padding: "0 48px",
                fontStyle: "italic",
                lineHeight: 1.6,
              }}
            >
              Your first story star will appear here after your adventure!
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
