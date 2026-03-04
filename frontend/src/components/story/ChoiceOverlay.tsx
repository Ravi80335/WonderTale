// components/story/ChoiceOverlay.tsx — Spec §6.3
// Two 160×220px cards with fly-in animations, companion top-center

import { useState } from 'react';
import { motion } from 'framer-motion';
import CompanionPlaceholder from '../CompanionPlaceholder';

export interface ChoiceOption { label: string; description: string; story_direction?: string }

const CHOICE_EMOJIS = ['🐋', '🏝️', '🐉', '🌲'];

interface Props {
  choices: ChoiceOption[];
  onSelect: (idx: number) => void;
}

export default function ChoiceOverlay({ choices, onSelect }: Props) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const handleSelect = (idx: number) => {
    setSelectedIdx(idx);
    setTimeout(() => onSelect(idx), 900);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        zIndex: 'var(--wt-z-modal)' as unknown as number,
        gap: 24, padding: '0 24px',
      }}
    >
      <motion.div
        initial={{ scale: 0.5, opacity: 0, y: -20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ delay: 0.15, type: 'spring', stiffness: 260, damping: 20 }}
      >
        <CompanionPlaceholder state="listening_eager" size={160} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
        style={{
          fontFamily: 'var(--wt-font-display)', fontSize: 20, fontWeight: 700,
          color: 'var(--wt-text-primary)', textAlign: 'center',
          textShadow: '0 2px 8px rgba(0,0,0,0.5)',
        }}
      >
        What should happen next?
      </motion.p>

      <div style={{ display: 'flex', gap: 24 }}>
        {choices.map((c, i) => {
          const isSelected = selectedIdx === i;
          const isOther = selectedIdx !== null && selectedIdx !== i;
          return (
            <motion.button
              key={i}
              initial={{ x: i === 0 ? -200 : 200, opacity: 0, scale: 0.8 }}
              animate={
                isSelected ? { scale: 1.05, opacity: 1, x: 0 }
                : isOther ? { opacity: 0, scale: 0.7, x: i === 0 ? -160 : 160 }
                : { x: 0, opacity: 1, scale: 1, y: [0, -4, 0] }
              }
              transition={
                isSelected ? { duration: 0.35 }
                : isOther ? { duration: 0.3 }
                : {
                    y: { duration: 3, repeat: Infinity, ease: 'easeInOut', delay: i * 1.5 },
                    x: { type: 'spring', stiffness: 200, damping: 20, delay: i * 0.12 },
                  }
              }
              onClick={() => handleSelect(i)}
              disabled={selectedIdx !== null}
              style={{
                width: 160, height: 220,
                borderRadius: 'var(--wt-radius-lg)',
                background: 'var(--wt-bg-secondary)',
                border: isSelected ? '2px solid var(--wt-accent-gold)' : '2px solid rgba(255,248,240,0.15)',
                boxShadow: isSelected
                  ? '0 0 32px rgba(255,209,102,0.6), 0 12px 40px rgba(0,0,0,0.5)'
                  : '0 8px 32px rgba(0,0,0,0.4)',
                cursor: selectedIdx !== null ? 'default' : 'pointer',
                display: 'flex', flexDirection: 'column',
                padding: 0, overflow: 'hidden',
                backdropFilter: 'blur(8px)',
              }}
            >
              <div style={{
                height: '60%', width: '100%',
                background: 'linear-gradient(135deg, rgba(45,53,97,0.9) 0%, rgba(26,31,58,0.9) 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderBottom: '1px solid rgba(255,248,240,0.08)',
                fontSize: 56,
              }}>
                {CHOICE_EMOJIS[i] ?? '✨'}
              </div>
              <div style={{
                height: '40%', width: '100%', padding: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <span style={{
                  fontFamily: 'var(--wt-font-primary)', fontSize: 18, fontWeight: 600,
                  color: 'var(--wt-text-primary)', textAlign: 'center', lineHeight: 1.2,
                }}>
                  {c.label}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
