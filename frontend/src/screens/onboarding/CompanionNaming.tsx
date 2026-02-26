// screens/onboarding/CompanionNaming.tsx — Spec §4.4: Screen 1d

import { useState } from 'react';

import StarField from '../../components/StarField';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import { useApp } from '../../context/AppContext';

const NAME_SUGGESTIONS = ['Spark', 'Luna', 'Cosmo', 'Fable'] as const;

interface CompanionNamingProps {
  onComplete: () => void;
}

export default function CompanionNaming({ onComplete }: CompanionNamingProps) {
  const { updateProfile } = useApp();
  const [selected, setSelected] = useState<string>('Spark');
  const [custom, setCustom] = useState('');

  const finalName = custom.trim() || selected;

  const handleStart = () => {
    updateProfile({ companionName: finalName });
    // Brief 300ms delay for companion excited animation, then hand off
    // to the app-level curtain transition orchestrated in App.tsx
    setTimeout(onComplete, 300);
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'var(--wt-bg-story)',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        paddingTop: 'calc(48px + env(safe-area-inset-top))',
        paddingBottom: 'calc(32px + env(safe-area-inset-bottom))',
        paddingLeft: 24, paddingRight: 24,
        overflow: 'hidden',
      }}
    >
      <StarField count={40} />

      {/* Companion */}
      <CompanionPlaceholder state={custom.trim() || selected !== 'Spark' ? 'excited' : 'idle_home'} size={200} />

      {/* Intro text */}
      <div style={{ textAlign: 'center', marginTop: 24, marginBottom: 32, position: 'relative', zIndex: 1 }}>
        <p style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 22, fontWeight: 600, color: 'var(--wt-text-primary)', marginBottom: 8 }}>
          I'm your storytelling friend!
        </p>
        <p style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 20, color: 'var(--wt-text-secondary)', lineHeight: 1.5 }}>
          You can call me Spark, or<br />give me any name you like!
        </p>
      </div>

      {/* Name suggestion cards — 2×2 grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: '100%', maxWidth: 320, position: 'relative', zIndex: 1 }}>
        {NAME_SUGGESTIONS.map((n) => {
          const isSelected = selected === n && !custom.trim();
          return (
            <button
              key={n}
              onClick={() => { setSelected(n); setCustom(''); }}
              style={{
                height: 56,
                borderRadius: 'var(--wt-radius-md)',
                background: 'var(--wt-bg-surface)',
                color: 'var(--wt-text-primary)',
                fontFamily: 'var(--wt-font-primary)',
                fontSize: 17, fontWeight: 600,
                border: isSelected ? '2px solid var(--wt-accent-gold)' : '1px solid rgba(255,248,240,0.1)',
                cursor: 'pointer',
                boxShadow: isSelected ? 'var(--wt-glow-gold)' : 'none',
                opacity: !isSelected && custom.trim() ? 0.5 : 1,
                transform: isSelected ? 'scale(1.04)' : 'scale(1)',
                transition: 'all 300ms var(--wt-ease-bounce)',
              }}
            >
              {n}
            </button>
          );
        })}
      </div>

      {/* Optional custom input */}
      <div style={{ width: '100%', maxWidth: 320, marginTop: 16, position: 'relative', zIndex: 1 }}>
        <input
          type="text"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Or type a name…"
          maxLength={20}
          style={{
            width: '100%',
            background: 'var(--wt-bg-surface)',
            border: '1px solid rgba(255,248,240,0.12)',
            borderRadius: 'var(--wt-radius-md)',
            padding: '12px 16px',
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 16,
            color: 'var(--wt-text-primary)',
            outline: 'none',
          }}
        />
      </div>

      {/* CTA */}
      <button
        onClick={handleStart}
        style={{
          marginTop: 'auto',
          width: '100%',
          maxWidth: 320,
          height: 75,
          background: 'var(--wt-accent-gold)',
          color: 'var(--wt-text-on-accent)',
          fontFamily: 'var(--wt-font-primary)',
          fontSize: 20, fontWeight: 600,
          borderRadius: 'var(--wt-radius-lg)',
          border: 'none', cursor: 'pointer',
          boxShadow: '0 0 24px rgba(255,209,102,0.3)',
          position: 'relative', zIndex: 1,
        }}
      >
        Start My First Story! ✦
      </button>
    </div>
  );
}
