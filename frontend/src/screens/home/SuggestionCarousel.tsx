// screens/home/SuggestionCarousel.tsx
// Fixed-height (224px) — text blends directly into Companion Zone gradient.
// No card background — emoji + text render on the dusk gradient itself.

import { AnimatePresence, motion } from 'framer-motion';
import type { Suggestion } from './types';

interface SuggestionCarouselProps {
  suggestions: Suggestion[];
  suggIdx: number;
  onLaunch: (e: React.MouseEvent, topic: string) => void;
}

export default function SuggestionCarousel({
  suggestions,
  suggIdx,
  onLaunch,
}: SuggestionCarouselProps) {
  const current = suggestions[suggIdx];

  return (
    <div
      style={{
        position: "relative",
        height: 192,
        flexShrink: 0,
        zIndex: 5,
      }}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={suggIdx}
          initial={{ opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.97 }}
          transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "16px 28px 12px",
            gap: 0,
          }}
        >
          <div style={{ fontSize: 36, justifyContent: "left", textAlign: "left", marginBottom: 10, lineHeight: 1 }}>{current.emoji}</div>

          <p
            style={{
              fontFamily: "var(--wt-font-primary)",
              fontSize: 14,
              fontWeight: 400,
              color: "var(--wt-text-secondary)",
              textAlign: "left",
              lineHeight: 1.5,
              marginBottom: 4,
            }}
          >
            {current.summary}
          </p>

          {/* CTA pill — intrinsic width, pinned to the right */}
          <div
            onClick={(e) => onLaunch(e, current.topic)}
            style={{
              alignSelf: "flex-end",
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 20px 11px",
              marginTop: "8px",
              border: "1px solid rgba(255,248,240,0.07)",
              borderRadius: "var(--wt-radius-full)",
              background: "rgba(255,209,102,0.07)",
              cursor: "pointer",
            }}
          >
            <span
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 13,
                fontWeight: 700,
                color: "var(--wt-accent-gold)",
              }}
            >
              {current.punchline}
            </span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M5 12h14M12 5l7 7-7 7" stroke="var(--wt-accent-gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
