// components/story/StoryIllustrationLayer.tsx
// z1: Full-bleed illustration background with brightness dimming + swipe-to-chapter

import { useRef } from 'react';
import { motion } from 'framer-motion';

const SWIPE_THRESHOLD = 55; // px horizontal delta to count as a swipe

interface Props {
  illustrationUrl: string | null;
  dimmed: boolean;
  indicatorIndex?: number;
  indicatorTotal?: number;
  /** Swipe left (finger moves left) → next chapter */
  onSwipeLeft?: () => void;
  /** Swipe right (finger moves right) → previous chapter */
  onSwipeRight?: () => void;
}

export default function StoryIllustrationLayer({
  illustrationUrl,
  dimmed,
  indicatorIndex = 1,
  indicatorTotal = 0,
  onSwipeLeft,
  onSwipeRight,
}: Props) {
  const touchStartXRef = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (deltaX < -SWIPE_THRESHOLD) onSwipeLeft?.();
    else if (deltaX > SWIPE_THRESHOLD) onSwipeRight?.();
  };

  return (
    <>
      <motion.div
        animate={{ filter: `brightness(${dimmed ? 0.65 : 1})` }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{
          position: "absolute",
          inset: 0,
          zIndex: "var(--wt-z-illustration)" as unknown as number,
          background: illustrationUrl ? `url(${illustrationUrl}) center/cover` : "var(--wt-gradient-dusk)",
          cursor: onSwipeLeft || onSwipeRight ? 'grab' : undefined,
        }}
      />
      {indicatorTotal > 1 && (
        <div
          style={{
            position: "fixed",
            left: 16,
            bottom: "calc(60vh + 8px + env(safe-area-inset-bottom))",
            display: "flex",
            alignItems: "center",
            gap: 5,
            pointerEvents: "none",
            zIndex: "var(--wt-z-progress)" as unknown as number,
          }}
        >
          {Array.from({ length: indicatorTotal }).map((_, i) => (
            <motion.div
              key={i}
              animate={{
                width: i + 1 === indicatorIndex ? 16 : 6,
                background:
                  i + 1 < indicatorIndex
                    ? "rgba(240,183,117,0.55)"
                    : i + 1 === indicatorIndex
                      ? "var(--wt-accent-gold)"
                      : "rgba(255,248,240,0.22)",
              }}
              transition={{ duration: 0.25 }}
              style={{ height: 5, borderRadius: 3, flexShrink: 0 }}
            />
          ))}
        </div>
      )}
    </>
  );
}
