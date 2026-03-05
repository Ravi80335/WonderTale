// screens/story/VoiceInputScreen.tsx
//
// Two-phase screen shown after mic tap (HomeScreen) or text/suggestion submit.
//
//  Phase — listening  [audio mic path only]
//    IDEA_BUBBLES float around the companion (top half).
//    Mic waveform + "Tell me your story idea!" shown in bottom half.
//    Agent greeting words appear in the bottom area as they arrive — user
//    still speaks their topic into the live mic.
//    Transitions to → conjuring on tool_call:research_topic.
//
//  Phase — conjuring  [both paths]
//    Text/suggestion mode enters here immediately (topic already sent as text turn).
//    IDEA_BUBBLES exit; "Conjuring your adventure…" shown while story is built.
//    StoryFlowOrchestrator transitions to STORY_TRANSITION on sessionStatus ACTIVE.

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import { useApp } from '../../context/AppContext';
import { useSession } from '../../context/SessionContext';
import { useAudioCapture } from '../../hooks/useAudioCapture';
import type { WordEmotion } from '../../types';
import StreamingWord from '../../components/story/StreamingWord';

// Shared with StoryTransitionScreen — companion rests here before handoff
export const TRANSITION_COMPANION_TOP_PCT = 0.28;

// ── Floating idea bubbles ─────────────────────────────────────────────────────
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

