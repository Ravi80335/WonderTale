// screens/story/VoiceInputScreen.tsx — Spec §5.1: Screen 3
//
// Two launch paths — chosen by the user:
//  • Mic button  → audio mode: PCM streams directly to Gemini Live, no local STT
//  • Text input  → text mode:  topic sent as a text turn to the text-only agent
//
// State machine: IDLE → LAUNCHING (mic)
//                IDLE/SUGGESTIONS → CONFIRMING → LAUNCHING (text)

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import { useApp } from '../../context/AppContext';
import { useSession } from '../../context/SessionContext';
import type { VoiceInputState, CompanionState, WordEmotion } from '../../types';
import StreamingWord from '../../components/story/StreamingWord';

// Shared with StoryTransitionScreen — companion lands here before handoff
export const TRANSITION_COMPANION_TOP_PCT = 0.28;

// Floating idea bubbles — illustrated circles per spec §5.1
const IDEA_BUBBLES = [
  { emoji: '🦕', x: '8%',  y: '12%', size: 50, hue: 'rgba(127,182,133,0.25)' },
  { emoji: '🚀', x: '72%', y: '8%',  size: 46, hue: 'rgba(139,159,212,0.25)' },
  { emoji: '🌊', x: '18%', y: '26%', size: 42, hue: 'rgba(91,190,238,0.25)'  },
  { emoji: '🐉', x: '65%', y: '22%', size: 48, hue: 'rgba(212,131,143,0.25)' },
  { emoji: '⭐', x: '40%', y: '6%',  size: 40, hue: 'rgba(255,209,102,0.25)' },
  { emoji: '🌲', x: '80%', y: '38%', size: 44, hue: 'rgba(127,182,133,0.25)' },
  { emoji: '🦋', x: '5%',  y: '42%', size: 38, hue: 'rgba(192,160,224,0.25)' },
  { emoji: '🏰', x: '55%', y: '40%', size: 46, hue: 'rgba(240,183,117,0.25)' },
];

const COMPANION_STATES: Record<VoiceInputState, CompanionState> = {
  IDLE:        'listening_eager',
  CONFIRMING:  'excited',
  LAUNCHING:   'casting_spell',
  SUGGESTIONS: 'listening_eager',
};

