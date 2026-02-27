// components/story/StoryCrystal.tsx — Loading state crystal orb
// Spec §5.2: Crystal materializes, orbiting particles, glows until image ready

import { motion } from 'framer-motion';

export default function StoryCrystal() {
  return (
    <div style={{
      position: 'absolute', inset: 0,
      zIndex: 'var(--wt-z-overlay)' as unknown as number,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      background: 'var(--wt-bg-story)',
    }}>
      <div style={{
        position: 'relative', width: 140, height: 140,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {/* Orbiting dots */}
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

        {/* Crystal diamond */}
        <motion.div
          animate={{
            rotate: [0, 360],
            boxShadow: [
              '0 0 30px rgba(255,209,102,0.4), inset 0 0 20px rgba(139,159,212,0.3)',
              '0 0 60px rgba(255,209,102,0.7), inset 0 0 30px rgba(139,159,212,0.5)',
              '0 0 30px rgba(255,209,102,0.4), inset 0 0 20px rgba(139,159,212,0.3)',
            ],
          }}
          transition={{
            rotate: { duration: 8, repeat: Infinity, ease: 'linear' },
            boxShadow: { duration: 2.5, repeat: Infinity },
          }}
          style={{
            width: 60, height: 60,
            clipPath: 'polygon(50% 0%, 100% 35%, 75% 100%, 25% 100%, 0% 35%)',
            background: 'conic-gradient(from 0deg, var(--wt-accent-amber), var(--wt-accent-gold), var(--wt-accent-periwinkle), var(--wt-accent-amber))',
          }}
        />
      </div>

      <motion.p
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
        style={{
          marginTop: 32,
          fontFamily: 'var(--wt-font-primary)', fontSize: 16,
          color: 'var(--wt-text-muted)', textAlign: 'center',
        }}
      >
        Conjuring your story...
      </motion.p>
    </div>
  );
}
