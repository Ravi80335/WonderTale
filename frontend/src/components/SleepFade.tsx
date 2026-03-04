
import { motion } from "framer-motion";
import { useEffect } from "react";

// ── Sleep fade screen ─────────────────────────────────────
export default function SleepFade({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 5000);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 5, ease: [0.4, 0, 0.2, 1] }}
      style={{ position: 'fixed', inset: 0, background: '#000000', zIndex: 999 }}
    />
  );
}