// components/story/StoryTextPanel.tsx
// z10: Bottom story text panel — slide-based word typing
//
// One accessibility_text segment = one slide.
// Words are revealed one-by-one (typewriter effect).
// Slide indicator dots show overall story progress.
// AnimatePresence handles the slide-to-slide transition.

import { AnimatePresence, motion } from 'framer-motion';
import StreamingWord from './StreamingWord';
import MagicCursor from './MagicCursor';

interface Props {
  currentSlideText: string;
  slideIndex: number;
  totalSlides: number;
  typedCount: number;
  progressPct: number;
  isPaused: boolean;
  showInterruption: boolean;
  showChoice: boolean;
}

export default function StoryTextPanel({
  currentSlideText,
  slideIndex,
  totalSlides,
  typedCount,
  progressPct,
  isPaused,
  showInterruption,
  showChoice,
}: Props) {
  const words = currentSlideText.split(/\s+/).filter(Boolean);
  const visibleWords = words.slice(0, typedCount);
  const isTyping = typedCount < words.length;
  const overlayOpen = showInterruption || showChoice;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: '46vh',
        background:
          'linear-gradient(180deg, transparent 0%, rgba(13,13,26,0.88) 22%, rgba(13,13,26,0.95) 100%)',
        backdropFilter: 'blur(3px)',
        WebkitBackdropFilter: 'blur(3px)',
        zIndex: 'var(--wt-z-text-panel)' as unknown as number,
        paddingTop: 40,
        paddingLeft: 24,
        paddingRight: 24,
        paddingBottom: 'calc(88px + env(safe-area-inset-bottom))',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {/* Overall story progress bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: 'rgba(255,248,240,0.08)',
        }}
      >
        <motion.div
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          style={{
            height: '100%',
            background: 'linear-gradient(90deg, var(--wt-accent-amber), var(--wt-accent-gold))',
            boxShadow: '0 0 6px rgba(240,183,117,0.5)',
          }}
        />
      </div>

      {/* Slide indicator dots */}
      {totalSlides > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 5,
            flexShrink: 0,
          }}
        >
          {Array.from({ length: totalSlides }).map((_, i) => (
            <motion.div
              key={i}
              animate={{
                width: i === slideIndex ? 18 : 6,
                background:
                  i < slideIndex
                    ? 'rgba(240,183,117,0.55)'
                    : i === slideIndex
                    ? 'var(--wt-accent-gold)'
                    : 'rgba(255,248,240,0.18)',
              }}
              transition={{ duration: 0.3 }}
              style={{
                height: 5,
                borderRadius: 3,
                flexShrink: 0,
              }}
            />
          ))}
        </div>
      )}

      {/* Slide text — AnimatePresence so each slide fades+slides in */}
      <div
        style={{
          flex: 1,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={slideIndex}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="story-text"
            style={{
              fontFamily: 'var(--wt-font-primary)',
              fontSize: 20,
              lineHeight: 1.72,
              color: 'var(--wt-text-primary)',
              maxWidth: 340,
              margin: '0 auto',
            }}
          >
            {visibleWords.map((word, i) => (
              <StreamingWord key={i} text={word} emotion={null} index={i} />
            ))}
            {' '}
            <MagicCursor visible={isTyping && !isPaused && !overlayOpen} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
