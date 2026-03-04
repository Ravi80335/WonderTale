// components/story/ResearchOverlay.tsx — Enchanted Encyclopedia §6.4

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CompanionPlaceholder from '../CompanionPlaceholder';

interface Props { fact: string; onDismiss: () => void }

export default function ResearchOverlay({ fact, onDismiss }: Props) {
  const [phase, setPhase] = useState<'APPEAR' | 'SEARCH' | 'FOUND'>('APPEAR');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('SEARCH'), 1000);
    const t2 = setTimeout(() => setPhase('FOUND'), 4000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0,
        zIndex: 'var(--wt-z-modal)' as unknown as number,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: 'rgba(10,10,22,0.75)',
        backdropFilter: 'blur(6px)',
      }}
    >
      <motion.div
        initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', damping: 18 }}
        style={{ position: 'absolute', top: 60 }}
      >
        <CompanionPlaceholder state="story_curious" size={120} />
      </motion.div>

      <motion.div
        initial={{ scale: 0, rotate: -15, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', damping: 14, stiffness: 200 }}
        style={{
          width: 200, height: 140,
          background: 'linear-gradient(135deg, #8B6B3D 0%, #6B4E28 40%, #5A3E20 100%)',
          borderRadius: 12, border: '3px solid #C4992A',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          position: 'relative', zIndex: 2, marginBottom: 32, marginTop: 160,
          overflow: 'hidden',
        }}
      >
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 20,
          background: 'rgba(0,0,0,0.3)',
          borderRight: '1px solid rgba(196,153,42,0.3)',
        }} />
        <div style={{
          position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
          width: 12, height: 12, borderRadius: '50%',
          background: '#FFD166', boxShadow: '0 0 12px rgba(255,209,102,0.9)',
        }} />
        <div style={{ textAlign: 'center' }}>
          {phase === 'APPEAR' && (
            <motion.span animate={{ opacity: [0.6, 1, 0.6] }} transition={{ duration: 1.5, repeat: Infinity }}
              style={{ fontSize: 48 }}>📚</motion.span>
          )}
          {phase === 'SEARCH' && (
            <motion.div animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1.15, 0.9] }}
              transition={{ duration: 0.8, repeat: Infinity }}
              style={{ fontSize: 52, filter: 'drop-shadow(0 0 12px #FFD166)' }}>🦋</motion.div>
          )}
          {phase === 'FOUND' && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300 }}
              style={{ fontSize: 48 }}>📖</motion.span>
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {phase === 'FOUND' && (
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', damping: 18, stiffness: 250 }}
            style={{
              width: 320, padding: '16px 20px',
              background: 'rgba(26,31,58,0.95)',
              border: '2px solid rgba(255,209,102,0.35)',
              borderRadius: 'var(--wt-radius-lg)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              display: 'flex', flexDirection: 'column', gap: 12,
              position: 'relative', zIndex: 10,
            }}
          >
            <div style={{
              background: 'var(--wt-accent-amber)', color: 'var(--wt-text-on-accent)',
              padding: '4px 12px', borderRadius: 20,
              fontFamily: 'var(--wt-font-primary)', fontSize: 12, fontWeight: 700,
              alignSelf: 'flex-start',
            }}>Did you know?</div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <span style={{ fontSize: 36, flexShrink: 0 }}>🐋</span>
              <p style={{
                fontFamily: 'var(--wt-font-primary)', fontSize: 17, fontWeight: 600,
                color: 'var(--wt-accent-gold)', lineHeight: 1.5, margin: 0,
              }}>{fact}</p>
            </div>

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={onDismiss}
              style={{
                marginTop: 4, height: 44, borderRadius: 'var(--wt-radius-full)',
                background: 'rgba(255,248,240,0.08)',
                border: '1px solid rgba(255,248,240,0.15)',
                color: 'var(--wt-text-primary)', cursor: 'pointer',
                fontFamily: 'var(--wt-font-primary)', fontSize: 15, fontWeight: 500,
              }}
            >Back to story ✦</motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
