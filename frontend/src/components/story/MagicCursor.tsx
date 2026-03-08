// components/story/MagicCursor.tsx — Glowing amber writing cursor
// Spec §5.2: 8px amber dot, glow box-shadow, always at next-word insertion point

import { motion, AnimatePresence } from 'framer-motion';

export default function MagicCursor({ visible, pulseBoost = false }: { visible: boolean; pulseBoost?: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.span
          initial={{ opacity: 0 }}
          animate={
            pulseBoost
              ? {
                  opacity: [0.8, 1, 0.8],
                  scale: [1, 1.38, 1],
                  boxShadow: [
                    '0 0 14px rgba(240,183,117,0.85), 0 0 28px rgba(240,183,117,0.45)',
                    '0 0 24px rgba(251,186,15,1), 0 0 44px rgba(251,186,15,0.65)',
                    '0 0 14px rgba(240,183,117,0.85), 0 0 28px rgba(240,183,117,0.45)',
                  ],
                }
              : { opacity: 1 }
          }
          exit={{ opacity: 0 }}
          transition={pulseBoost ? { duration: 0.95, repeat: Infinity, ease: 'easeInOut' } : undefined}
          style={{
            display: 'inline-block',
            width: 8, height: 8,
            borderRadius: '50%',
            backgroundColor: 'var(--wt-accent-amber)',
            boxShadow: '0 0 12px rgba(240,183,117,0.8), 0 0 24px rgba(240,183,117,0.4)',
            animation: pulseBoost
              ? 'none'
              : 'wt-cursor-glow 2s ease-in-out infinite',
            verticalAlign: 'middle',
            marginLeft: 4,
            outline: pulseBoost ? '2px solid rgba(251,186,15,0.35)' : '2px solid rgba(240,183,117,0.15)',
            outlineOffset: '3px',
            transformOrigin: 'center',
          }}
        />
      )}
    </AnimatePresence>
  );
}
