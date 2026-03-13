// screens/onboarding/ProfileSetup.tsx — Spec §4.2: Screen 1b
// 3-step wizard: Name → Age → Interests

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import LottiePlayer from "../../components/LottiePlayer";
import StarField from "../../components/StarField";
import { useAuth } from "../../context/AuthContext";
import mascotIdleUrl from "../../assets/lottie/mascot_idle.lottie?url";
import mascotIdleLookAroundUrl from "../../assets/lottie/mascot_idle_look_around.lottie?url";
import interestDinos from "../../assets/interests/1.png";
import interestSpace from "../../assets/interests/2.png";
import interestOcean from "../../assets/interests/3.png";
import interestAnimals from "../../assets/interests/4.png";
import interestFairy from "../../assets/interests/5.png";
import interestHeroes from "../../assets/interests/6.png";
import interestScience from "../../assets/interests/7.png";
import interestMusic from "../../assets/interests/8.png";

// ── Step data ──────────────────────────────────────

const AGE_OPTIONS = [4, 5, 6, 7, 8, 9, 10, "10+"] as const;

interface InterestOption {
  image: string;
  label: string;
  key: string;
}

const INTERESTS: InterestOption[] = [
  { image: interestDinos, label: "Dinos", key: "dinosaurs" },
  { image: interestSpace, label: "Space", key: "space" },
  { image: interestOcean, label: "Ocean", key: "ocean" },
  { image: interestAnimals, label: "Animals", key: "animals" },
  { image: interestFairy, label: "Fairy", key: "fairy-tales" },
  { image: interestHeroes, label: "Heroes", key: "heroes" },
  { image: interestScience, label: "Science", key: "science" },
  { image: interestMusic, label: "Music", key: "music" },
];

// ── Component ──────────────────────────────────────

interface ProfileSetupProps {
  onComplete: () => void;
}

export default function ProfileSetup({ onComplete }: ProfileSetupProps) {
  const { signup } = useAuth();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [shouldFocusNameInput, setShouldFocusNameInput] = useState(false);
  const [name, setName] = useState('');
  const [age, setAge] = useState<number>(6);
  const [interests, setInterests] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const progressDots = [0, 1, 2].map((i) => (
    <div
      key={i}
      style={{
        width: 8,
        height: 8,
        borderRadius: "50%",
        backgroundColor: i === step ? "var(--wt-accent-gold)" : i < step ? "var(--wt-accent-amber)" : "rgba(255,248,240,0.2)",
        transition: "background-color 300ms",
      }}
    />
  ));

  const handleNext = async () => {
    if (step === 0) {
      if (!name.trim()) return;
      setStep(1);
    } else if (step === 1) {
      setStep(2);
    } else {
      if (interests.length === 0) return;
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        // Single API call at the very end of ProfileSetup — saves name, age, and interests together.
        await signup({ name: name.trim(), age, interests });
        onComplete();
      } catch {
        setSubmitError("Couldn't save your profile. Please check your connection and try again.");
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const slideVariants = {
    enter: { x: 60, opacity: 0 },
    center: { x: 0, opacity: 1 },
    exit: { x: -60, opacity: 0 },
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "transparent",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <StarField count={30} />

      {/* Header: companion small + progress dots */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "calc(16px + env(safe-area-inset-top)) 24px 0",
          position: "relative",
          zIndex: 2,
        }}
      >
        <LottiePlayer key={step} src={step === 0 ? mascotIdleUrl : mascotIdleLookAroundUrl} loop style={{ width: 64, height: 64 }} />
        <div style={{ display: "flex", gap: 6 }}>{progressDots}</div>
      </div>

      {/* Step content */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "24px 24px 0", position: "relative", zIndex: 2, overflow: "hidden" }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
            onAnimationStart={() => {
              if (step === 0) setShouldFocusNameInput(false);
            }}
            onAnimationComplete={() => {
              if (step === 0) setShouldFocusNameInput(true);
            }}
            style={{ flex: 1, display: "flex", flexDirection: "column" }}
          >
            {step === 0 && <StepName name={name} setName={setName} childName={name} shouldFocus={shouldFocusNameInput} />}
            {step === 1 && <StepAge age={age} setAge={setAge} childName={name} />}
            {step === 2 && <StepInterests interests={interests} setInterests={setInterests} childName={name} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* CTA */}
      <div
        style={{
          padding: "16px 24px calc(32px + env(safe-area-inset-bottom))",
          position: "relative",
          zIndex: 2,
        }}
      >
        {/* Show CTA for step 0 and 1 always; step 2 only if 1+ interest selected */}
        {(step < 2 || interests.length > 0) && (
          <>
            {submitError && (
              <p style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 13,
                color: "#ff6b6b",
                textAlign: "center",
                marginBottom: 8,
              }}>
                {submitError}
              </p>
            )}
            <motion.button
              initial={step === 2 ? { opacity: 0, y: 20 } : false}
              animate={{ opacity: 1, y: 0 }}
              onClick={handleNext}
              disabled={(step === 0 && !name.trim()) || isSubmitting}
              style={{
                width: "100%",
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
                opacity: (step === 0 && !name.trim()) || isSubmitting ? 0.5 : 1,
              }}
            >
              {isSubmitting ? "Saving…" : step === 2 ? "Let's start! ✦" : "Next →"}
            </motion.button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Sub-steps ──────────────────────────────────────

function StepName({
  name,
  setName,
  childName,
  shouldFocus,
}: {
  name: string;
  setName: (v: string) => void;
  childName: string;
  shouldFocus: boolean;
}) {
  void childName;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!shouldFocus) return;

    const focusTimeout = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);

    return () => window.clearTimeout(focusTimeout);
  }, [shouldFocus]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32, paddingTop: 24 }}>
      <h2
        style={{
          fontFamily: "var(--wt-font-display)",
          fontSize: 28,
          fontWeight: 700,
          color: "var(--wt-text-primary)",
          textAlign: "center",
        }}
      >
        What's your name?
      </h2>
      <input
        ref={inputRef}
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Your name…"
        style={{
          width: "100%",
          background: "var(--wt-bg-surface)",
          border: "none",
          borderBottom: "2px solid var(--wt-accent-amber)",
          borderRadius: "var(--wt-radius-md)",
          padding: "16px 20px",
          fontFamily: "var(--wt-font-primary)",
          fontSize: 36,
          fontWeight: 400,
          color: "var(--wt-text-primary)",
          textAlign: "center",
          outline: "none",
        }}
      />
      {/* Voice alternative — TODO: connect to useAudioCapture */}
      {/* <div style={{ textAlign: 'center', color: 'var(--wt-accent-amber)', fontSize: 14, opacity: 0.7 }}>
        🎤 Say your name
      </div> */}
    </div>
  );
}

