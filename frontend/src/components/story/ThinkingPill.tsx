// components/story/ThinkingPill.tsx
//
// Animated "Thinking…" pill badge shown top-left while the agent is processing
// the child's speech (after user_transcription, before audio playback starts).

import { motion, AnimatePresence } from "framer-motion";

interface Props {
  isThinking: boolean;
  isAgentSpeaking: boolean;
  overlayActive: boolean;
}

export default function ThinkingPill({ isThinking, isAgentSpeaking, overlayActive }: Props) {
  return (
    <AnimatePresence>
      {isThinking && !isAgentSpeaking && !overlayActive && (
        <motion.div
          key="thinking-pill"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          style={{
            position: "fixed",
            top: "calc(20px + env(safe-area-inset-top))",
            left: 16,
            zIndex: 25,
            pointerEvents: "none",
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "6px 12px",
            borderRadius: "var(--wt-radius-full)",
            background: "rgba(45,53,97,0.75)",
            border: "1px solid rgba(139,159,212,0.3)",
            backdropFilter: "blur(8px)",
          }}
        >
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
              style={{
                display: "block",
                width: 5,
                height: 5,
                borderRadius: "50%",
                background: "var(--wt-accent-lavender, #8B9FD4)",
              }}
            />
          ))}
          <span
            style={{
              fontFamily: "var(--wt-font-primary)",
              fontSize: 12,
              color: "var(--wt-text-muted)",
              letterSpacing: "0.04em",
            }}
          >
            Thinking…
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
