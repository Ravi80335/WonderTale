// components/story/InterruptionOverlay.tsx — Spec §6.2
// Companion expands 180px top-center, golden glow, listening waveform +
// optional story-branch choice cards so child can speak OR tap a path.

import { motion } from 'framer-motion';
import CompanionPlaceholder from '../CompanionPlaceholder';
import AudioWaveform from '../AudioWaveform';

interface Choice { label: string; description: string; story_direction?: string }

interface Props {
  onDismiss: () => void;
  choices?: Choice[];
  onSelectChoice?: (choice: Choice) => void;
}

export default function InterruptionOverlay({ onDismiss, choices, onSelectChoice }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0,
        zIndex: 'var(--wt-z-overlay)' as unknown as number,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'flex-start',
        paddingTop: 56, gap: 16,
      }}
    >
      {/* Golden glow — pointer-events:none so clicks pass through */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        boxShadow: 'inset 0 0 70px rgba(255,209,102,0.35)',
      }} />

      <motion.div
        layout
        initial={{ scale: 0.35, y: -50, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 280, damping: 22, delay: 0.1 }}
        style={{ position: 'relative', zIndex: 2 }}
      >
        <CompanionPlaceholder state="listening_delighted" size={160} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        style={{
          fontFamily: 'var(--wt-font-display)', fontSize: 20, fontWeight: 700,
          color: 'var(--wt-accent-gold)', textAlign: 'center',
          textShadow: '0 0 20px rgba(255,209,102,0.4)',
          zIndex: 2, padding: '0 32px', margin: 0,
        }}
      >
        {choices?.length ? 'What happens next?' : "What's on your mind?"}
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        style={{ zIndex: 2 }}
      >
        <AudioWaveform amplitudes={Array(15).fill(0.2)} active />
      </motion.div>

      {/* ── Story branch choice cards ── */}
      {choices && choices.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          style={{
            display: 'flex', gap: 12, zIndex: 2,
            padding: '0 20px', width: '100%', justifyContent: 'center',
          }}
        >
          {choices.map((choice, i) => (
            <motion.button
              key={choice.label}
              initial={{ opacity: 0, y: 12, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.6 + i * 0.1, type: 'spring', stiffness: 240, damping: 22 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => { onSelectChoice?.(choice); }}
              style={{
                flex: 1, maxWidth: 160,
                padding: '14px 12px',
                borderRadius: 'var(--wt-radius-lg)',
                background: 'rgba(45,53,97,0.9)',
                border: '1.5px solid rgba(255,209,102,0.25)',
                backdropFilter: 'blur(12px)',
                cursor: 'pointer',
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', gap: 6,
                boxShadow: '0 4px 20px rgba(0,0,0,0.35)',
              }}
            >
              <span style={{
                fontFamily: 'var(--wt-font-display)', fontSize: 15, fontWeight: 700,
                color: 'var(--wt-text-primary)', textAlign: 'center', lineHeight: 1.3,
              }}>
                {choice.label}
              </span>
              <span style={{
                fontFamily: 'var(--wt-font-primary)', fontSize: 12,
                color: 'var(--wt-text-muted)', textAlign: 'center', lineHeight: 1.4,
              }}>
                {choice.description}
              </span>
            </motion.button>
          ))}
        </motion.div>
      )}

      <div style={{ flex: 1 }} />

      <motion.button
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        whileTap={{ scale: 0.96 }}
        onClick={onDismiss}
        style={{
          marginBottom: 'calc(100px + env(safe-area-inset-bottom))',
          padding: '0 40px', height: 52,
          borderRadius: 'var(--wt-radius-full)',
          background: 'rgba(45,53,97,0.85)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,248,240,0.15)',
          color: 'var(--wt-text-muted)',
          fontFamily: 'var(--wt-font-primary)', fontSize: 15, fontWeight: 500,
          cursor: 'pointer', zIndex: 2,
          boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
        }}
      >
        Continue story →
      </motion.button>
    </motion.div>
  );
}