// ── Greeting typewriter: word-emotion helpers ─────────────────────────────────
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
  const { currentStoryTopic } = useApp();
  const { setMessageHandler, greeting, sendAudio, isConnected, sessionMode, isThinking } = useSession();
  const { amplitude, startCapture, stopCapture } = useAudioCapture();

  // listening — audio mic path: user hasn't spoken topic yet
  // conjuring — research started (audio) OR text/suggestion mode (direct)
  const [phase, setPhase] = useState<'listening' | 'conjuring'>(
    currentStoryTopic ? 'conjuring' : 'listening',
  );

  // Greeting text accumulated from agent transcriptions
  const agentTextRef = useRef('');
  const [agentText, setAgentText] = useState('');
  const [typedCount, setTypedCount] = useState(0);
  const greetingScrollRef = useRef<HTMLDivElement | null>(null);

  // ── Auto-launch on mount ──────────────────────────────────────────────────
  const launchedRef = useRef(false);
  useEffect(() => {
    if (launchedRef.current) return;
    launchedRef.current = true;
    if (currentStoryTopic) {
      onLaunch(currentStoryTopic, 'text');
    } else {
      onLaunch('', 'audio');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── WS message handler ────────────────────────────────────────────────────
  useEffect(() => {
    agentTextRef.current = '';
    setAgentText('');
    setTypedCount(0);
    setMessageHandler((msg) => {
      if (msg.type === 'transcription' && msg.text) {
        // Accumulate greeting text — stay in listening phase so mic stays visible.
        // User still needs to speak their topic; we only switch on research_topic.
        const prev = agentTextRef.current;
        const sep = prev && !prev.endsWith(' ') && !msg.text.startsWith(' ') ? ' ' : '';
        agentTextRef.current += sep + msg.text;
        setAgentText(agentTextRef.current);
      }
      if (msg.type === 'tool_call' && msg.name === 'research_topic') {
        // Agent received the topic and started research — now show conjuring state
        setPhase('conjuring');
      }
    });
    return () => setMessageHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Mic streaming ─────────────────────────────────────────────────────────
  // Deps: only isConnected + sessionMode — startCapture/stopCapture/sendAudio are
  // intentionally omitted because startCapture changes identity whenever isCapturing
  // flips, which would cause the effect to restart and re-fetch the worklet each time.
  useEffect(() => {
    if (!isConnected || sessionMode !== 'audio') return;
    // bypassVAD: send continuous audio so the Gemini Live BIDI session stays
    // alive while the agent greets the child. Without this, client-side VAD
    // drops all silence frames → server receives nothing → closes the session
    // as soon as the greeting turn completes (before the child can speak).
    startCapture((chunk) => sendAudio(chunk), { bypassVAD: true }).catch(console.error);
    return () => stopCapture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, sessionMode]);

  // ── Greeting typewriter ───────────────────────────────────────────────────
  useEffect(() => {
    const words = (agentText || greeting).split(/\s+/).filter(Boolean);
    if (typedCount >= words.length) return;
    const t = setTimeout(() => setTypedCount(c => c + 1), 65);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typedCount, agentText, greeting]);

  useEffect(() => {
    if (!greetingScrollRef.current) return;
    greetingScrollRef.current.scrollTo({ top: greetingScrollRef.current.scrollHeight, behavior: 'auto' });
  }, [typedCount]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const displayGreeting = agentText || greeting;
  const greetingWords = displayGreeting.split(/\s+/).filter(Boolean);
  const visibleGreetingWords = greetingWords.slice(0, typedCount);
  const visibleGreetingWordsWithEmotion = visibleGreetingWords.map((w, i) => ({
    word: w,
    emotion: grEmotion(w, i > 0 ? visibleGreetingWords[i - 1] : null),
  }));

  // Normalize amplitude for visualization: real speech is ~0.01–0.1
  const vizAmp = Math.min(1, amplitude * 12);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--wt-bg-story)',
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
          zIndex: 60,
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

      {/* Ambient glow */}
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

      {/* ── IDEA_BUBBLES — listening phase only ────────────────────────────── */}
      <AnimatePresence>
        {phase === 'listening' &&
          IDEA_BUBBLES.map((b, i) => (
            <motion.div
              key={b.emoji}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{
                opacity: [0.55, 0.85, 0.55],
                y: [0, -12, 0],
                x: [0, i % 2 === 0 ? 5 : -5, 0],
              }}
              exit={{ opacity: 0, scale: 0.3, transition: { duration: 0.4 } }}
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

      {/* ── Companion — fixed throughout ────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, scale: 0.85, x: '-50%' }}
        animate={{ opacity: 1, scale: 1, x: '-50%' }}
        transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
        style={{
          position: 'fixed',
          top: `calc(${TRANSITION_COMPANION_TOP_PCT * 100}% - 100px)`,
          left: '50%',
          zIndex: 50,
          pointerEvents: 'none',
        }}
      >
        <CompanionPlaceholder state="casting_spell" size={200} />
      </motion.div>

      {/* ── Bottom content area ─────────────────────────────────────────────── */}
      <div
        style={{
          position: 'fixed',
          left: 0, right: 0,
          top: `calc(${TRANSITION_COMPANION_TOP_PCT * 100}% + 116px)`,
          bottom: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '0 28px calc(40px + env(safe-area-inset-bottom))',
          zIndex: 10,
          gap: 16,
        }}
      >
        <AnimatePresence mode="wait">

          {/* ── Phase: listening (audio mic path) ── */}
          {phase === 'listening' && (
            <motion.div
              key="listening"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16, transition: { duration: 0.25 } }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 16,
                width: '100%',
                flex: 1,
                minHeight: 0,
              }}
            >
              {/* Greeting typewriter — appears as agent speaks, sits above mic UI */}
              <AnimatePresence>
                {displayGreeting ? (
                  <motion.div
                    key="greeting-in-listening"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    ref={greetingScrollRef}
                    className="story-text"
                    style={{
                      fontFamily: 'var(--wt-font-primary)',
                      fontSize: 18,
                      lineHeight: 1.7,
                      color: 'var(--wt-text-primary)',
                      textAlign: 'center',
                      maxWidth: 340,
                      maxHeight: '18vh',
                      overflowY: 'auto',
                      scrollbarWidth: 'none',
                      flex: '0 1 auto',
                    }}
                  >
                    {visibleGreetingWordsWithEmotion.map(({ word, emotion }, i) => (
                      <span key={i}>
                        <StreamingWord text={word} emotion={emotion} index={i} instant={false} />{' '}
                      </span>
                    ))}
                  </motion.div>
                ) : (
                  <motion.p
                    key="prompt"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    style={{
                      fontFamily: 'var(--wt-font-display)',
                      fontSize: 22, fontWeight: 700,
                      color: 'var(--wt-text-primary)',
                      textAlign: 'center',
                      margin: 0,
                      textShadow: '0 0 20px rgba(139,159,212,0.3)',
                    }}
                  >
                    Tell me your story idea!
                  </motion.p>
                )}
              </AnimatePresence>

              {/* Spacer pushes mic to bottom */}
              <div style={{ flex: 1 }} />

              {/* Mic visualizer — amplitude-driven glow rings */}
              <div style={{ position: 'relative', width: 80, height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {/* Outer ring — breathes with amplitude */}
                <motion.div
                  animate={{
                    scale: 1 + vizAmp * 0.9,
                    opacity: 0.15 + vizAmp * 0.45,
                  }}
                  transition={{ duration: 0.07, ease: 'linear' }}
                  style={{
                    position: 'absolute',
                    width: 96, height: 96,
                    borderRadius: '50%',
                    background: 'rgba(255,209,102,0.25)',
                    boxShadow: `0 0 ${12 + vizAmp * 32}px rgba(255,209,102,0.5)`,
                  }}
                />
                {/* Mid ring */}
                <motion.div
                  animate={{
                    scale: 1 + vizAmp * 0.5,
                    opacity: 0.25 + vizAmp * 0.4,
                  }}
                  transition={{ duration: 0.07, ease: 'linear' }}
                  style={{
                    position: 'absolute',
                    width: 84, height: 84,
                    borderRadius: '50%',
                    border: '1.5px solid rgba(255,209,102,0.4)',
                  }}
                />
                {/* Mic core */}
                <div
                  style={{
                    width: 72, height: 72,
                    borderRadius: '50%',
                    background: 'var(--wt-accent-gold)',
                    boxShadow: 'var(--wt-glow-gold-active)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    zIndex: 1,
                  }}
                >
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="#1A1A2E">
                    <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                  </svg>
                </div>
              </div>

              {/* Listening pulse */}
              <motion.p
                animate={{ opacity: [0.45, 0.85, 0.45] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                style={{
                  fontFamily: 'var(--wt-font-primary)',
                  fontSize: 14, fontWeight: 400,
                  color: isThinking ? 'var(--wt-accent-gold)' : 'var(--wt-text-muted)',
                  textAlign: 'center',
                  letterSpacing: '0.06em',
                  margin: 0,
                  flexShrink: 0,
                }}
              >
                {isThinking ? 'Thinking…' : 'Listening…'}
              </motion.p>
            </motion.div>
          )}

          {/* ── Phase: conjuring (research started or text mode) ── */}
          {phase === 'conjuring' && (
            <motion.div
              key="conjuring"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 14,
                width: '100%',
                flex: 1,
              }}
            >
              {/* Greeting text if it arrived before phase switch */}
              <AnimatePresence>
                {displayGreeting && (
                  <motion.div
                    key="greeting-in-conjuring"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    ref={greetingScrollRef}
                    className="story-text"
                    style={{
                      fontFamily: 'var(--wt-font-primary)',
                      fontSize: 18,
                      lineHeight: 1.7,
                      color: 'var(--wt-text-primary)',
                      textAlign: 'center',
                      maxWidth: 340,
                      maxHeight: '22vh',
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

              <motion.p
                animate={{ opacity: [0.35, 0.75, 0.35] }}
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
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* Entry flash */}
      <motion.div
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        style={{
          position: 'fixed', inset: 0, zIndex: 55,
          background: 'rgba(255,248,235,0.15)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
