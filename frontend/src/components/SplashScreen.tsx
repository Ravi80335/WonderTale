import { motion } from "framer-motion";
import LottiePlayer from "./LottiePlayer";
import mascotHandWaveUrl from "../assets/lottie/mascot_hand_wave.lottie?url";

// ── Splash screen ─────────────────────────────────────────
// The hero illustration background is supplied by the splash shell in App.tsx.
// This component renders only: gradient overlay + logo content.
//
// Hidden 0×0 LottiePlayer: forces DotLottie's WebAssembly module to initialise
// during the 1.5s splash so it's ready the moment WelcomeScreen mounts.
interface SplashScreenProps {
  onLottieReady?: () => void;
  textFadeOut?: boolean;
}

export default function SplashScreen({ onLottieReady, textFadeOut = false }: SplashScreenProps) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
      }}
    >
      {/* WASM warm-up — 0×0 canvas forces DotLottie to initialise during splash */}
      <LottiePlayer
        src={mascotHandWaveUrl}
        onReady={onLottieReady}
        style={{ position: "absolute", width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}
      />

      {/* Gradient overlay — bottom-weighted so logo reads clearly */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(180deg, rgba(10,8,24,0.15) 0%, rgba(10,8,24,0.45) 55%, rgba(10,8,24,0.70) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Logo content — pinned to center of bottom half */}
      <div
        style={{
          position: "absolute",
          top: "66%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 12,
        }}
      >
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: textFadeOut ? 0 : 1, y: 0 }}
          transition={
            textFadeOut
              ? { duration: 0.26, ease: [0.25, 0.46, 0.45, 0.94] }
              : { delay: 0.5, duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }
          }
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
          animate={{ opacity: textFadeOut ? 0 : 1 }}
          transition={
            textFadeOut
              ? { duration: 0.26, ease: [0.25, 0.46, 0.45, 0.94] }
              : { delay: 0.9, duration: 0.5 }
          }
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
