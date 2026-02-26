import { motion } from "framer-motion";

// ── Splash screen ─────────────────────────────────────────
// The hero illustration background is rendered as a persistent layer in App.tsx
// so it never fades during the Splash → Onboarding transition.
// This component renders only: gradient overlay + logo content.
export default function SplashScreen() {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Gradient overlay — bottom-weighted so logo reads clearly */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(180deg, rgba(10,8,24,0.15) 0%, rgba(10,8,24,0.45) 55%, rgba(10,8,24,0.70) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Logo content */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.9, ease: [0.34, 1.56, 0.64, 1] }}
          style={{ fontSize: 80, lineHeight: 1, filter: "drop-shadow(0 0 24px rgba(245,208,96,0.6))" }}
        >
          ✨
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
          style={{
            fontFamily: "var(--wt-font-display)",
            fontSize: 44,
            fontWeight: 800,
            color: "var(--wt-text-primary)",
            letterSpacing: "-0.02em",
            textShadow: "0 2px 24px rgba(0,0,0,0.6)",
            margin: 0,
          }}
        >
          WonderTale
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.5 }}
          style={{
            fontFamily: "var(--wt-font-primary)",
            fontSize: 14,
            fontWeight: 500,
            color: "var(--wt-accent-amber)",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            textShadow: "0 1px 12px rgba(0,0,0,0.5)",
          }}
        >
          Stories that come alive
        </motion.p>
      </div>
    </div>
  );
}
