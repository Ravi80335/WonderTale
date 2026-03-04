// screens/onboarding/CompanionNaming.tsx — Spec §4.4: Screen 1d
// Phase "joy": mascot_joy.lottie bursts in center-screen (loop=false).
// Phase "content": mascot floats in → text types out → buttons stagger in (200ms each).

import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import StarField from '../../components/StarField';
import LottiePlayer from '../../components/LottiePlayer';
import { useAuth } from "../../context/AuthContext";
import mascotJoyUrl from "../../assets/lottie/mascot_joy.lottie?url";
import mascotIdleLookAroundUrl from "../../assets/lottie/mascot_idle_look_around.lottie?url";

const NAME_SUGGESTIONS = ["Spark", "Luna", "Cosmo", "Fable"] as const;

const LINE_1 = "I'm your storytelling friend!";
const LINE_2 = "You can call me Spark, or give me any name you like!";
const CHAR_MS = 28; // ms per character
const TYPING_START_DELAY = 250; // let mascot entrance settle first

interface CompanionNamingProps {
  onComplete: () => void;
}

export default function CompanionNaming({ onComplete }: CompanionNamingProps) {
  const { updateProfile, profile } = useAuth();
  const [selected, setSelected] = useState<string>("Spark");
  const [custom, setCustom] = useState("");
  const [phase, setPhase] = useState<"joy" | "content">("joy");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Typing state
  const [typedLine1, setTypedLine1] = useState("");
  const [typedLine2, setTypedLine2] = useState("");
  const [buttonsReady, setButtonsReady] = useState(false);

  const finalName = custom.trim() || selected;

  const handleStart = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // Only call the API if the companion name actually changed.
      if (finalName !== profile.companionName) {
        await updateProfile({ companionName: finalName });
      }
      setTimeout(onComplete, 300);
    } catch {
      setSubmitError("Couldn't save. Please try again.");
      setIsSubmitting(false);
    }
  };

  // Start typewriter when content phase begins
  useEffect(() => {
    if (phase !== "content") return;

    setTypedLine1("");
    setTypedLine2("");
    setButtonsReady(false);

    // Declare in outer scope so cleanup can reach them via closure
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
  }, [phase]);

  return (
    <div style={{ position: "absolute", inset: 0, background: "transparent", overflow: "hidden" }}>
      <StarField count={40} />

      {/* ── Joy entrance — mascot bursts in center, plays once ── */}
      <AnimatePresence>
        {phase === "joy" && (
          <motion.div
            key="joy-stage"
            initial={{ opacity: 0, scale: 0.3, y: 80 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, y: "-33vh", scale: 0.67, transition: { duration: 0.55, ease: [0.25, 0.46, 0.45, 0.94] } }}
            transition={{ duration: 0.65, ease: [0.34, 1.56, 0.64, 1] }}
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 5,
            }}
          >
            <LottiePlayer
              src={mascotJoyUrl}
              loop={false}
              autoplay
              segment={[0, 60]}
              onComplete={() => setPhase("content")}
              style={{ width: 300, height: 300 }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Content — revealed after joy ── */}
      {phase === "content" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            paddingTop: "calc(40px + env(safe-area-inset-top))",
            paddingBottom: "calc(32px + env(safe-area-inset-bottom))",
            paddingLeft: 24,
            paddingRight: 24,
          }}
        >
          {/* Idle mascot floats in from top */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.38, duration: 0.3, ease: "easeIn" }}>
            <LottiePlayer src={mascotIdleLookAroundUrl} loop autoplay style={{ width: 200, height: 200 }} />
          </motion.div>

          {/* Typewriter text — reserve space so layout is stable */}
          <div
            style={{
              textAlign: "center",
              marginTop: 16,
              marginBottom: 28,
              position: "relative",
              zIndex: 1,
              minHeight: 88, // reserves space for both lines
            }}
          >
            <p
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 22,
                fontWeight: 600,
                color: "var(--wt-text-primary)",
                marginBottom: 8,
                minHeight: "1.4em",
              }}
            >
              {typedLine1}
              {typedLine1.length > 0 && typedLine1.length < LINE_1.length && <span style={{ opacity: 0.7, animation: "none" }}>|</span>}
            </p>
            <p
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 18,
                color: "var(--wt-text-secondary)",
                lineHeight: 1.55,
                minHeight: "1.55em",
              }}
            >
              {typedLine2}
              {typedLine1.length >= LINE_1.length && typedLine2.length < LINE_2.length && <span style={{ opacity: 0.7 }}>|</span>}
            </p>
          </div>

          {/* Name suggestion cards — stagger in after typing, 200ms apart */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 12,
              width: "100%",
              maxWidth: 320,
              position: "relative",
              zIndex: 1,
            }}
          >
            {NAME_SUGGESTIONS.map((n, idx) => {
              const isSelected = selected === n && !custom.trim();
              return (
                <motion.div
                  key={n}
                  initial={{ opacity: 0, y: 20 }}
                  animate={buttonsReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                  transition={{ delay: idx * 0.2, duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
                >
                  <button
                    onClick={() => {
                      setSelected(n);
                      setCustom("");
                    }}
                    style={{
                      width: "100%",
                      height: 56,
                      borderRadius: "var(--wt-radius-md)",
                      background: "var(--wt-bg-surface)",
                      color: "var(--wt-text-primary)",
                      fontFamily: "var(--wt-font-primary)",
                      fontSize: 17,
                      fontWeight: 600,
                      border: isSelected ? "2px solid var(--wt-accent-gold)" : "1px solid rgba(255,248,240,0.1)",
                      cursor: "pointer",
                      boxShadow: isSelected ? "var(--wt-glow-gold)" : "none",
                      opacity: !isSelected && custom.trim() ? 0.5 : 1,
                      transform: isSelected ? "scale(1.04)" : "scale(1)",
                      transition: "all 300ms var(--wt-ease-bounce)",
                    }}
                  >
                    {n}
                  </button>
                </motion.div>
              );
            })}
          </div>

          {/* Custom name input — floats in after last card (delay 4×200ms = 800ms) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={buttonsReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ delay: 4 * 0.2, duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ width: "100%", maxWidth: 320, marginTop: 14, position: "relative", zIndex: 1 }}
          >
            <input
              type="text"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Or type a name…"
              maxLength={20}
              style={{
                width: "100%",
                background: "var(--wt-bg-surface)",
                border: "1px solid rgba(255,248,240,0.12)",
                borderRadius: "var(--wt-radius-md)",
                padding: "12px 16px",
                fontFamily: "var(--wt-font-primary)",
                fontSize: 16,
                color: "var(--wt-text-primary)",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </motion.div>

          {/* CTA — floats in last (delay 5×200ms = 1000ms) */}
          {submitError && (
            <p style={{
              fontFamily: "var(--wt-font-primary)",
              fontSize: 13,
              color: "#ff6b6b",
              textAlign: "center",
              marginTop: 8,
              position: "relative",
              zIndex: 1,
            }}>
              {submitError}
            </p>
          )}
          <motion.button
            initial={{ opacity: 0, y: 32 }}
            animate={buttonsReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 32 }}
            transition={{ delay: 5 * 0.2, duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
            onClick={handleStart}
            disabled={isSubmitting}
            style={{
              marginTop: "auto",
              width: "100%",
              maxWidth: 320,
              height: 75,
              background: "var(--wt-accent-gold)",
              color: "var(--wt-text-on-accent)",
              fontFamily: "var(--wt-font-primary)",
              fontSize: 20,
              fontWeight: 600,
              borderRadius: "var(--wt-radius-lg)",
              border: "none",
              cursor: isSubmitting ? "not-allowed" : "pointer",
              boxShadow: "0 0 24px rgba(255,209,102,0.3)",
              opacity: isSubmitting ? 0.5 : 1,
              position: "relative",
              zIndex: 1,
            }}
          >
            {isSubmitting ? "Saving…" : "Start My First Story! ✦"}
          </motion.button>
        </div>
      )}
    </div>
  );
}
