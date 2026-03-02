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
          gap: 10,
          overflowX: "auto",
          padding: "2px 0 4px",
          scrollbarWidth: "none",
        }}
      >
        {stories.length === 0 ? (
          /* Empty state placeholder */
          <div
            style={{
              width: 130,
              height: 170,
              borderRadius: "var(--wt-radius-md)",
              background: "linear-gradient(135deg, rgba(45,53,97,0.5), rgba(26,31,58,0.9))",
              border: "1px solid rgba(255,248,240,0.07)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              gap: 10,
            }}
          >
            <span style={{ fontSize: 28 }}>🦊</span>
            <span
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 11,
                color: "var(--wt-text-muted)",
                textAlign: "center",
                lineHeight: 1.4,
                padding: "0 12px",
              }}
            >
              Your stories will appear here
            </span>
          </div>
        ) : (
          stories.map((story) => {
            const thumbSrc = story.thumbnailUrl ?? story.thumbnailBase64 ?? null;
            return (
              <motion.div
                key={story.id}
                whileTap={{ scale: 0.95 }}
                style={{
                  width: 130,
                  height: 170,
                  borderRadius: "var(--wt-radius-md)",
                  flexShrink: 0,
                  cursor: "pointer",
                  overflow: "hidden",
                  position: "relative",
                  boxShadow: "0 6px 20px rgba(0,0,0,0.4)",
                  border: "1px solid rgba(255,248,240,0.08)",
                  ...(thumbSrc
                    ? {
                        backgroundImage: `url(${thumbSrc})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }
                    : {
                        background: "linear-gradient(135deg, #2D3561 0%, #1A1F3A 100%)",
                      }),
                }}
              >
                {/* Gradient overlay — heavier at bottom for title legibility */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: thumbSrc
                      ? "linear-gradient(to top, rgba(8,8,20,0.95) 0%, rgba(8,8,20,0.45) 50%, rgba(8,8,20,0.1) 100%)"
                      : "linear-gradient(to top, rgba(8,8,20,0.7) 0%, transparent 60%)",
                    zIndex: 1,
                  }}
                />

                {/* Placeholder icon when no thumbnail */}
                {!thumbSrc && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      zIndex: 1,
                      paddingBottom: 32,
                    }}
                  >
                    <span style={{ fontSize: 30, opacity: 0.5 }}>✨</span>
                  </div>
                )}

                {/* Bottom content: theme chips + title */}
                <div
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    padding: "10px 9px",
                    zIndex: 2,
                    display: "flex",
                    flexDirection: "column",
                    gap: 5,
                  }}
                >
                  {/* Theme chips (up to 2) */}
                  {story.themes && story.themes.length > 0 && (
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {story.themes.slice(0, 2).map((theme) => (
                        <span
                          key={theme}
                          style={{
                            fontFamily: "var(--wt-font-primary)",
                            fontSize: 9,
                            fontWeight: 600,
                            color: "var(--wt-accent-amber)",
                            background: "rgba(240,183,117,0.15)",
                            border: "1px solid rgba(240,183,117,0.3)",
                            borderRadius: 4,
                            padding: "1px 5px",
                            letterSpacing: "0.04em",
                            textTransform: "capitalize",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {theme}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Story title */}
                  <div
                    style={{
                      fontFamily: "var(--wt-font-primary)",
                      fontSize: 11,
                      fontWeight: 600,
                      color: "var(--wt-text-primary)",
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      lineHeight: 1.45,
                    }}
                  >
                    {story.title}
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </motion.div>
  );
}
