
import { motion } from "framer-motion";

// ── Splash screen ─────────────────────────────────────────
export default function SplashScreen() {
  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'var(--wt-bg-story)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: 16,
    }}>
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.34, 1.56, 0.64, 1] }}
        style={{ fontSize: 80 }}
      >
        ✨
      </motion.div>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5, duration: 0.5 }}
        style={{
          fontFamily: 'var(--wt-font-display)',
          fontSize: 36, fontWeight: 800,
          color: 'var(--wt-accent-gold)',
          letterSpacing: '-0.01em',
        }}
      >
        WonderTale
      </motion.p>
    </div>
  );
}