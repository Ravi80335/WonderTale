import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../context/AppContext';

// ── Curtain Transition ──────────────────────────────────────

export default function CurtainTransition() {
  const { triggerCurtain, setScreen } = useApp();
  const [phase, setPhase] = useState<'idle' | 'closing' | 'closed' | 'opening'>('idle');

  useEffect(() => {
    if (triggerCurtain && phase === 'idle') {
      setPhase('closing');
      // 1. Close doors (0.8s)
      setTimeout(() => {
        setPhase('closed');
        // 2. Change underlying screen while hidden
        setScreen('HOME');
        // 3. Briefly stay closed (0.4s), then open
        setTimeout(() => setPhase('opening'), 400);
      }, 800);
    }
  }, [triggerCurtain, phase, setScreen]);

  if (phase === 'idle') return null;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 900, pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Left curtain */}
      <motion.div
        initial={{ x: '-105%' }}
        animate={{ x: phase === 'closing' || phase === 'closed' ? 0 : '-105%' }}
        transition={{ duration: 0.8, ease: [0.7, 0, 0.3, 1] }}
        style={{
          position: 'absolute', inset: 0, right: '50%',
          background: 'linear-gradient(to right, #1A1F3A, #2D3561)',
        }}
      />
      {/* Right curtain */}
      <motion.div
        initial={{ x: '105%' }}
        animate={{ x: phase === 'closing' || phase === 'closed' ? 0 : '105%' }}
        transition={{ duration: 0.8, ease: [0.7, 0, 0.3, 1] }}
        style={{
          position: 'absolute', inset: 0, left: '50%',
          background: 'linear-gradient(to left, #1A1F3A, #2D3561)',
        }}
      />
      {/* Gold rays from crack */}
      <AnimatePresence>
        {(phase === 'closing' || phase === 'closed') && (
          <motion.div
            initial={{ opacity: 0, scaleX: 0 }}
            animate={{ opacity: 0.6, scaleX: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{
              position: 'absolute', top: 0, bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 80,
              background: 'conic-gradient(from 0deg at 50% 50%, transparent 80deg, rgba(255,209,102,0.3) 90deg, transparent 100deg, transparent 260deg, rgba(255,209,102,0.3) 270deg, transparent 280deg)',
              zIndex: 901,
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}