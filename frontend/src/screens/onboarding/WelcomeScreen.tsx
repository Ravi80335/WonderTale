// screens/onboarding/WelcomeScreen.tsx — Spec §4.1: Screen 1a

import { motion } from 'framer-motion';
import StarField from '../../components/StarField';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';

interface WelcomeScreenProps {
  onContinue: () => void;  // → ProfileSetup (Screen 1b)
  onParentTap: () => void; // → AccessibilitySetup (Screen 1c)
}

export default function WelcomeScreen({ onContinue, onParentTap }: WelcomeScreenProps) {

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--wt-bg-story)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 'calc(48px + env(safe-area-inset-top))',
        paddingBottom: 'calc(32px + env(safe-area-inset-bottom))',
        paddingLeft: 24,
        paddingRight: 24,
        overflow: 'hidden',
      }}
    >
      {/* Animated star field background */}
      <StarField count={50} />

      {/* Companion entry */}
      <motion.div
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.3, duration: 0.8, ease: [0.34, 1.56, 0.64, 1] }}
        style={{ marginTop: 'auto' }}
      >
        <CompanionPlaceholder state="excited" size={240} />
      </motion.div>

      {/* Text */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.1, duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        style={{ textAlign: 'center', marginTop: 'var(--wt-space-lg)', marginBottom: 'auto' }}
      >
        <h2
          style={{
            fontFamily: 'var(--wt-font-display)',
            fontSize: 28,
            fontWeight: 700,
            color: 'var(--wt-text-primary)',
            lineHeight: 1.25,
            marginBottom: 8,
          }}
        >
          Hi there! I'm Spark!
        </h2>
        <p
          style={{
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 20,
            fontWeight: 400,
            color: 'var(--wt-text-secondary)',
            lineHeight: 1.65,
          }}
        >
          I love telling stories.
        </p>
      </motion.div>

      {/* Bottom actions */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.4, duration: 0.4 }}
        style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}
      >
        {/* CTA button — Let's Go! ✦ */}
        <button
          onClick={onContinue}
          style={{
            width: '100%',
            height: 75,
            background: 'var(--wt-accent-gold)',
            color: 'var(--wt-text-on-accent)',
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 22,
            fontWeight: 600,
            borderRadius: 'var(--wt-radius-lg)',
            border: 'none',
            cursor: 'pointer',
            boxShadow: '0 0 24px rgba(255,209,102,0.3)',
            transition: 'transform 100ms ease, box-shadow 100ms ease',
          }}
          onMouseDown={(e) => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(0.96)'; }}
          onMouseUp={(e) => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)'; }}
          onTouchStart={(e) => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(0.96)'; }}
          onTouchEnd={(e) => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)'; }}
        >
          Let's Go! ✦
        </button>

        {/* Parent link */}
        <button
          onClick={onParentTap}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 16,
            color: 'var(--wt-text-muted)',
            textDecoration: 'underline',
            textUnderlineOffset: 3,
            padding: '8px 16px',
            minHeight: 40,
          }}
        >
          I'm a parent →
        </button>
      </motion.div>
    </div>
  );
}