// ── Greeting typewriter: word-emotion helpers (mirrors StoryTextPanel) ────────
const GR_FACT_RE = /^(\d+([.,]\d+)?|three-quarters|half|percent|km|miles?|tons?|years?)$/i;
const GR_LOUD_RE = /^([A-Z]{2,}|.*[!?]$)$/;
const GR_EMO: Record<Exclude<WordEmotion, null>, Set<string>> = {
  scary:   new Set(['shadow','dark','deeper','gasped','giant','gigantic']),
  happy:   new Set(['joyful','playful','laughed','smile']),
  whisper: new Set(['whispered','gently','quietly','softly']),
  loud:    new Set(['boom','poof','wow']),
  wonder:  new Set(['magical','magic','fairy','wonder','shimmering','glowing','sparkles','enchanting','marvelous']),
  fact:    new Set(['ocean','earth','mount','everest','bioluminescence','blue','whale']),
  action:  new Set(['jumped','swam','looked','discovered','floating','glided','twirled','conjure']),
};
function grClean(w: string) { return w.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '').toLowerCase(); }
function grEmotion(word: string, prev: string | null): WordEmotion {
  const c = grClean(word);
  if (!c) return null;
  if (GR_FACT_RE.test(c) || /\d/.test(c)) return 'fact';
  if (GR_LOUD_RE.test(word) || GR_EMO.loud.has(c)) return 'loud';
  if (prev && GR_EMO.whisper.has(grClean(prev))) return 'whisper';
  if (GR_EMO.wonder.has(c))  return 'wonder';
  if (GR_EMO.action.has(c))  return 'action';
  if (GR_EMO.fact.has(c))    return 'fact';
  if (GR_EMO.happy.has(c))   return 'happy';
  if (GR_EMO.scary.has(c))   return 'scary';
  if (GR_EMO.whisper.has(c)) return 'whisper';
  return null;
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface VoiceInputScreenProps {
  onLaunch: (topic: string, mode: 'audio' | 'text') => void;
  onBack: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function VoiceInputScreen({ onLaunch, onBack }: VoiceInputScreenProps) {
  const { setScreen, currentStoryTopic } = useApp();
  void setScreen;

  const { setMessageHandler, greeting } = useSession();

  const [voiceState, setVoiceState] = useState<VoiceInputState>(
    currentStoryTopic ? 'LAUNCHING' : 'IDLE'
  );
  // topic holds the confirmed text (for CONFIRMING → LAUNCHING)
  const [topic, setTopic] = useState(currentStoryTopic || '');
  // typedTopic holds the live text-input value
  const [typedTopic, setTypedTopic] = useState('');
  // Accumulates WonderTale's greeting + excitement sentence during LAUNCHING
  const agentTextRef = useRef('');
  const [agentText, setAgentText] = useState('');
  // Typewriter state for greeting
  const [typedCount, setTypedCount] = useState(0);
  const greetingScrollRef = useRef<HTMLDivElement | null>(null);

  // Idle timeout → SUGGESTIONS
  useEffect(() => {
    if (voiceState !== 'IDLE') return;
    const t = setTimeout(() => setVoiceState('SUGGESTIONS'), 5000);
    return () => clearTimeout(t);
  }, [voiceState]);

  // Auto-launch when topic was pre-set from HomeScreen (suggestion or text submit).
  // Ref guard prevents double-fire in React StrictMode.
  const autoLaunchedRef = useRef(false);
  useEffect(() => {
    if (!currentStoryTopic || autoLaunchedRef.current) return;
    autoLaunchedRef.current = true;
    onLaunch(currentStoryTopic, 'text');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Register WS handler during LAUNCHING to capture greeting + excitement sentence.
  // Messages arriving before research_topic result stays on this screen.
  useEffect(() => {
    if (voiceState !== 'LAUNCHING') return;
    agentTextRef.current = '';
    setAgentText('');
    setTypedCount(0);
    setIsResearching(false);
    setMessageHandler((msg) => {
      if (msg.type === 'transcription' && msg.text) {
        const prev = agentTextRef.current;
        const sep = prev && !prev.endsWith(' ') && !msg.text.startsWith(' ') ? ' ' : '';
        agentTextRef.current += sep + msg.text;
        setAgentText(agentTextRef.current);
      }
      if (msg.type === 'tool_call' && msg.name === 'research_topic') {
        setIsResearching(true);
      }
    });
    return () => setMessageHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceState]);

  // Track when research_topic tool_call arrives (shows "Conjuring..." below the greeting)
  const [isResearching, setIsResearching] = useState(false);

  // Typewriter: reveal one word every 65 ms while more words are available
  useEffect(() => {
    const words = (agentText || greeting).split(/\s+/).filter(Boolean);
    if (voiceState !== 'LAUNCHING' || typedCount >= words.length) return;
    const t = setTimeout(() => setTypedCount(c => c + 1), 65);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceState, typedCount, agentText, greeting]);

  // Auto-scroll the greeting container so the latest typed word stays visible
  useEffect(() => {
    if (!greetingScrollRef.current) return;
    greetingScrollRef.current.scrollTo({ top: greetingScrollRef.current.scrollHeight, behavior: 'auto' });
  }, [typedCount]);

  // ── Audio path ───────────────────────────────────────────────────────────────
  // Mic tap → connect to Gemini Live, user speaks their topic naturally there

  const handleMicLaunch = useCallback(() => {
    setVoiceState('LAUNCHING');
    setTimeout(() => onLaunch('', 'audio'), 300);
  }, [onLaunch]);

  // ── Text path ────────────────────────────────────────────────────────────────
  // Text input submit → CONFIRMING → launch text-only agent

  const handleTextSubmit = useCallback(() => {
    const t = typedTopic.trim();
    if (!t) return;
    setTopic(t);
    setTypedTopic('');
    setVoiceState('CONFIRMING');
  }, [typedTopic]);

  const handleConfirm = useCallback(() => {
    setVoiceState('LAUNCHING');
    setTimeout(() => onLaunch(topic, 'text'), 300);
  }, [topic, onLaunch]);

  // Suggestion card → text launch (topic is pre-defined, skip CONFIRMING)
  const handleSuggestion = useCallback((label: string) => {
    setTopic(label);
    setVoiceState('LAUNCHING');
    setTimeout(() => onLaunch(label, 'text'), 300);
  }, [onLaunch]);

  // Derived greeting words for typewriter rendering
  const displayGreeting = agentText || greeting;
  const greetingWords = displayGreeting.split(/\s+/).filter(Boolean);
  const visibleGreetingWords = greetingWords.slice(0, typedCount);
  const visibleGreetingWordsWithEmotion = visibleGreetingWords.map((w, i) => ({
    word: w,
    emotion: grEmotion(w, i > 0 ? visibleGreetingWords[i - 1] : null),
  }));

  const companionState = COMPANION_STATES[voiceState];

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
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'calc(40px + env(safe-area-inset-bottom))',
        overflow: 'hidden',
      }}
    >
      {/* Back button */}
      <button
        onClick={onBack}
        style={{
          position: 'absolute',
          top: 'calc(16px + env(safe-area-inset-top))',
          left: 16,
          background: 'rgba(45,53,97,0.6)',
          border: '1px solid rgba(255,248,240,0.1)',
          borderRadius: 'var(--wt-radius-full)',
          cursor: 'pointer',
          color: 'var(--wt-text-muted)',
          fontSize: 18,
          zIndex: 10,
          width: 44, height: 44,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backdropFilter: 'blur(8px)',
        }}
        aria-label="Go back"
      >
        ←
      </button>

      {/* Subtle ambient glow at top */}
      <div
        style={{
          position: 'absolute',
          top: 0, left: '20%', right: '20%',
          height: 200,
          background: 'radial-gradient(ellipse at top, rgba(139,159,212,0.12) 0%, transparent 70%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* ── Floating idea bubbles (IDLE / SUGGESTIONS) ── */}
      <AnimatePresence>
        {(voiceState === 'IDLE' || voiceState === 'SUGGESTIONS') &&
          IDEA_BUBBLES.map((b, i) => (
            <motion.div
              key={b.emoji}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{
                opacity: [0.55, 0.85, 0.55],
                y: [0, -12, 0],
                x: [0, i % 2 === 0 ? 5 : -5, 0],
              }}
              exit={{ opacity: 0, scale: 0.3, transition: { duration: 0.3 } }}
              transition={{
                opacity: { duration: 3.5 + i * 0.3, repeat: Infinity, ease: 'easeInOut' },
                y:       { duration: 4   + i * 0.4, repeat: Infinity, ease: 'easeInOut' },
                x:       { duration: 5   + i * 0.5, repeat: Infinity, ease: 'easeInOut' },
                scale:   { duration: 0.5 },
              }}
              style={{
                position: 'absolute',
                left: b.x, top: b.y,
                width: b.size, height: b.size,
                borderRadius: '50%',
                background: b.hue,
                border: '1.5px solid rgba(255,248,240,0.15)',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: `0 4px 16px ${b.hue.replace('0.25', '0.4')}`,
                pointerEvents: 'none',
                zIndex: 1,
                fontSize: b.size * 0.5,
              }}
            >
              {b.emoji}
            </motion.div>
          ))}
      </AnimatePresence>

      {/* ── Companion ── */}
      <div style={{
        position: 'relative', zIndex: 2, marginTop: 72,
        width: 200, height: 200, flexShrink: 0,
      }}>
        {voiceState !== 'LAUNCHING' && (
          <CompanionPlaceholder state={companionState} size={200} />
        )}
      </div>

      {/* Fixed companion that flies to transition coords on LAUNCHING */}
      <AnimatePresence>
        {voiceState === 'LAUNCHING' && (
          <motion.div
            key="companion-fly"
            initial={{
              position: 'fixed' as const,
              top: 'calc(17% + 72px)',
              left: '50%', x: '-50%',
              opacity: 1, scale: 1,
            }}
            animate={{
              top: `calc(${TRANSITION_COMPANION_TOP_PCT * 100}% - 100px)`,
              left: '50%', x: '-50%',
              opacity: 1, scale: 1,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ position: 'fixed', zIndex: 50, pointerEvents: 'none' }}
          >
            <CompanionPlaceholder state="casting_spell" size={200} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Centre content ── */}
      <div style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 20,
        zIndex: 2, width: '100%', padding: '0 28px',
      }}>
        <AnimatePresence mode="wait">

          {/* IDLE: breathing prompt */}
          {voiceState === 'IDLE' && (
            <motion.h2
              key="idle-prompt"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              style={{
                fontFamily: 'var(--wt-font-display)',
                fontSize: 28, fontWeight: 700,
                color: 'var(--wt-text-primary)',
                textAlign: 'center',
                animation: 'wt-breathe-opacity 4s ease-in-out infinite',
                textShadow: '0 0 20px rgba(139,159,212,0.3)',
              }}
            >
              Tell me your story idea!
            </motion.h2>
          )}

          {/* CONFIRMING: topic + yes/change buttons */}
          {voiceState === 'CONFIRMING' && (
            <motion.div
              key="confirming"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              style={{
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', gap: 16, width: '100%',
              }}
            >
              <p style={{
                fontFamily: 'var(--wt-font-display)',
                fontSize: 24, fontWeight: 700,
                color: 'var(--wt-text-primary)',
                textAlign: 'center', lineHeight: 1.3,
              }}>
                A story about{' '}
                <span style={{ color: 'var(--wt-accent-gold)', textShadow: '0 0 16px rgba(255,209,102,0.4)' }}>
                  {topic}
                </span>!
              </p>

              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={handleConfirm}
                style={{
                  width: '100%', height: 75,
                  background: 'var(--wt-accent-gold)',
                  color: 'var(--wt-text-on-accent)',
                  fontFamily: 'var(--wt-font-primary)',
                  fontSize: 20, fontWeight: 700,
                  borderRadius: 'var(--wt-radius-lg)',
                  border: 'none', cursor: 'pointer',
                  boxShadow: '0 0 32px rgba(255,209,102,0.4)',
                  letterSpacing: '0.01em',
                }}
              >
                Yes, let's go! ✦
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => { setVoiceState('IDLE'); setTopic(''); }}
                style={{
                  width: '100%', height: 56,
                  background: 'rgba(45,53,97,0.5)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  color: 'var(--wt-text-secondary)',
                  fontFamily: 'var(--wt-font-primary)',
                  fontSize: 16, fontWeight: 500,
                  borderRadius: 'var(--wt-radius-md)',
                  border: '1px solid rgba(255,248,240,0.15)',
                  cursor: 'pointer',
                }}
              >
                Hmm, change it
              </motion.button>
            </motion.div>
          )}

          {/* LAUNCHING: greeting word-by-word, then "Conjuring…" appears below on research_topic */}
          {voiceState === 'LAUNCHING' && (
            <motion.div
              key="launching"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}
            >
              {/* Greeting typewriter — visible once first transcription words arrive */}
              <AnimatePresence>
                {displayGreeting && (
                  <motion.div
                    key="greeting-text"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    ref={greetingScrollRef}
                    className="story-text"
                    style={{
                      fontFamily: 'var(--wt-font-primary)',
                      fontSize: 20,
                      lineHeight: 1.72,
                      color: 'var(--wt-text-primary)',
                      textAlign: 'center',
                      padding: '0 12px',
                      maxWidth: 340,
                      maxHeight: '28vh',
                      overflowY: 'auto',
                      scrollbarWidth: 'none',
                    }}
                  >
                    {visibleGreetingWordsWithEmotion.map(({ word, emotion }, i) => (
                      <span key={i}>
                        <StreamingWord text={word} emotion={emotion} index={i} instant={false} />{' '}
                      </span>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* "Conjuring…" pulsing — shown before any greeting AND after research_topic fires */}
              <AnimatePresence>
                {(!displayGreeting || isResearching) && (
                  <motion.p
                    key="conjuring"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0.35, 0.75, 0.35] }}
                    exit={{ opacity: 0, transition: { duration: 0.25, repeat: 0 } }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                    style={{
                      fontFamily: 'var(--wt-font-primary)',
                      fontSize: 15, fontWeight: 400,
                      color: 'var(--wt-text-muted)',
                      textAlign: 'center',
                      letterSpacing: '0.06em',
                      margin: 0,
                    }}
                  >
                    Conjuring your adventure…
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* SUGGESTIONS: illustrated suggestion cards */}
          {voiceState === 'SUGGESTIONS' && (
            <motion.div
              key="suggestions"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              style={{ display: 'flex', gap: 12, padding: '0 4px' }}
            >
              {[
                { emoji: '🦕', label: 'Dino story',  color: 'rgba(127,182,133,0.2)' },
                { emoji: '🌊', label: 'Ocean tale',  color: 'rgba(91,190,238,0.2)'  },
                { emoji: '🚀', label: 'Space quest', color: 'rgba(139,159,212,0.2)' },
              ].map((s, i) => (
                <motion.button
                  key={s.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleSuggestion(s.label)}
                  style={{
                    flex: 1,
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', gap: 10,
                    padding: '20px 8px 16px',
                    background: s.color,
                    borderRadius: 'var(--wt-radius-lg)',
                    border: '1.5px solid rgba(255,248,240,0.12)',
                    cursor: 'pointer',
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  <span style={{ fontSize: 44 }}>{s.emoji}</span>
                  <span style={{
                    fontFamily: 'var(--wt-font-primary)',
                    fontSize: 14, fontWeight: 600,
                    color: 'var(--wt-text-primary)',
                  }}>
                    {s.label}
                  </span>
                </motion.button>
              ))}
            </motion.div>
          )}

        </AnimatePresence>

        {/* ── Mic button — primary audio-mode launch ── */}
        <AnimatePresence>
          {(voiceState === 'IDLE' || voiceState === 'SUGGESTIONS') && (
            <motion.div
              key="mic-area"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}
            >
              <motion.button
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                whileTap={{ scale: 0.94 }}
                onClick={handleMicLaunch}
                aria-label="Tap to speak"
                style={{
                  width: 100, height: 100,
                  borderRadius: '50%',
                  background: 'var(--wt-accent-gold)',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: 'var(--wt-glow-gold-active)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <svg width="40" height="40" viewBox="0 0 24 24" fill="#1A1A2E">
                  <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                </svg>
              </motion.button>

              {/* ── Text input — secondary text-mode path ── */}
              <form
                onSubmit={(e) => { e.preventDefault(); handleTextSubmit(); }}
                style={{ display: 'flex', gap: 8, width: '100%' }}
              >
                <input
                  value={typedTopic}
                  onChange={(e) => setTypedTopic(e.target.value)}
                  placeholder="or type your idea…"
                  style={{
                    flex: 1,
                    padding: '10px 16px',
                    background: 'rgba(45,53,97,0.5)',
                    backdropFilter: 'blur(12px)',
                    border: '1px solid rgba(255,248,240,0.15)',
                    borderRadius: 'var(--wt-radius-full)',
                    color: 'var(--wt-text-primary)',
                    fontFamily: 'var(--wt-font-primary)',
                    fontSize: 15,
                    outline: 'none',
                  }}
                />
                {typedTopic.trim() && (
                  <motion.button
                    type="submit"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileTap={{ scale: 0.94 }}
                    style={{
                      width: 44, height: 44,
                      borderRadius: '50%',
                      background: 'var(--wt-accent-gold)',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}
                    aria-label="Submit topic"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="#1A1A2E">
                      <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                    </svg>
                  </motion.button>
                )}
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* LAUNCHING flash overlay */}
      <AnimatePresence>
        {voiceState === 'LAUNCHING' && (
          <motion.div
            key="launching-flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{
              position: 'fixed', inset: 0, zIndex: 50,
              background: 'rgba(255,248,235,0.15)',
              pointerEvents: 'none',
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
