// screens/home/RecentStoriesRow.tsx — horizontal recent stories shelf

import { motion } from 'framer-motion';
import type { RecentStory } from '../../types';

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, paddingBottom: 10 }}>
      <span style={{ color: 'var(--wt-accent-amber)', fontSize: 11, lineHeight: 1 }}>✦</span>
      <span style={{
        fontFamily: 'var(--wt-font-primary)',
        fontSize: 11, fontWeight: 700,
        color: 'var(--wt-text-muted)',
        textTransform: 'uppercase', letterSpacing: '0.1em',
      }}>
        {children}
      </span>
    </div>
  );
}

interface RecentStoriesRowProps {
  stories: RecentStory[];
}

export default function RecentStoriesRow({ stories }: RecentStoriesRowProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.14, duration: 0.4 }}
      style={{ paddingLeft: "20px", paddingBottom: "22px" }}
    >
      <SectionLabel>Recent Stories</SectionLabel>

      <div
        style={{
          display: "flex",
          gap: 12,
          overflowX: "auto",
          padding: "2px 0 4px",
          scrollbarWidth: "none",
        }}
      >
        {stories.length === 0 ? (
          /* Empty state placeholder */
          <div
            style={{
              width: 140,
              height: 178,
              borderRadius: "var(--wt-radius-md)",
              background: "var(--wt-bg-secondary)",
              border: "1px solid rgba(255,248,240,0.07)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              flexShrink: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: 100,
                width: "100%",
                background: "linear-gradient(180deg,rgba(45,53,97,0.5),rgba(26,31,58,0.9))",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                paddingBottom: 4,
              }}
            >
              <span style={{ fontSize: 36, transform: "translateY(10px)" }}>🦊</span>
              <span style={{ fontSize: 24 }}>📚</span>
            </div>
            <div style={{ padding: "14px 10px", display: "flex", flex: 1, alignItems: "center" }}>
              <span
                style={{
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 12,
                  color: "var(--wt-text-muted)",
                  textAlign: "center",
                  lineHeight: 1.4,
                }}
              >
                Your stories will appear here
              </span>
            </div>
          </div>
        ) : (
          stories.map((story) => (
            <motion.div
              key={story.id}
              whileTap={{ scale: 0.95 }}
              style={{
                width: 140,
                height: 178,
                borderRadius: "var(--wt-radius-md)",
                background: "var(--wt-bg-secondary)",
                border: "1px solid rgba(255,248,240,0.08)",
                flexShrink: 0,
                cursor: "pointer",
                overflow: "hidden",
                boxShadow: "0 4px 14px rgba(0,0,0,0.3)",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: 100,
                  background: story.thumbnailBase64
                    ? `url(data:image/png;base64,${story.thumbnailBase64}) center/cover`
                    : "linear-gradient(135deg,#2D3561,#1A1F3A)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {!story.thumbnailBase64 && <span style={{ fontSize: 24 }}>✨</span>}
              </div>
              <div style={{ padding: "8px 10px" }}>
                <div
                  style={{
                    fontFamily: "var(--wt-font-primary)",
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--wt-text-primary)",
                    overflow: "hidden",
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    lineHeight: 1.4,
                  }}
                >
                  {story.title}
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </motion.div>
  );
}
