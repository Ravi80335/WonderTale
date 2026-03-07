// components/story/StreamingWord.tsx — Per-word kinetic typography
// Spec §5.2: 80ms opacity/transform/filter reveal, emotion CSS classes

import { useState, useEffect } from 'react';
import type { WordEmotion } from '../../types';

interface WordProps {
  text: string;
  emotion: WordEmotion;
  index: number;
  instant?: boolean;
}

export default function StreamingWord({ text, emotion, index, instant = false }: WordProps) {
  const [visible, setVisible] = useState(instant);
  useEffect(() => {
    if (instant) {
      setVisible(true);
      return;
    }
    const stagger = Math.min(index * 40, 400);
    const t = setTimeout(() => setVisible(true), stagger);
    return () => clearTimeout(t);
  }, [index, instant]);

  const markStyle =
    emotion === 'emphasis'
      ? { fontWeight: 700, color: 'rgba(251,186,15,0.97)' }
      : emotion === 'quoted'
      ? { fontStyle: 'italic' as const, color: 'rgba(255,230,170,0.92)' }
      : undefined;

  return (
    <span
      className={emotion && emotion !== 'emphasis' && emotion !== 'quoted' ? `wt-word-${emotion}` : undefined}
      style={{
        ...markStyle,
        display: 'inline',
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1)' : 'scale(0.92)',
        filter: visible ? 'blur(0px)' : 'blur(2px)',
        transition: 'opacity 80ms ease-out, transform 80ms ease-out, filter 80ms ease-out',
        marginRight: 0,
      }}
    >
      {text}
    </span>
  );
}