function StepAge({ age, setAge, childName }: { age: number; setAge: (v: number) => void; childName: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32, paddingTop: 24 }}>
      <h2 style={{
        fontFamily: 'var(--wt-font-display)', fontSize: 28, fontWeight: 700,
        color: 'var(--wt-text-primary)', textAlign: 'center',
      }}>
        How old are you{childName ? `, ${childName}` : ''}?
      </h2>
      {/* Age buttons arranged in rows: 4 5 6 / 7 8 / 9 10 10+ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
        {[AGE_OPTIONS.slice(0, 3), AGE_OPTIONS.slice(3, 5), AGE_OPTIONS.slice(5)].map((row, ri) => (
          <div key={ri} style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
            {row.map((a) => {
              const val = a === '10+' ? 10 : Number(a);
              const isSelected = age === val;
              return (
                <button
                  key={a}
                  onClick={() => { setAge(val); }}
                  style={{
                    width: 80, height: 80, borderRadius: '50%',
                    background: isSelected ? 'var(--wt-accent-gold)' : 'var(--wt-bg-surface)',
                    color: isSelected ? 'var(--wt-text-on-accent)' : 'var(--wt-text-primary)',
                    fontFamily: 'var(--wt-font-primary)',
                    fontSize: 22, fontWeight: 700,
                    border: isSelected ? 'none' : '2px solid rgba(255,248,240,0.1)',
                    cursor: 'pointer',
                    boxShadow: isSelected ? 'var(--wt-glow-gold)' : 'none',
                    transform: isSelected ? 'scale(1.1)' : 'scale(1)',
                    transition: 'all 300ms var(--wt-ease-bounce)',
                  }}
                >
                  {a}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function StepInterests({
  interests,
  setInterests,
  childName,
}: {
  interests: string[];
  setInterests: (v: string[]) => void;
  childName: string;
}) {
  const toggle = (key: string) => {
    if (interests.includes(key)) {
      if (interests.length === 1) return; // keep at least 1
      setInterests(interests.filter((k) => k !== key));
    } else if (interests.length < 4) {
      setInterests([...interests, key]);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingTop: 24 }}>
      <h2 style={{
        fontFamily: 'var(--wt-font-display)', fontSize: 28, fontWeight: 700,
        color: 'var(--wt-text-primary)', textAlign: 'center',
      }}>
        What do you love{childName ? `, ${childName}` : ''}?
      </h2>
      {/* 3-column grid of interest cards — 108×120px each */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(3, 108px)',
        gap: 12, justifyContent: 'center',
      }}>
        {INTERESTS.map((item) => {
          const selected = interests.includes(item.key);
          return (
            <button
              key={item.key}
              onClick={() => toggle(item.key)}
              style={{
                width: 108,
                height: 148,
                borderRadius: "var(--wt-radius-md)",
                // background: 'var(--wt-bg-secondary)',
                border: selected ? "3px solid var(--wt-accent-gold)" : "1px solid rgba(255,248,240,0.0)",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-end",
                // padding: "0 0 10px",
                overflow: "hidden",
                boxShadow: selected ? "var(--wt-glow-gold)" : "none",
                transform: selected ? "scale(1.05)" : "scale(1)",
                transition: "all 200ms var(--wt-ease-bounce)",
                position: "relative",
              }}
            >
              <img
                src={item.image}
                alt={item.label}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  width: "100%",
                  height: "148px",
                  objectFit: "cover",
                  objectPosition: "center top",
                  display: "block",
                }}
              />
              {/* <span style={{
                position: 'relative', zIndex: 1,
                fontFamily: 'var(--wt-font-primary)', fontSize: 13, fontWeight: 600,
                color: 'var(--wt-text-primary)',
              }}>
                {item.label}
              </span> */}
            </button>
          );
        })}
      </div>
    </div>
  );
}
