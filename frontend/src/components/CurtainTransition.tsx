import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import heroUrl from "../assets/hero-illustration.jpg";
import { PROFILE_BG_POSITION } from "../screens/onboarding/OnboardingFlow";

// ── Curtain Transition ──────────────────────────────────────
//
// Each panel contains a 100vw × 100vh background div — same dimensions as App.tsx's
// hero background — so background-size:cover + background-position render identically.
//
// Left panel:  inner div at left:0     → covers viewport 0→100vw, panel clips 0→50vw
// Right panel: inner div at left:-50vw → also starts at 0vw viewport, panel clips 50→100vw
//
// Together the two visible halves form the seamless illustration split.

export default function CurtainTransition() {
  const { triggerCurtain, curtainTarget, curtainDelay, setScreen, resetCurtain } = useApp();
  const [phase, setPhase] = useState<"idle" | "closing" | "closed" | "opening">("idle");

  useEffect(() => {
    if (triggerCurtain && phase === "idle") {
      setPhase("closing");
      // 1. Close doors (0.8s)
      setTimeout(() => {
        setPhase("closed");
        // 2. Change underlying screen while hidden
        setScreen(curtainTarget || "HOME");
        // 3. Briefly stay closed (variable length delay depending on routing event), then open
        setTimeout(() => {
          setPhase("opening");
          // 4. Reset state after fully open (0.8s)
          setTimeout(() => {
            setPhase("idle");
            resetCurtain();
          }, 800);
        }, curtainDelay);
      }, 800);
    }
  }, [triggerCurtain, phase, setScreen, curtainTarget, resetCurtain]);

  if (phase === "idle") return null;

  const isIn = phase === "closing" || phase === "closed";

  // Shared background style — matches App.tsx hero background exactly
  const bgDiv: React.CSSProperties = {
    position: "absolute",
    top: 0,
    width: "100vw",
    height: "100vh",
    backgroundImage: `url(${heroUrl})`,
    backgroundSize: "cover",
    backgroundPosition: PROFILE_BG_POSITION,
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 900, pointerEvents: "none", overflow: "hidden" }}>
      {/* ── Left curtain — shows 0→50vw of the illustration ── */}
      <motion.div
        initial={{ x: "-102%" }}
        animate={{ x: isIn ? 0 : "-102%" }}
        transition={{ duration: 0.8, ease: [0.7, 0, 0.3, 1] }}
        style={{ position: "absolute", top: 0, left: 0, bottom: 0, width: "50%", overflow: "hidden" }}
      >
        {/* bg div left-anchored at 0 — panel clips it to left half */}
        <div style={{ ...bgDiv, left: 0 }} />
        <div style={{ position: "absolute", inset: 0, background: "rgba(10,8,24,0.38)" }} />
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            width: 40,
            background: "linear-gradient(to right, transparent, rgba(0,0,0,0.55))",
          }}
        />
      </motion.div>

      {/* ── Right curtain — shows 50→100vw of the illustration ── */}
      <motion.div
        initial={{ x: "102%" }}
        animate={{ x: isIn ? 0 : "102%" }}
        transition={{ duration: 0.8, ease: [0.7, 0, 0.3, 1] }}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: "50%", overflow: "hidden" }}
      >
        {/* bg div offset -50vw — starts at 0vw in viewport, panel clips it to right half */}
        <div style={{ ...bgDiv, left: "-50vw" }} />
        <div style={{ position: "absolute", inset: 0, background: "rgba(10,8,24,0.38)" }} />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            bottom: 0,
            width: 40,
            background: "linear-gradient(to left, transparent, rgba(0,0,0,0.55))",
          }}
        />
      </motion.div>

      {/* ── Gold seam glow — appears once panels meet ── */}
      <AnimatePresence>
        {isIn && (
          <motion.div
            initial={{ opacity: 0, scaleY: 0.3 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.35, delay: 0.55 }}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: "50%",
              width: 3,
              transform: "translateX(-50%)",
              background: "linear-gradient(to bottom, transparent 0%, rgba(255,209,102,0.9) 15%, #fff8d4 50%, rgba(255,209,102,0.9) 85%, transparent 100%)",
              boxShadow: "0 0 28px 12px rgba(255,209,102,0.55)",
              zIndex: 901,
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
