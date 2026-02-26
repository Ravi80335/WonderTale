// screens/onboarding/OnboardingFlow.tsx — Orchestrates screens 1a → 1b → 1c/1d → HOME

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import WelcomeScreen from './WelcomeScreen';
import ProfileSetup from './ProfileSetup';
import AccessibilitySetup from './AccessibilitySetup';
import CompanionNaming from './CompanionNaming';
import { useApp } from '../../context/AppContext';

type OnboardingStep = 'WELCOME' | 'PROFILE' | 'ACCESSIBILITY' | 'NAMING';

export default function OnboardingFlow() {
  const { completeOnboarding } = useApp();
  const [step, setStep] = useState<OnboardingStep>('WELCOME');

  return (
    <AnimatePresence mode="wait">
      {step === 'WELCOME' && (
        <motion.div key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
          <WelcomeScreen onContinue={() => setStep('PROFILE')} onParentTap={() => setStep('ACCESSIBILITY')} />
        </motion.div>
      )}
      {step === 'PROFILE' && (
        <motion.div key="profile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
          <ProfileSetup onComplete={() => setStep('NAMING')} />
        </motion.div>
      )}
      {step === 'ACCESSIBILITY' && (
        <motion.div key="accessibility" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          <AccessibilitySetup onSave={() => setStep('PROFILE')} onBack={() => setStep('WELCOME')} />
        </motion.div>
      )}
      {step === 'NAMING' && (
        <motion.div key="naming" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
          <CompanionNaming onComplete={completeOnboarding} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
