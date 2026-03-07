// screens/onboarding/OnboardingFlow.tsx — Orchestrates screens 1a → 1b → 1c/1d → HOME
// The hero illustration background lives in App.tsx as a persistent layer.
// This component owns: gradient overlay, step content, and background pan notifications.

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import WelcomeScreen from './WelcomeScreen';
import ProfileSetup from './ProfileSetup';
import AccessibilitySetup from './AccessibilitySetup';
import CompanionNaming from './CompanionNaming';
import { useApp } from '../../context/AppContext';

type OnboardingStep = 'WELCOME' | 'PROFILE' | 'ACCESSIBILITY' | 'NAMING';

// Each step reveals a different part of the illustration's horizontal panorama.
// Horizontal pan is capped at +30% from the initial WELCOME position (22% → 52%).
// WELCOME position is also used by App.tsx for SplashScreen — keep in sync.
export const WELCOME_BG_POSITION = '25% 65%';
export const PROFILE_BG_POSITION = '33% 55%';

const STEP_POSITION: Record<OnboardingStep, string> = {
  WELCOME:       WELCOME_BG_POSITION,  // 22%
  PROFILE:       PROFILE_BG_POSITION,  // +15% from WELCOME
  ACCESSIBILITY: '40% 60%',            // slight shift from WELCOME (side-step)
  NAMING:        '55% 48%',            // +30% max from WELCOME
};

// Gradient overlay per step — ACCESSIBILITY gets a heavier veil (it's parent-facing)
const STEP_OVERLAY: Record<OnboardingStep, string> = {
  WELCOME:
    'linear-gradient(180deg, rgba(10,8,24,0.45) 0%, rgba(10,8,24,0.56) 45%, rgba(10,8,24,0.68) 100%)',
  PROFILE:
    'linear-gradient(180deg, rgba(10,8,24,0.50) 0%, rgba(10,8,24,0.61) 45%, rgba(10,8,24,0.72) 100%)',
  ACCESSIBILITY:
    'rgba(10, 8, 24, 0.94)',
  NAMING:
    'linear-gradient(180deg, rgba(10,8,24,0.48) 0%, rgba(10,8,24,0.59) 45%, rgba(10,8,24,0.70) 100%)',
};

interface OnboardingFlowProps {
  // Notifies App.tsx to pan the persistent background illustration
  onBgChange: (pos: string) => void;
}

export default function OnboardingFlow({ onBgChange }: OnboardingFlowProps) {
  const { completeOnboarding } = useApp();
  const [step, setStep] = useState<OnboardingStep>('WELCOME');

  const goTo = (next: OnboardingStep) => {
    setStep(next);
    onBgChange(STEP_POSITION[next]);
  };

  return (
    <div style={{ position: 'absolute', inset: 0 }}>

      {/* ── Gradient overlay — sits over App.tsx's illustration layer ── */}
      <div
        style={{
          position: 'absolute', inset: 0,
          background: STEP_OVERLAY[step],
          transition: 'background 0.5s ease',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* ── Step content ─────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {step === 'WELCOME' && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{ position: 'absolute', inset: 0, zIndex: 1 }}
          >
            <WelcomeScreen
              onContinue={() => goTo('PROFILE')}
              onParentTap={() => goTo('ACCESSIBILITY')}
            />
          </motion.div>
        )}

        {step === 'PROFILE' && (
          <motion.div
            key="profile"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{ position: 'absolute', inset: 0, zIndex: 1 }}
          >
            <ProfileSetup onComplete={() => goTo('NAMING')} />
          </motion.div>
        )}

        {step === 'ACCESSIBILITY' && (
          <motion.div
            key="accessibility"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            style={{ position: 'absolute', inset: 0, zIndex: 1 }}
          >
            <AccessibilitySetup
              onSave={() => goTo('PROFILE')}
              onBack={() => goTo('WELCOME')}
            />
          </motion.div>
        )}

        {step === 'NAMING' && (
          <motion.div
            key="naming"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{ position: 'absolute', inset: 0, zIndex: 1 }}
          >
            <CompanionNaming onComplete={() => completeOnboarding("VOICE_INPUT")} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Journey progress bar (top edge) ────────────────
           Thin bar that fills as the user advances steps.
           Stays above all content, never blocks any CTA.   */}
      {step !== 'ACCESSIBILITY' && (
        <div
          style={{
            position: 'absolute',
            top: 0, left: 0, right: 0,
            height: 3,
            background: 'rgba(255,244,220,0.12)',
            zIndex: 200,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              height: '100%',
              background: 'var(--wt-accent-gold)',
              width: step === 'WELCOME' ? '33%' : step === 'PROFILE' ? '66%' : '100%',
              transition: 'width 1.0s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
              boxShadow: '0 0 8px rgba(245,208,96,0.6)',
            }}
          />
        </div>
      )}
    </div>
  );
}
