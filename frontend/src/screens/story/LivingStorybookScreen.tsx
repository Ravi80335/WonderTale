// screens/story/LivingStorybookScreen.tsx — Spec §5.2: Screen 4 (Core Experience)
// Layer stack: z1 Illustration → z5 Particles → z10 TextPanel → z12 Progress → z20 CompanionMini → z30 Controls → z40 Interruption → z50 Choice/Research

import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AmbientParticles from '../../components/AmbientParticles';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import AudioWaveform from '../../components/AudioWaveform';
import { useApp } from '../../context/AppContext';
import type { StoryBookSubState, WordEmotion, AmbientScene } from '../../types';

// ── StreamingWord — per-word animated span ─────────

interface WordProps {
  text: string;
  emotion: WordEmotion;
  delay: number; // ms
}

function StreamingWord({ text, emotion, delay }: WordProps) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  const emotionClass = emotion ? `wt-word-${emotion}` : '';

  return (
    <span
      className={emotionClass}
      style={{
        display: 'inline',
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1) blur(0)' : 'scale(0.92)',
        filter: visible ? 'blur(0px)' : 'blur(2px)',
        transition: `opacity 80ms ease-out ${delay}ms, transform 80ms ease-out ${delay}ms, filter 80ms ease-out ${delay}ms`,
        marginRight: '0.25em',
      }}
    >
      {text}
    </span>
  );
}

// ── MagicCursor — glowing amber dot ────────────────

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
            boxShadow: '0 0 12px rgba(240,183,117,0.6)',
            animation: 'wt-cursor-glow 2s ease-in-out infinite',
            verticalAlign: 'middle',
            marginLeft: 2,
          }}
        />
      )}
    </AnimatePresence>
  );
}

// ── ChoiceOverlay — Spec §6 ─────────────────────────

interface ChoiceOption { label: string; description: string }

