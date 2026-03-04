// components/story/StoryCrystal.tsx — Orbiting loading particles
// Renders only the 8 orbiting dots (no background overlay, no diamond, no text).
// Positioned by the parent into the illustration area.

import { motion } from 'framer-motion';

export default function StoryCrystal() {
  return (
    <div style={{ position: 'relative', width: 140, height: 140 }}>
      {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
        <motion.div
          key={i}
          animate={{ rotate: 360 }}
          transition={{ duration: 4 + i * 0.3, repeat: Infinity, ease: 'linear', delay: -i * 0.5 }}
          style={{
            position: 'absolute',
            width: 140, height: 140,
            display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
          }}
        >
          <motion.div
            animate={{ opacity: [0.4, 1, 0.4], scale: [0.7, 1.1, 0.7] }}
            transition={{ duration: 1.5 + i * 0.2, repeat: Infinity, delay: i * 0.2 }}
            style={{
              width: 7, height: 7, borderRadius: '50%',
              background: i % 2 === 0 ? 'var(--wt-accent-gold)' : 'var(--wt-accent-periwinkle)',
              boxShadow: `0 0 10px ${i % 2 === 0 ? 'rgba(255,209,102,0.8)' : 'rgba(139,159,212,0.8)'}`,
              marginTop: -3,
            }}
          />
        </motion.div>
      ))}
    </div>
  );
}
