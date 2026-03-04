// screens/onboarding/WelcomeScreen.tsx — Spec §4.1: Screen 1a

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import StarField from "../../components/StarField";
import LottiePlayer from "../../components/LottiePlayer";
import mascotHandWaveUrl from "../../assets/lottie/mascot_hand_wave.lottie?url";
import mascotIdleUrl from "../../assets/lottie/mascot_idle.lottie?url";

const LINE_1 = "Hi there! I'm Spark!";
const LINE_2 = "I love telling stories.";
const CHAR_MS = 50; // ms per character
const TYPING_START_DELAY = 200; // let mascot entrance settle

interface WelcomeScreenProps {
  onContinue: () => void; // → ProfileSetup (Screen 1b)
  onParentTap: () => void; // → AccessibilitySetup (Screen 1c)
}

export default function WelcomeScreen({ onContinue, onParentTap }: WelcomeScreenProps) {
  const [waved, setWaved] = useState(false);
  // Set true when mascot fires its first 'play' event — typing gates on this
  const [mascotReady, setMascotReady] = useState(false);

  // Typewriter state
  const [typedLine1, setTypedLine1] = useState("");
  const [typedLine2, setTypedLine2] = useState("");
  const [buttonsReady, setButtonsReady] = useState(false);

  // Start typing once mascot is playing
  useEffect(() => {
    if (!mascotReady) return;

    setTypedLine1("");
    setTypedLine2("");
    setButtonsReady(false);

    let t1: ReturnType<typeof setInterval> | null = null;
    let t2: ReturnType<typeof setInterval> | null = null;

    const startTimeout = setTimeout(() => {
      let i = 0;
      t1 = setInterval(() => {
        i++;
        setTypedLine1(LINE_1.slice(0, i));
        if (i >= LINE_1.length) {
          clearInterval(t1!);
          t1 = null;
          let j = 0;
          t2 = setInterval(() => {
            j++;
            setTypedLine2(LINE_2.slice(0, j));
            if (j >= LINE_2.length) {
              clearInterval(t2!);
              t2 = null;
              setButtonsReady(true);
            }
          }, CHAR_MS);
        }
      }, CHAR_MS);
    }, TYPING_START_DELAY);

    return () => {
      clearTimeout(startTimeout);
      if (t1) clearInterval(t1);
      if (t2) clearInterval(t2);
    };
  }, [mascotReady]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "transparent",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        paddingTop: "calc(48px + env(safe-area-inset-top))",
        paddingBottom: "calc(32px + env(safe-area-inset-bottom))",
        paddingLeft: 24,
        paddingRight: 24,
        overflow: "hidden",
      }}
    >
      {/* Animated star field background — fades in after typing completes */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={buttonsReady ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: 1.8, ease: "easeIn" }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <StarField count={40} />
      </motion.div>

      {/* Content wrapper — position:relative + zIndex:1 lifts it above the
          absolutely-positioned star spans, which otherwise stack on top of
          static flex children in the same stacking context.              */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", flex: 1, width: "100%" }}>
        {/* Companion — hand_wave plays once, then loops idle */}
        <motion.div
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.05, duration: 0.8, ease: [0.34, 1.56, 0.64, 1] }}
        >
          <LottiePlayer
            key={waved ? "idle" : "wave"}
            src={waved ? mascotIdleUrl : mascotHandWaveUrl}
            loop={waved}
            autoplay
            segment={waved ? [0, 108] : [0, 80]}
            onComplete={!waved ? () => setWaved(true) : undefined}
            onReady={!mascotReady ? () => setMascotReady(true) : undefined}
            style={{ width: 240, height: 240 }}
          />
        </motion.div>

        {/* Typewriter text — reserve space so layout doesn't shift */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={mascotReady ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.25 }}
          style={{
            textAlign: "center",
            marginTop: 16,
            minHeight: 80,
          }}
        >
          <h2
            style={{
              fontFamily: "var(--wt-font-display)",
              fontSize: 28,
              fontWeight: 700,
              color: "var(--wt-text-primary)",
              lineHeight: 1.25,
              marginBottom: 8,
              minHeight: "1.25em",
            }}
          >
            {typedLine1}
            {typedLine1.length > 0 && typedLine1.length < LINE_1.length && <span style={{ opacity: 0.7 }}>|</span>}
          </h2>
          <p
            style={{
              fontFamily: "var(--wt-font-primary)",
              fontSize: 20,
              fontWeight: 400,
              color: "var(--wt-text-secondary)",
              lineHeight: 1.65,
              minHeight: "1.65em",
            }}
          >
            {typedLine2}
            {typedLine1.length >= LINE_1.length && typedLine2.length < LINE_2.length && <span style={{ opacity: 0.7 }}>|</span>}
          </p>
        </motion.div>

        {/* Flexible gap — pushes buttons to bottom regardless of text height */}
        <div style={{ flex: 1 }} />

        {/* Bottom actions — float in after typing completes */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={buttonsReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
          style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}
        >
          {/* CTA button — Let's Go! ✦ */}
          <button
            onClick={onContinue}
            style={{
              width: "100%",
              height: 75,
              background: "var(--wt-accent-gold)",
              color: "var(--wt-text-on-accent)",
              fontFamily: "var(--wt-font-primary)",
              fontSize: 22,
              fontWeight: 600,
              borderRadius: "var(--wt-radius-lg)",
              border: "none",
              cursor: "pointer",
              boxShadow: "0 0 24px rgba(255,209,102,0.3)",
              transition: "transform 100ms ease, box-shadow 100ms ease",
            }}
            onMouseDown={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = "scale(0.96)";
            }}
            onMouseUp={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = "scale(1)";
            }}
            onTouchStart={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = "scale(0.96)";
            }}
            onTouchEnd={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = "scale(1)";
            }}
          >
            Let's Go! ✦
          </button>

          {/* Parent link */}
          <button
            onClick={onParentTap}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontFamily: "var(--wt-font-primary)",
              fontSize: 16,
              color: "var(--wt-text-muted)",
              textDecoration: "underline",
              textUnderlineOffset: 3,
              padding: "8px 16px",
              minHeight: 40,
            }}
          >
            I'm a parent →
          </button>
        </motion.div>
      </div>
    </div>
  );
}
