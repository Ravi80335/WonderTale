// components/CompanionPlaceholder.tsx — Animated companion placeholder
// TODO: Replace with Rive @rive-app/react-canvas when spark-companion.riv is available
// Spec: §4.5 + §7.4 Companion Character — all 12 Rive state machine states

import type { CompanionState } from '../types';

const EMOJI_MAP: Record<CompanionState, string> = {
  idle_home:           '🦊',
  listening_eager:     '🦊',
  listening_active:    '🦊',
  thinking:            '🤔',
  excited:             '🤩',
  casting_spell:       '✨',
  confused:            '😕',
  sleepy:              '😴',
  story_scared:        '😱',
  story_happy:         '😄',
  story_wonder:        '🌟',
  // Additional states from Spec §7.4
  listening_delighted: '🥰',
  story_idle:          '😊',
  story_curious:       '🧐',
  story_laughing:      '😂',
  story_sleepy:        '😪',
};

const IDLE_ANIMATION: Partial<Record<CompanionState, string>> = {
  idle_home:           `wt-pulse-scale 4s ease-in-out infinite`,
  listening_eager:     `wt-pulse-scale 2s ease-in-out infinite`,
  listening_delighted: `wt-pulse-scale 1.5s ease-in-out infinite`,
  listening_active:    `wt-pulse-scale 1s ease-in-out infinite`,
  story_idle:          `wt-breathe-opacity 4s ease-in-out infinite`,
  story_curious:       `wt-pulse-scale 3s ease-in-out infinite`,
  story_laughing:      `wt-bounce-up 0.3s ease-in-out 3`,
  story_sleepy:        `wt-breathe-opacity 5s ease-in-out infinite`,
  excited:             `wt-bounce-up 0.4s ease-in-out infinite alternate`,
  sleepy:              `wt-breathe-opacity 3s ease-in-out infinite`,
  casting_spell:       `wt-spin-slow 2s linear infinite`,
};

interface CompanionPlaceholderProps {
  state: CompanionState;
  size?: number; // px, default 240
  className?: string;
}

export default function CompanionPlaceholder({
  state = 'idle_home',
  size = 240,
  className = '',
}: CompanionPlaceholderProps) {
  const emoji = EMOJI_MAP[state] ?? '🦊';
  const animation = IDLE_ANIMATION[state];

  const fontSize = Math.round(size * 0.45);
  const glowSize = Math.round(size * 0.5);

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-label={`Companion: ${state}`}
    >
      {/* Ambient glow */}
      <div
        style={{
          position: 'absolute',
          width: glowSize,
          height: glowSize,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(240,183,117,0.18) 0%, transparent 70%)',
          animation: 'wt-cursor-glow 3s ease-in-out infinite',
        }}
      />
      {/* Companion emoji */}
      <span
        style={{
          fontSize: `${fontSize}px`,
          lineHeight: 1,
          display: 'block',
          animation,
          userSelect: 'none',
          filter: state === 'sleepy' ? 'brightness(0.7)' : undefined,
        }}
      >
        {emoji}
      </span>
    </div>
  );
}
