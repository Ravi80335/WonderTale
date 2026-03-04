// components/story/MagicCursor.tsx — Glowing amber writing cursor
// Spec §5.2: 8px amber dot, glow box-shadow, always at next-word insertion point

import { motion, AnimatePresence } from 'framer-motion';

export default function MagicCursor({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            display: 'inline-block',
            width: 8, height: 8,
            borderRadius: '50%',
            backgroundColor: 'var(--wt-accent-amber)',
            boxShadow: '0 0 12px rgba(240,183,117,0.8), 0 0 24px rgba(240,183,117,0.4)',
            animation: 'wt-cursor-glow 2s ease-in-out infinite',
            verticalAlign: 'middle',
            marginLeft: 4,
            outline: '2px solid rgba(240,183,117,0.15)',
            outlineOffset: '3px',
          }}
        />
      )}
    </AnimatePresence>
  );
}