function ChoiceOverlay({
  choices,
  onSelect,
}: { choices: ChoiceOption[]; onSelect: (idx: number) => void }) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const handleSelect = (idx: number) => {
    setSelectedIdx(idx);
    setTimeout(() => onSelect(idx), 1000); // 1s wait for explosion/select anim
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
        background: 'transparent',
        zIndex: 'var(--wt-z-modal)',
        gap: 24, padding: '0 24px',
      }}
    >
      <motion.div
         initial={{ scale: 0.5, opacity: 0, y: -20 }}
         animate={{ scale: 1, opacity: 1, y: 0 }}
         transition={{ delay: 0.2, type: 'spring' }}
      >
        <CompanionPlaceholder state="listening_eager" size={160} />
      </motion.div>
      <div style={{ display: 'flex', gap: 24 }}>
        {choices.map((c, i) => {
          const isSelected = selectedIdx === i;
          const isOther = selectedIdx !== null && selectedIdx !== i;
          return (
            <motion.button
              key={i}
              initial={{ x: i === 0 ? -200 : 200, opacity: 0, scale: 0.8 }}
              animate={
                isSelected ? { scale: 1.05, opacity: 1, x: i === 0 ? 92 : -92, y: -40 } 
                : isOther ? { opacity: 0, scale: 0.8, x: i === 0 ? -200 : 200 }
                : { x: 0, opacity: 1, scale: 1, y: [0, -4, 0] }
              }
              transition={
                isSelected ? { duration: 0.4 } 
                : isOther ? { duration: 0.3 }
                : { y: { duration: 3, repeat: Infinity, ease: 'easeInOut', delay: i * 1.5 }, x: { type: 'spring', stiffness: 200, damping: 20, delay: i * 0.1 } }
              }
              onClick={() => handleSelect(i)}
              disabled={selectedIdx !== null}
              style={{
                width: 160, height: 220,
                borderRadius: 'var(--wt-radius-lg)',
                background: 'var(--wt-bg-secondary)',
                border: isSelected ? '2px solid var(--wt-accent-gold)' : '2px solid rgba(255,248,240,0.15)',
                boxShadow: isSelected ? '0 0 24px rgba(255,209,102,0.6)' : '0 8px 32px rgba(0,0,0,0.3)',
                cursor: 'pointer',
                display: 'flex', flexDirection: 'column',
                padding: 0, overflow: 'hidden',
              }}
            >
              {/* Illustration Zone */}
              <div style={{
                height: '60%', width: '100%',
                background: 'var(--wt-gradient-dusk)', // Placeholder for illustration
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderBottom: '1px solid rgba(255,248,240,0.1)'
              }}>
                <span style={{ fontSize: 48 }}>{['🐋', '🏝️'][i]}</span>
              </div>
              {/* Label Zone */}
              <div style={{
                height: '40%', width: '100%', padding: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <span style={{
                  fontFamily: 'var(--wt-font-primary)', fontSize: 20, fontWeight: 600,
                  color: 'var(--wt-text-primary)', textAlign: 'center',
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

// ── InterruptionOverlay — Spec §6 ──────────────────

function InterruptionOverlay({ onDismiss }: { onDismiss: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0,
        boxShadow: 'inset 0 0 60px rgba(255,209,102,0.4)', // Golden glow edge per Spec 6.2
        zIndex: 'var(--wt-z-overlay)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'flex-start', paddingTop: 80, gap: 24,
        pointerEvents: 'none',
      }}
    >
      <motion.div
         layout
         initial={{ scale: 0.5, y: -40, opacity: 0 }}
         animate={{ scale: 1, y: 0, opacity: 1 }}
         transition={{ type: 'spring', damping: 20 }}
      >
        <CompanionPlaceholder state="listening_active" size={180} />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <AudioWaveform amplitudes={Array(15).fill(0.2)} active />
      </motion.div>
      <button
        onClick={onDismiss}
        style={{
          marginTop: 'auto', marginBottom: 120,
          padding: '12px 32px', height: 56,
          borderRadius: 'var(--wt-radius-full)',
          background: 'rgba(45,53,97,0.8)',
          border: '1px solid rgba(255,248,240,0.1)',
          color: 'var(--wt-text-secondary)',
          fontFamily: 'var(--wt-font-primary)', fontSize: 16,
          cursor: 'pointer', pointerEvents: 'all'
        }}
      >
        Continue story
      </button>
    </motion.div>
  );
}

// ── ResearchOverlay — Spec §6 ───────────────────────

function ResearchOverlay({ fact, onDismiss }: { fact: string; onDismiss: () => void }) {
  const [phase, setPhase] = useState<'APPEAR' | 'SEARCH' | 'FOUND'>('APPEAR');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('SEARCH'), 1000);
    const t2 = setTimeout(() => setPhase('FOUND'), 4000); // Simulate API call wait
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0,
        zIndex: 'var(--wt-z-modal)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: 'rgba(13,13,26,0.7)',
      }}
    >
       {/* Companion watching from top */}
       <motion.div
         initial={{ y: -100 }} animate={{ y: -60 }}
         style={{ position: 'absolute', top: 60 }}
       >
         <CompanionPlaceholder state="thinking" size={120} />
       </motion.div>

       {/* The Enchanted Encyclopedia (Visual approximation) */}
       <motion.div
         initial={{ scale: 0, rotate: -10 }}
         animate={{ scale: phase === 'APPEAR' ? 1 : 1.1, rotate: 0 }}
         transition={{ type: 'spring', damping: 15 }}
         style={{
           width: 200, height: 140,
           background: 'linear-gradient(135deg, #FFD166 0%, #D4838F 100%)',
           borderRadius: 12,
           boxShadow: phase === 'SEARCH' ? '0 0 60px rgba(255,209,102,0.8)' : '0 20px 40px rgba(0,0,0,0.5)',
           display: 'flex', alignItems: 'center', justifyContent: 'center',
           border: '4px solid #F0B775',
           position: 'relative',
           zIndex: 2,
           marginBottom: 40
         }}
       >
         {phase === 'SEARCH' && (
           <motion.div
             animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1.1, 0.9] }}
             transition={{ duration: 1, repeat: Infinity }}
             style={{ fontSize: 64, filter: 'drop-shadow(0 0 10px #FFD166)' }}
           >
             🦋
           </motion.div>
         )}
         {phase === 'FOUND' && <span style={{ fontSize: 64 }}>📖</span>}
       </motion.div>

       {/* Fact Card */}
       <AnimatePresence>
       {phase === 'FOUND' && (
         <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', damping: 20 }}
          style={{
            width: 320, padding: 24,
            background: 'rgba(26,31,58,0.95)',
            border: '2px solid rgba(255,209,102,0.4)',
            borderRadius: 'var(--wt-radius-lg)',
            boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
            display: 'flex', flexDirection: 'column',
            gap: 12, position: 'relative', zIndex: 10
          }}
         >
           <div style={{
             background: 'var(--wt-accent-amber)', color: '#1A1F3A',
             padding: '4px 12px', borderRadius: 20,
             fontFamily: 'var(--wt-font-primary)', fontSize: 13, fontWeight: 700,
             alignSelf: 'flex-start',
             marginBottom: 8
           }}>
             Did you know?
           </div>
           
           <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
             <span style={{ fontSize: 40, flexShrink: 0 }}>🐋</span>
             <p style={{
               fontFamily: 'var(--wt-font-primary)', fontSize: 18, fontWeight: 600,
               color: 'var(--wt-accent-gold)', lineHeight: 1.4, margin: 0
             }}>
               {fact}
             </p>
           </div>
           
           <button
             onClick={onDismiss}
             style={{
               marginTop: 16, height: 44, borderRadius: 'var(--wt-radius-full)',
               background: 'transparent', border: '1px solid rgba(255,248,240,0.2)',
               color: 'var(--wt-text-primary)', cursor: 'pointer',
               fontFamily: 'var(--wt-font-primary)', fontSize: 15
             }}
           >
             Back to story
           </button>
         </motion.div>
       )}
       </AnimatePresence>
    </motion.div>
  );
}

