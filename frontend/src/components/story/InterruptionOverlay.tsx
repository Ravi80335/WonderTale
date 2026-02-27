// components/story/InterruptionOverlay.tsx — Spec §6.2
// Companion expands 180px top-center, golden glow, listening waveform, dismiss button

import { motion } from 'framer-motion';
import CompanionPlaceholder from '../CompanionPlaceholder';
import AudioWaveform from '../AudioWaveform';

interface Props { onDismiss: () => void }

export default function InterruptionOverlay({ onDismiss }: Props) {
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
        paddingTop: 72, gap: 20,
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
        <CompanionPlaceholder state="listening_delighted" size={180} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        style={{
          fontFamily: 'var(--wt-font-display)', fontSize: 22, fontWeight: 700,
          color: 'var(--wt-accent-gold)', textAlign: 'center',
          textShadow: '0 0 20px rgba(255,209,102,0.4)',
          zIndex: 2, padding: '0 32px',
        }}
      >
        What's on your mind?
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        style={{ zIndex: 2 }}
      >
        <AudioWaveform amplitudes={Array(15).fill(0.2)} active />
      </motion.div>

      <div style={{ flex: 1 }} />

      <motion.button
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        whileTap={{ scale: 0.96 }}
        onClick={onDismiss}
        style={{
          marginBottom: 'calc(100px + env(safe-area-inset-bottom))',
          padding: '0 40px', height: 56,
          borderRadius: 'var(--wt-radius-full)',
          background: 'rgba(45,53,97,0.85)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,248,240,0.15)',
          color: 'var(--wt-text-primary)',
          fontFamily: 'var(--wt-font-primary)', fontSize: 16, fontWeight: 500,
          cursor: 'pointer', zIndex: 2,
          boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
        }}
      >
        Continue story →
      </motion.button>
    </motion.div>
  );
}
