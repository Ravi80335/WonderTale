// components/story/StoryTextPanel.tsx
// z10: Bottom story text panel — gradient backdrop, progress bar, streaming words

import type { StoryWord } from '../../types';
import StreamingWord from './StreamingWord';
import MagicCursor from './MagicCursor';
import { motion } from 'framer-motion';

interface Props {
  displayedWords: StoryWord[];
  progressPct: number;
  isPaused: boolean;
  showInterruption: boolean;
  showChoice: boolean;
}

export default function StoryTextPanel({
  displayedWords,
  progressPct,
  isPaused,
  showInterruption,
  showChoice,
}: Props) {
  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: '42vh',
        background:
          'linear-gradient(180deg, transparent 0%, rgba(13,13,26,0.85) 28%, rgba(13,13,26,0.92) 100%)',
        backdropFilter: 'blur(3px)',
        WebkitBackdropFilter: 'blur(3px)',
        zIndex: 'var(--wt-z-text-panel)' as unknown as number,
        paddingTop: 48,
        paddingLeft: 24,
        paddingRight: 24,
        paddingBottom: 'calc(88px + env(safe-area-inset-bottom))',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Progress bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: 'rgba(255,248,240,0.08)',
          zIndex: 'var(--wt-z-progress)' as unknown as number,
        }}
      >
        <motion.div
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.5 }}
          style={{
            height: '100%',
            background: 'linear-gradient(90deg, var(--wt-accent-amber), var(--wt-accent-gold))',
            boxShadow: '0 0 6px rgba(240,183,117,0.5)',
          }}
        />
      </div>

      {/* Story text */}
      <div
        className="story-text"
        style={{
          fontFamily: 'var(--wt-font-primary)',
          fontSize: 20,
          lineHeight: 1.7,
          color: 'var(--wt-text-primary)',
          maxWidth: 340,
          margin: '0 auto',
          flex: 1,
          overflowY: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        {displayedWords.map((w, i) => (
          <StreamingWord key={i} text={w.text} emotion={w.emotion} index={i} />
        ))}
        <MagicCursor visible={!isPaused && !showInterruption && !showChoice} />
      </div>
    </div>
  );
}