// ── StoryCrystal loading state ──────────────────────

function StoryCrystal() {
  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 'var(--wt-z-overlay)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--wt-bg-story)',
    }}>
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1, rotate: 360 }}
        transition={{ scale: { type: 'spring', stiffness: 300, damping: 20 }, rotate: { duration: 8, repeat: Infinity, ease: 'linear' } }}
        style={{
          width: 80, height: 80, borderRadius: 'var(--wt-radius-md)',
          background: 'conic-gradient(var(--wt-accent-amber), var(--wt-accent-gold), var(--wt-accent-periwinkle), var(--wt-accent-amber))',
          boxShadow: 'var(--wt-glow-gold-active)',
          animation: 'wt-cursor-glow 1.5s ease-in-out infinite',
        }}
      />
    </div>
  );
}

// ── Main Component ──────────────────────────────────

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
  const wordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wordIndexRef = useRef(0);

  // Stream words one by one (demo — real: driven by WS message chunks)
  const streamNextWord = useCallback(() => {
    if (isPaused) return;
    if (wordIndexRef.current >= DEMO_WORDS.length) {
      // Story end demo — loop for prototype
      setTimeout(onStoryEnd, 3000);
      return;
    }
    const word = DEMO_WORDS[wordIndexRef.current];
    setDisplayedWords((prev) => [...prev, word]);
    wordIndexRef.current++;
    const isPeriod = word.text.endsWith('.') || word.text.endsWith('!') || word.text.endsWith('?');
    const delay = isPeriod ? 600 : 200; // sentence pause
    wordTimerRef.current = setTimeout(streamNextWord, delay);
  }, [isPaused, onStoryEnd]);

  useEffect(() => {
    if (!isPaused) {
      wordTimerRef.current = setTimeout(streamNextWord, 800); // brief initial delay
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
    setIsPaused(true);
    setShowInterruption(true);
  };

  const handleDismissInterruption = () => {
    setShowInterruption(false);
    setIsPaused(false);
    setStoryBookState('NARRATING');
  };

  const ambientTheme: AmbientScene = 'forest'; // TODO: derive from story theme

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'var(--wt-bg-story)',
        overflow: 'hidden',
      }}
    >
      {/* z-1: Story Illustration (full-bleed) */}
      <div
        style={{
          position: 'absolute', inset: 0,
          zIndex: 'var(--wt-z-illustration)',
          background: currentIllustrationUrl
            ? `url(data:image/png;base64,${currentIllustrationUrl.replace(/^data:image\/\w+;base64,/, '')}) center/cover`
            : 'var(--wt-gradient-dusk)',
          filter: (showInterruption || showChoice) ? 'brightness(0.7)' : 'brightness(1)',
          transition: 'filter 600ms var(--wt-ease-gentle)',
        }}
      />

      {/* z-5: Ambient Particles */}
      <AmbientParticles theme={ambientTheme} count={30} />

      {/* z-20: Companion Mini — 64px top-right */}
      <div style={{
        position: 'fixed', top: 'calc(16px + env(safe-area-inset-top))', right: 16,
        zIndex: 'var(--wt-z-companion)',
      }}>
        <CompanionPlaceholder state="idle_home" size={64} />
      </div>

      {/* z-10: Story Text Panel — bottom 35vh */}
      <div
        style={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          height: '42vh',
          background: 'linear-gradient(180deg, transparent 0%, rgba(13,13,26,0.85) 30%, rgba(13,13,26,0.90) 100%)',
          backdropFilter: 'blur(2px)',
          WebkitBackdropFilter: 'blur(2px)',
          zIndex: 'var(--wt-z-text-panel)',
          paddingTop: 48, paddingLeft: 24, paddingRight: 24,
          paddingBottom: 'calc(80px + env(safe-area-inset-bottom))',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* z-12: Scene progress bar */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0,
          height: 3,
          background: 'rgba(255,248,240,0.1)',
          zIndex: 'var(--wt-z-progress)',
        }}>
          <motion.div
            animate={{ width: `${Math.min(100, (wordIndexRef.current / DEMO_WORDS.length) * 100)}%` }}
            transition={{ duration: 0.5 }}
            style={{ height: '100%', background: 'var(--wt-accent-amber)' }}
          />
        </div>

        {/* Story text */}
        <div
          style={{
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 20, lineHeight: 1.65,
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
              delay={0} // already delayed by streaming timer
            />
          ))}
          <MagicCursor visible={!isPaused} />
        </div>
      </div>

      {/* z-30: Controls */}
      <div
        style={{
          position: 'fixed',
          bottom: 'calc(24px + env(safe-area-inset-bottom))',
          left: 0, right: 0,
          zIndex: 'var(--wt-z-controls)',
          display: 'flex', justifyContent: 'space-between',
          padding: '0 24px',
          pointerEvents: 'none',
        }}
      >
        {/* Pause button — 56px, bottom-left */}
        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={handlePause}
          style={{
            width: 56, height: 56, borderRadius: '50%',
            background: 'rgba(45,53,97,0.85)',
            border: '1px solid rgba(255,248,240,0.15)',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            pointerEvents: 'all',
          }}
          aria-label={isPaused ? 'Resume story' : 'Pause story'}
        >
          {isPaused ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="var(--wt-text-primary)">
              <path d="M8 5v14l11-7z" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="var(--wt-text-primary)">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          )}
        </motion.button>

        {/* Magic Wand — 80px, bottom-right */}
        <motion.button
          animate={{ boxShadow: ['var(--wt-glow-gold)', 'var(--wt-glow-gold-active)', 'var(--wt-glow-gold)'] }}
          transition={{ duration: 2, repeat: Infinity }}
          whileTap={{ scale: 0.92 }}
          onClick={handleWand}
          aria-label="Interrupt story"
          style={{
            width: 80, height: 80, borderRadius: '50%',
            background: 'var(--wt-accent-gold)',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            pointerEvents: 'all',
          }}
        >
          <svg width="32" height="32" viewBox="0 0 24 24" fill="#FFF8F0">
            <path d="M7.5 5.6L5 7l1.4-2.5L5 2l2.5 1.4L10 2 8.6 4.5 10 7 7.5 5.6zm12 9.8L17 14l1.4 2.5L17 19l2.5-1.4L22 19l-1.4-2.5L22 14l-2.5 1.4zM22 2l-2.5 1.4L17 2l1.4 2.5L17 7l2.5-1.4L22 7l-1.4-2.5L22 2zm-7.63 5.29c-.39-.39-1.02-.39-1.41 0L1.29 18.96c-.39.39-.39 1.02 0 1.41l2.34 2.34c.39.39 1.02.39 1.41 0L16.7 11.05c.39-.39.39-1.02 0-1.41l-2.33-2.35zm-1.03 5.49l-2.12-2.12 2.44-2.44 2.12 2.12-2.44 2.44z" />
          </svg>
        </motion.button>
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

      {/* Demo overlay buttons for testing */}
      <div style={{
        position: 'fixed', top: 'calc(16px + env(safe-area-inset-top))', left: 16,
        zIndex: 'var(--wt-z-system)',
        display: 'flex', flexDirection: 'column', gap: 6,
      }}>
        <button
          onClick={() => { setShowChoice(true); setIsPaused(true); }}
          style={{ fontSize: 10, padding: '4px 8px', background: 'rgba(45,53,97,0.7)', color: 'var(--wt-text-muted)', border: '1px solid rgba(255,248,240,0.1)', borderRadius: 6, cursor: 'pointer' }}
        >
          Demo: Choice
        </button>
        <button
          onClick={() => { setShowResearch(true); setIsPaused(true); }}
          style={{ fontSize: 10, padding: '4px 8px', background: 'rgba(45,53,97,0.7)', color: 'var(--wt-text-muted)', border: '1px solid rgba(255,248,240,0.1)', borderRadius: 6, cursor: 'pointer' }}
        >
          Demo: Research
        </button>
        <button
          onClick={onStoryEnd}
          style={{ fontSize: 10, padding: '4px 8px', background: 'rgba(45,53,97,0.7)', color: 'var(--wt-text-muted)', border: '1px solid rgba(255,248,240,0.1)', borderRadius: 6, cursor: 'pointer' }}
        >
          Demo: End Story
        </button>
      </div>
    </div>
  );
}
