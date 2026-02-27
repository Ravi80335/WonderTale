// screens/story/LivingStorybookScreen.tsx — Spec §5.2 + §6: Screen 4 (Core Experience)
// Layer stack: z1 Illustration → z5 Particles → z10 TextPanel → z12 Progress → z20 CompanionMini → z30 Controls → z40 Interruption → z50 Choice/Research

import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AmbientParticles from '../../components/AmbientParticles';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import AudioWaveform from '../../components/AudioWaveform';
import { useApp } from '../../context/AppContext';
import type { StoryBookSubState, WordEmotion, AmbientScene } from '../../types';

// ── StreamingWord — per-word animated span ─────────────

interface WordProps {
  text: string;
  emotion: WordEmotion;
  index: number; // for stagger delay
}

function StreamingWord({ text, emotion, index }: WordProps) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    // Stagger each word's entry by its index (capped at 400ms max stagger)
    const stagger = Math.min(index * 40, 400);
    const t = setTimeout(() => setVisible(true), stagger);
    return () => clearTimeout(t);
  }, [index]);

  const emotionClass = emotion ? `wt-word-${emotion}` : '';

  return (
    <span
      className={emotionClass}
      style={{
        display: 'inline',
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1)' : 'scale(0.92)',
        filter: visible ? 'blur(0px)' : 'blur(2px)',
        transition: `opacity 80ms ease-out, transform 80ms ease-out, filter 80ms ease-out`,
        marginRight: '0.28em',
      }}
    >
      {text}
    </span>
  );
}

// ── MagicCursor — glowing amber dot with Canvas sparkle trail ──────────────────

function MagicCursor({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            display: 'inline-block',
            width: 8, height: 8,
            borderRadius: '50%',
            backgroundColor: 'var(--wt-accent-amber)',
            boxShadow: '0 0 12px rgba(240,183,117,0.8), 0 0 24px rgba(240,183,117,0.4)',
            animation: 'wt-cursor-glow 2s ease-in-out infinite',
            verticalAlign: 'middle',
            marginLeft: 4,
            // Trailing sparkle dots via CSS pseudo-elements aren't possible here,
            // but we add a second subtle glow ring for visual depth
            outline: '2px solid rgba(240,183,117,0.15)',
            outlineOffset: '3px',
          }}
        />
      )}
    </AnimatePresence>
  );
}

// ── Magic Wand active-invitation sparkle orbit ─────────────────────────────────

function WandSparkles({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {[0, 1, 2, 3].map(i => (
        <motion.div
          key={i}
          animate={{
            rotate: 360,
          }}
          transition={{ duration: 2 + i * 0.3, repeat: Infinity, ease: 'linear', delay: i * 0.5 }}
          style={{
            position: 'absolute',
            inset: -8,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
          }}
        >
          <motion.div
            animate={{ opacity: [0.6, 1, 0.6], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.4 }}
            style={{
              width: 6, height: 6, borderRadius: '50%',
              background: 'var(--wt-accent-gold)',
              boxShadow: '0 0 8px rgba(255,209,102,0.9)',
              marginTop: -3,
            }}
          />
        </motion.div>
      ))}
    </div>
  );
}

// ── ChoiceOverlay — Spec §6.3 ──────────────────────────────────────────────────

interface ChoiceOption { label: string; description: string }

