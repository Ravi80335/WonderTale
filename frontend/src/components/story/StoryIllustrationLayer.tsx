// components/story/StoryIllustrationLayer.tsx
// z1: Full-bleed illustration background with brightness dimming.
// Swipe detection has been moved to the root container in LivingStorybookScreen
// so it works regardless of which layer the user touches.

import { motion } from 'framer-motion';

interface Props {
  illustrationUrl: string | null;
  dimmed: boolean;
  indicatorIndex?: number;
  indicatorTotal?: number;
  /** Shows grab cursor when multiple chapters are available */
  swipeable?: boolean;
  /** HTTP URLs of other chapters to preload so swipe is instant (skips data: URIs) */
  preloadUrls?: string[];
}

export default function StoryIllustrationLayer({
  illustrationUrl,
  dimmed,
  indicatorIndex = 1,
  indicatorTotal = 0,
  swipeable = false,
  preloadUrls,
}: Props) {
  return (
    <>
      <motion.div
        animate={{ filter: `brightness(${dimmed ? 0.65 : 1})` }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "50%",
          zIndex: "var(--wt-z-illustration)" as unknown as number,
          background: illustrationUrl
            ? `linear-gradient(to bottom, transparent 55%, rgba(15,5,35,0.92) 100%), #0d0d1a url(${illustrationUrl}) top center/cover no-repeat`
            : "var(--wt-gradient-dusk)",
          cursor: swipeable ? 'grab' : undefined,
        }}
      />

      {/* Hidden preload images — warm the browser cache for adjacent chapters so
          swiping between chapters is instant rather than triggering a network fetch. */}
      {preloadUrls?.map((url) =>
        url && !url.startsWith('data:') ? (
          <img
            key={url}
            src={url}
            alt=""
            aria-hidden
            style={{ position: 'absolute', width: 0, height: 0, opacity: 0, pointerEvents: 'none' }}
          />
        ) : null,
      )}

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