function ChoiceOverlay({
  choices,
  onSelect,
}: { choices: ChoiceOption[]; onSelect: (idx: number) => void }) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const CHOICE_EMOJIS = ['🐋', '🏝️', '🐉', '🌲'];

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
      {/* Companion asking for choice */}
      <motion.div
        initial={{ scale: 0.5, opacity: 0, y: -20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ delay: 0.15, type: 'spring', stiffness: 260, damping: 20 }}
      >
        <CompanionPlaceholder state="listening_eager" size={160} />
      </motion.div>

      {/* Choice prompt */}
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

      {/* Choice cards — 160×220px per spec */}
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
                    x: { type: 'spring', stiffness: 200, damping: 20, delay: i * 0.12 }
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
              {/* Illustration Zone — top 60% */}
              <div style={{
                height: '60%', width: '100%',
                background: `linear-gradient(135deg, rgba(45,53,97,0.9) 0%, rgba(26,31,58,0.9) 100%)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderBottom: '1px solid rgba(255,248,240,0.08)',
                fontSize: 56,
              }}>
                {CHOICE_EMOJIS[i] ?? '✨'}
              </div>
              {/* Label Zone — bottom 40% */}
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

// ── InterruptionOverlay — Spec §6.2 ───────────────────────────────────────────
// Fix: pointer-events ONLY on the glow layer (none); the buttons work

function InterruptionOverlay({ onDismiss }: { onDismiss: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0,
        zIndex: 'var(--wt-z-overlay)' as unknown as number,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'flex-start',
        paddingTop: 72, gap: 20,
      }}
    >
      {/* Golden edge glow — pointer-events: none so clicks pass through */}
      <div
        style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          boxShadow: 'inset 0 0 70px rgba(255,209,102,0.35)',
          borderRadius: 0,
        }}
      />

      {/* Companion expands to 180px, center-top per spec */}
      <motion.div
        layout
        initial={{ scale: 0.35, y: -50, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 280, damping: 22, delay: 0.1 }}
        style={{ position: 'relative', zIndex: 2 }}
      >
        <CompanionPlaceholder state="listening_delighted" size={180} />
      </motion.div>

      {/* Companion greeting */}
      <motion.p
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        style={{
          fontFamily: 'var(--wt-font-display)', fontSize: 22, fontWeight: 700,
          color: 'var(--wt-accent-gold)', textAlign: 'center',
          textShadow: '0 0 20px rgba(255,209,102,0.4)',
          zIndex: 2, padding: '0 32px',
        }}
      >
        What's on your mind?
      </motion.p>

      {/* Listening waveform */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        style={{ zIndex: 2 }}
      >
        <AudioWaveform amplitudes={Array(15).fill(0.2)} active />
      </motion.div>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Continue story button — pointer-events: all */}
      <motion.button
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        whileTap={{ scale: 0.96 }}
        onClick={onDismiss}
        style={{
          marginBottom: 'calc(100px + env(safe-area-inset-bottom))',
          padding: '0 40px', height: 56,
          borderRadius: 'var(--wt-radius-full)',
          background: 'rgba(45,53,97,0.85)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,248,240,0.15)',
          color: 'var(--wt-text-primary)',
          fontFamily: 'var(--wt-font-primary)', fontSize: 16, fontWeight: 500,
          cursor: 'pointer', zIndex: 2,
          boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
        }}
      >
        Continue story →
      </motion.button>
    </motion.div>
  );
}

// ── ResearchOverlay — Enchanted Encyclopedia Spec §6.4 ─────────────────────────

function ResearchOverlay({ fact, onDismiss }: { fact: string; onDismiss: () => void }) {
  const [phase, setPhase] = useState<'APPEAR' | 'SEARCH' | 'FOUND'>('APPEAR');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('SEARCH'), 1000);
    const t2 = setTimeout(() => setPhase('FOUND'), 4000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0,
        zIndex: 'var(--wt-z-modal)' as unknown as number,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: 'rgba(10,10,22,0.75)',
        backdropFilter: 'blur(6px)',
      }}
    >
      {/* Companion — curious/scholar mode */}
      <motion.div
        initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', damping: 18 }}
        style={{ position: 'absolute', top: 60 }}
      >
        <CompanionPlaceholder state="story_curious" size={120} />
      </motion.div>

      {/* Enchanted Encyclopedia book */}
      <motion.div
        initial={{ scale: 0, rotate: -15, opacity: 0 }}
        animate={{
          scale: 1, rotate: 0, opacity: 1,
          boxShadow: phase === 'SEARCH'
            ? ['0 0 40px rgba(255,209,102,0.8)', '0 0 80px rgba(255,209,102,0.3)', '0 0 40px rgba(255,209,102,0.8)']
            : '0 20px 40px rgba(0,0,0,0.6)',
        }}
        transition={{ type: 'spring', damping: 14, stiffness: 200 }}
        style={{
          width: 200, height: 140,
          background: 'linear-gradient(135deg, #8B6B3D 0%, #6B4E28 40%, #5A3E20 100%)',
          borderRadius: 12,
          border: '3px solid #C4992A',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          position: 'relative', zIndex: 2, marginBottom: 32,
          marginTop: 160,
          overflow: 'hidden',
        }}
      >
        {/* Book spine decoration */}
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 20,
          background: 'rgba(0,0,0,0.3)',
          borderRight: '1px solid rgba(196,153,42,0.3)',
        }} />
        {/* Glowing clasp */}
        <div style={{
          position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
          width: 12, height: 12, borderRadius: '50%',
          background: '#FFD166',
          boxShadow: '0 0 12px rgba(255,209,102,0.9)',
        }} />
        {/* Content area */}
        <div style={{ textAlign: 'center' }}>
          {phase === 'APPEAR' && (
            <motion.span
              animate={{ opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              style={{ fontSize: 48 }}
            >📚</motion.span>
          )}
          {phase === 'SEARCH' && (
            <motion.div
              animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1.15, 0.9] }}
              transition={{ duration: 0.8, repeat: Infinity }}
              style={{ fontSize: 52, filter: 'drop-shadow(0 0 12px #FFD166)' }}
            >
              🦋
            </motion.div>
          )}
          {phase === 'FOUND' && (
            <motion.span
              initial={{ scale: 0 }} animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300 }}
              style={{ fontSize: 48 }}
            >📖</motion.span>
          )}
        </div>
      </motion.div>

      {/* Fact Card — Spec §6.4 Phase 6 */}
      <AnimatePresence>
        {phase === 'FOUND' && (
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', damping: 18, stiffness: 250 }}
            style={{
              width: 320, padding: '16px 20px',
              background: 'rgba(26,31,58,0.95)',
              border: '2px solid rgba(255,209,102,0.35)',
              borderRadius: 'var(--wt-radius-lg)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              display: 'flex', flexDirection: 'column',
              gap: 12, position: 'relative', zIndex: 10,
            }}
          >
            {/* "Did you know?" badge */}
            <div style={{
              background: 'var(--wt-accent-amber)', color: 'var(--wt-text-on-accent)',
              padding: '4px 12px', borderRadius: 20,
              fontFamily: 'var(--wt-font-primary)', fontSize: 12, fontWeight: 700,
              alignSelf: 'flex-start',
            }}>
              Did you know?
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <span style={{ fontSize: 36, flexShrink: 0 }}>🐋</span>
              <p style={{
                fontFamily: 'var(--wt-font-primary)', fontSize: 17, fontWeight: 600,
                color: 'var(--wt-accent-gold)', lineHeight: 1.5, margin: 0,
              }}>
                {fact}
              </p>
            </div>

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={onDismiss}
              style={{
                marginTop: 4, height: 44, borderRadius: 'var(--wt-radius-full)',
                background: 'rgba(255,248,240,0.08)',
                border: '1px solid rgba(255,248,240,0.15)',
                color: 'var(--wt-text-primary)', cursor: 'pointer',
                fontFamily: 'var(--wt-font-primary)', fontSize: 15, fontWeight: 500,
              }}
            >
              Back to story ✦
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── StoryCrystal — enhanced loading state ──────────────────────────────────────

function StoryCrystal() {
  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 'var(--wt-z-overlay)' as unknown as number,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      background: 'var(--wt-bg-story)',
    }}>
      {/* Outer orbit ring */}
      <div style={{ position: 'relative', width: 140, height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {/* Orbiting dots */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
          <motion.div
            key={i}
            animate={{ rotate: 360 }}
            transition={{ duration: 4 + i * 0.3, repeat: Infinity, ease: 'linear', delay: -i * 0.5 }}
            style={{
              position: 'absolute',
              width: 140, height: 140,
              display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
            }}
          >
            <motion.div
              animate={{
                opacity: [0.4, 1, 0.4],
                scale: [0.7, 1.1, 0.7],
              }}
              transition={{ duration: 1.5 + i * 0.2, repeat: Infinity, delay: i * 0.2 }}
              style={{
                width: 7, height: 7, borderRadius: '50%',
                background: i % 2 === 0 ? 'var(--wt-accent-gold)' : 'var(--wt-accent-periwinkle)',
                boxShadow: `0 0 10px ${i % 2 === 0 ? 'rgba(255,209,102,0.8)' : 'rgba(139,159,212,0.8)'}`,
                marginTop: -3,
              }}
            />
          </motion.div>
        ))}

        {/* Crystal shape — diamond clip-path */}
        <motion.div
          animate={{
            rotate: [0, 360],
            boxShadow: [
              '0 0 30px rgba(255,209,102,0.4), inset 0 0 20px rgba(139,159,212,0.3)',
              '0 0 60px rgba(255,209,102,0.7), inset 0 0 30px rgba(139,159,212,0.5)',
              '0 0 30px rgba(255,209,102,0.4), inset 0 0 20px rgba(139,159,212,0.3)',
            ]
          }}
          transition={{
            rotate: { duration: 8, repeat: Infinity, ease: 'linear' },
            boxShadow: { duration: 2.5, repeat: Infinity },
          }}
          style={{
            width: 60, height: 60,
            clipPath: 'polygon(50% 0%, 100% 35%, 75% 100%, 25% 100%, 0% 35%)',
            background: 'conic-gradient(from 0deg, var(--wt-accent-amber), var(--wt-accent-gold), var(--wt-accent-periwinkle), var(--wt-accent-amber))',
          }}
        />
      </div>

      {/* Loading label */}
      <motion.p
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
        style={{
          marginTop: 32,
          fontFamily: 'var(--wt-font-primary)', fontSize: 16,
          color: 'var(--wt-text-muted)', textAlign: 'center',
        }}
      >
        Conjuring your story...
      </motion.p>
    </div>
  );
}

// ── Main Component ──────────────────────────────────────────────────────────────

interface StoryWord { text: string; emotion: WordEmotion }

interface LivingStorybookScreenProps {
  topic: string;
  onStoryEnd: () => void;
}

// Demo words for visual prototype — replaced by real WS stream
const DEMO_WORDS: StoryWord[] = [
  { text: 'The', emotion: null }, { text: 'brave', emotion: 'action' },
  { text: 'explorer', emotion: null }, { text: 'stepped', emotion: 'action' },
  { text: 'into', emotion: null }, { text: 'the', emotion: null },
  { text: 'enchanted', emotion: 'wonder' }, { text: 'forest.', emotion: null },
  { text: 'It', emotion: null }, { text: 'was', emotion: null },
  { text: 'truly', emotion: null }, { text: 'magical!', emotion: 'happy' },
  { text: 'Suddenly', emotion: null }, { text: '—', emotion: null },
  { text: 'CRACK!', emotion: 'scary' }, { text: 'A', emotion: null },
  { text: 'mighty', emotion: 'loud' }, { text: 'sound', emotion: null },
  { text: 'roared', emotion: 'scary' }, { text: 'through', emotion: null },
  { text: 'the', emotion: null }, { text: 'trees.', emotion: null },
];

export default function LivingStorybookScreen({ topic, onStoryEnd }: LivingStorybookScreenProps) {
  void topic;
  const { currentIllustrationUrl, storyBookState, setStoryBookState } = useApp();
  const [displayedWords, setDisplayedWords] = useState<StoryWord[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [showChoice, setShowChoice] = useState(false);
  const [showInterruption, setShowInterruption] = useState(false);
  const [showResearch, setShowResearch] = useState(false);
  const [imageLoading, setImageLoading] = useState(!currentIllustrationUrl);
  const [wandInvitation, setWandInvitation] = useState(false);
  const wordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wordIndexRef = useRef(0);

  // Show magic wand active-invitation every 30s of narration
  useEffect(() => {
    if (isPaused || showInterruption || showChoice) return;
    const t = setInterval(() => {
      setWandInvitation(true);
      setTimeout(() => setWandInvitation(false), 5000);
    }, 30000);
    return () => clearInterval(t);
  }, [isPaused, showInterruption, showChoice]);

  // Stream words one by one (demo — real: driven by WS message chunks)
  const streamNextWord = useCallback(() => {
    if (isPaused) return;
    if (wordIndexRef.current >= DEMO_WORDS.length) {
      setTimeout(onStoryEnd, 3000);
      return;
    }
    const word = DEMO_WORDS[wordIndexRef.current];
    setDisplayedWords((prev) => [...prev, word]);
    wordIndexRef.current++;
    const isPeriod = word.text.endsWith('.') || word.text.endsWith('!') || word.text.endsWith('?');
    const delay = isPeriod ? 600 : 180;
    wordTimerRef.current = setTimeout(streamNextWord, delay);
  }, [isPaused, onStoryEnd]);

  useEffect(() => {
    if (!isPaused) {
      wordTimerRef.current = setTimeout(streamNextWord, 800);
    }
    return () => { if (wordTimerRef.current) clearTimeout(wordTimerRef.current); };
  }, [isPaused, streamNextWord]);

  // Simulate image loading resolution after 3s
  useEffect(() => {
    if (imageLoading) {
      const t = setTimeout(() => setImageLoading(false), 3000);
      return () => clearTimeout(t);
    }
  }, [imageLoading]);

  const subState: StoryBookSubState = showInterruption ? 'INTERRUPTION'
    : showChoice ? 'CHOICE'
    : showResearch ? 'RESEARCH'
    : isPaused ? 'PAUSED'
    : imageLoading ? 'IMAGE_LOADING'
    : storyBookState;
  void subState;

  const handlePause = () => {
    setIsPaused((p) => !p);
    setStoryBookState(isPaused ? 'NARRATING' : 'PAUSED');
  };

  const handleWand = () => {
    setWandInvitation(false);
    setIsPaused(true);
    setShowInterruption(true);
  };

  const handleDismissInterruption = () => {
    setShowInterruption(false);
    setIsPaused(false);
    setStoryBookState('NARRATING');
  };

  const ambientTheme: AmbientScene = 'forest';

  // Illustration brightness: dim to 70% on interruption/choice per spec
  const illustrationBrightness = (showInterruption || showChoice) ? 0.65 : 1;

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'var(--wt-bg-story)',
        overflow: 'hidden',
      }}
    >
      {/* z-1: Story Illustration (full-bleed) */}
      <motion.div
        animate={{ filter: `brightness(${illustrationBrightness})` }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        style={{
          position: 'absolute', inset: 0,
          zIndex: 'var(--wt-z-illustration)' as unknown as number,
          background: currentIllustrationUrl
            ? `url(data:image/png;base64,${currentIllustrationUrl.replace(/^data:image\/\w+;base64,/, '')}) center/cover`
            : 'var(--wt-gradient-dusk)',
        }}
      />

      {/* z-5: Ambient Particles */}
      <AmbientParticles theme={ambientTheme} count={30} />

      {/* z-20: Companion Mini — 64px top-right */}
      <motion.div
        style={{
          position: 'fixed', top: 'calc(16px + env(safe-area-inset-top))', right: 16,
          zIndex: 'var(--wt-z-companion)' as unknown as number,
        }}
        animate={{ scale: showInterruption ? 0 : 1, opacity: showInterruption ? 0 : 1 }}
        transition={{ duration: 0.2 }}
      >
        <CompanionPlaceholder state="story_idle" size={64} />
      </motion.div>

      {/* z-10: Story Text Panel — bottom 42vh */}
      <div
        style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          height: '42vh',
          background: 'linear-gradient(180deg, transparent 0%, rgba(13,13,26,0.85) 28%, rgba(13,13,26,0.92) 100%)',
          backdropFilter: 'blur(3px)',
          WebkitBackdropFilter: 'blur(3px)',
          zIndex: 'var(--wt-z-text-panel)' as unknown as number,
          paddingTop: 48, paddingLeft: 24, paddingRight: 24,
          paddingBottom: 'calc(88px + env(safe-area-inset-bottom))',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* z-12: Scene progress bar */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0,
          height: 3,
          background: 'rgba(255,248,240,0.08)',
          zIndex: 'var(--wt-z-progress)' as unknown as number,
        }}>
          <motion.div
            animate={{ width: `${Math.min(100, (wordIndexRef.current / DEMO_WORDS.length) * 100)}%` }}
            transition={{ duration: 0.5 }}
            style={{
              height: '100%',
              background: 'linear-gradient(90deg, var(--wt-accent-amber), var(--wt-accent-gold))',
              boxShadow: '0 0 6px rgba(240,183,117,0.5)',
            }}
          />
        </div>

        {/* Story text */}
        <div
          style={{
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 20, lineHeight: 1.7,
            color: 'var(--wt-text-primary)',
            maxWidth: 340, margin: '0 auto',
            flex: 1, overflowY: 'auto', scrollbarWidth: 'none',
          }}
          className="story-text"
        >
          {displayedWords.map((w, i) => (
            <StreamingWord
              key={i}
              text={w.text}
              emotion={w.emotion}
              index={i}
            />
          ))}
          <MagicCursor visible={!isPaused && !showInterruption} />
        </div>
      </div>

      {/* z-30: Controls */}
      <div
        style={{
          position: 'fixed',
          bottom: 'calc(20px + env(safe-area-inset-bottom))',
          left: 0, right: 0,
          zIndex: 'var(--wt-z-controls)' as unknown as number,
          display: 'flex', justifyContent: 'space-between',
          padding: '0 20px',
          pointerEvents: 'none',
        }}
      >
        {/* Pause button — 56px, bottom-left */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={handlePause}
          style={{
            width: 56, height: 56, borderRadius: '50%',
            background: 'rgba(26,31,58,0.9)',
            border: '1px solid rgba(255,248,240,0.12)',
            backdropFilter: 'blur(8px)',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            pointerEvents: 'all',
            boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
          }}
          aria-label={isPaused ? 'Resume story' : 'Pause story'}
        >
          {isPaused ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--wt-text-primary)">
              <path d="M8 5v14l11-7z" />
            </svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--wt-text-primary)">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          )}
        </motion.button>

        {/* Magic Wand — 80px, bottom-right, with optional active-invitation sparkles */}
        <div style={{ position: 'relative', pointerEvents: 'all' }}>
          <WandSparkles active={wandInvitation} />
          <motion.button
            animate={{
              boxShadow: wandInvitation
                ? ['0 0 40px rgba(255,209,102,0.7)', '0 0 70px rgba(255,209,102,1)', '0 0 40px rgba(255,209,102,0.7)']
                : ['var(--wt-glow-gold)', 'var(--wt-glow-gold-active)', 'var(--wt-glow-gold)'],
              scale: wandInvitation ? [1, 1.08, 1] : [1, 1.04, 1],
            }}
            transition={{ duration: wandInvitation ? 1.2 : 2, repeat: Infinity }}
            whileTap={{ scale: 0.92 }}
            onClick={handleWand}
            aria-label="Magic wand — interact with story"
            style={{
              width: 80, height: 80, borderRadius: '50%',
              background: 'var(--wt-accent-gold)',
              border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <svg width="34" height="34" viewBox="0 0 24 24" fill="#1A1A2E">
              <path d="M7.5 5.6L5 7l1.4-2.5L5 2l2.5 1.4L10 2 8.6 4.5 10 7 7.5 5.6zm12 9.8L17 14l1.4 2.5L17 19l2.5-1.4L22 19l-1.4-2.5L22 14l-2.5 1.4zM22 2l-2.5 1.4L17 2l1.4 2.5L17 7l2.5-1.4L22 7l-1.4-2.5L22 2zm-7.63 5.29c-.39-.39-1.02-.39-1.41 0L1.29 18.96c-.39.39-.39 1.02 0 1.41l2.34 2.34c.39.39 1.02.39 1.41 0L16.7 11.05c.39-.39.39-1.02 0-1.41l-2.33-2.35zm-1.03 5.49l-2.12-2.12 2.44-2.44 2.12 2.12-2.44 2.44z" />
            </svg>
          </motion.button>
        </div>
      </div>

      {/* z-40: Interruption Overlay */}
      <AnimatePresence>
        {showInterruption && (
          <InterruptionOverlay onDismiss={handleDismissInterruption} />
        )}
      </AnimatePresence>

      {/* z-50: Choice Overlay */}
      <AnimatePresence>
        {showChoice && (
          <ChoiceOverlay
            choices={[
              { label: 'Enter the cave', description: 'A brave choice into darkness' },
              { label: 'Climb the tree', description: 'See the forest from above' },
            ]}
            onSelect={() => { setShowChoice(false); setIsPaused(false); setStoryBookState('NARRATING'); }}
          />
        )}
      </AnimatePresence>

      {/* z-50: Research Overlay */}
      <AnimatePresence>
        {showResearch && (
          <ResearchOverlay
            fact="Blue whales are the largest animals on Earth — they can weigh up to 150 tons!"
            onDismiss={() => { setShowResearch(false); setIsPaused(false); setStoryBookState('NARRATING'); }}
          />
        )}
      </AnimatePresence>

      {/* Image loading crystal */}
      <AnimatePresence>
        {imageLoading && <StoryCrystal />}
      </AnimatePresence>

      {/* Dev overlay buttons for testing */}
      <div style={{
        position: 'fixed', top: 'calc(16px + env(safe-area-inset-top))', left: 16,
        zIndex: 'var(--wt-z-system)' as unknown as number,
        display: 'flex', flexDirection: 'column', gap: 5,
      }}>
        <button
          onClick={() => { setShowChoice(true); setIsPaused(true); }}
          style={{ fontSize: 9, padding: '3px 7px', background: 'rgba(26,31,58,0.8)', color: 'var(--wt-text-muted)', border: '1px solid rgba(255,248,240,0.08)', borderRadius: 5, cursor: 'pointer' }}
        >
          Choice
        </button>
        <button
          onClick={() => { setShowResearch(true); setIsPaused(true); }}
          style={{ fontSize: 9, padding: '3px 7px', background: 'rgba(26,31,58,0.8)', color: 'var(--wt-text-muted)', border: '1px solid rgba(255,248,240,0.08)', borderRadius: 5, cursor: 'pointer' }}
        >
          Research
        </button>
        <button
          onClick={onStoryEnd}
          style={{ fontSize: 9, padding: '3px 7px', background: 'rgba(26,31,58,0.8)', color: 'var(--wt-text-muted)', border: '1px solid rgba(255,248,240,0.08)', borderRadius: 5, cursor: 'pointer' }}
        >
          End
        </button>
      </div>
    </div>
  );
}
