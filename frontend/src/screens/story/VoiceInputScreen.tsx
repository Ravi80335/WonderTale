// screens/story/VoiceInputScreen.tsx — Spec §5.1: Screen 3
// State machine: IDLE → LISTENING → PROCESSING → CONFIRMING → LAUNCHING

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import AudioWaveform from '../../components/AudioWaveform';
import { useApp } from '../../context/AppContext';
import type { VoiceInputState, CompanionState } from '../../types';

// Minimal interface for cross-browser SpeechRecognition (not in TS dom lib by default)
interface ISpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
}
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SpeechRecognitionCtor: (new () => ISpeechRecognition) | undefined =
  (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

// Shared with StoryTransitionScreen — companion lands here before handoff
export const TRANSITION_COMPANION_TOP_PCT = 0.28;

// Floating idea bubbles — illustrated circles per spec §5.1
const IDEA_BUBBLES = [
  { emoji: '🦕', x: '8%',  y: '12%', size: 50, hue: 'rgba(127,182,133,0.25)' },
  { emoji: '🚀', x: '72%', y: '8%',  size: 46, hue: 'rgba(139,159,212,0.25)' },
  { emoji: '🌊', x: '18%', y: '26%', size: 42, hue: 'rgba(91,190,238,0.25)' },
  { emoji: '🐉', x: '65%', y: '22%', size: 48, hue: 'rgba(212,131,143,0.25)' },
  { emoji: '⭐', x: '40%', y: '6%',  size: 40, hue: 'rgba(255,209,102,0.25)' },
  { emoji: '🌲', x: '80%', y: '38%', size: 44, hue: 'rgba(127,182,133,0.25)' },
  { emoji: '🦋', x: '5%',  y: '42%', size: 38, hue: 'rgba(192,160,224,0.25)' },
  { emoji: '🏰', x: '55%', y: '40%', size: 46, hue: 'rgba(240,183,117,0.25)' },
];

const COMPANION_STATES: Record<VoiceInputState, CompanionState> = {
  IDLE:        'listening_eager',
  LISTENING:   'listening_active',
  PROCESSING:  'thinking',
  CONFIRMING:  'excited',
  LAUNCHING:   'casting_spell',
  SUGGESTIONS: 'listening_eager',
};

// ── Concentric pulse rings for LISTENING mic ──────────────────────────────────
function ConcentricRings() {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
      {[0, 1, 2].map(i => (
        <motion.div
          key={i}
          initial={{ scale: 1, opacity: 0.6 }}
          animate={{ scale: 2.2, opacity: 0 }}
          transition={{
            duration: 1.8,
            repeat: Infinity,
            delay: i * 0.6,
            ease: 'easeOut',
          }}
          style={{
            position: 'absolute',
            width: 120, height: 120,
            borderRadius: '50%',
            border: '2px solid var(--wt-accent-gold)',
          }}
        />
      ))}
    </div>
  );
}

interface VoiceInputScreenProps {
  onLaunch: (topic: string) => void;
  onBack: () => void;
}

export default function VoiceInputScreen({ onLaunch, onBack }: VoiceInputScreenProps) {
  const { setScreen, currentStoryTopic } = useApp();
  void setScreen;
  const [voiceState, setVoiceState] = useState<VoiceInputState>(
    currentStoryTopic ? 'CONFIRMING' : 'IDLE'
  );
  const [topic, setTopic]       = useState(currentStoryTopic || '');
  const [amplitudes, setAmplitudes] = useState<number[]>([]);

  // Refs for cleanup
  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const waveformTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Simulated waveform: random bars that pulse while LISTENING
  const startWaveform = useCallback(() => {
    waveformTimerRef.current = setInterval(() => {
      setAmplitudes(Array.from({ length: 15 }, () => 0.15 + Math.random() * 0.75));
    }, 90);
  }, []);

  const stopWaveform = useCallback(() => {
    if (waveformTimerRef.current) {
      clearInterval(waveformTimerRef.current);
      waveformTimerRef.current = null;
    }
    setAmplitudes([]);
  }, []);

  const finishListening = useCallback((recognized: string) => {
    stopWaveform();
    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    setVoiceState('PROCESSING');
    setTimeout(() => {
      setTopic(recognized || 'a magical adventure');
      setVoiceState('CONFIRMING');
    }, 1200);
  }, [stopWaveform]);

  // Idle timeout → SUGGESTIONS
  useEffect(() => {
    if (voiceState !== 'IDLE') return;
    const t = setTimeout(() => setVoiceState('SUGGESTIONS'), 5000);
    return () => clearTimeout(t);
  }, [voiceState]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopWaveform();
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    };
  }, [stopWaveform]);

  const startListening = useCallback(async () => {
    setVoiceState('LISTENING');
    startWaveform();

    if (SpeechRecognitionCtor) {
      // ── Web Speech API path ────────────────────────────────────────────────
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0]?.[0]?.transcript?.trim() ?? '';
        finishListening(transcript);
      };
      recognition.onerror = () => {
        finishListening(topic || 'a magical adventure');
      };
      recognition.onend = () => {
        // If no result/error fired yet (e.g. silence timeout), treat as fallback
        if (voiceState === 'LISTENING') {
          finishListening(topic || 'a magical adventure');
        }
      };

      try {
        recognition.start();
      } catch {
        finishListening(topic || 'a magical adventure');
      }
    } else {
      // ── Fallback: 4s timer ─────────────────────────────────────────────────
      fallbackTimerRef.current = setTimeout(() => {
        finishListening(topic || 'a magical adventure');
      }, 4000);
    }

    // Safety cap: regardless of speech API, resolve after 12s
    fallbackTimerRef.current = setTimeout(() => {
      recognitionRef.current?.abort();
      finishListening(topic || 'a magical adventure');
    }, 12000);
  }, [startWaveform, finishListening, topic, voiceState]);

  const handleLaunch = () => {
    setVoiceState("LAUNCHING");
    // Call immediately — StoryTransitionScreen owns the cinematic transition
    setTimeout(() => onLaunch(topic), 300);
  };

  const companionState = COMPANION_STATES[voiceState];
  const isListening = voiceState === "LISTENING";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        // Deep indigo story background per Spec §5.1
        background: "var(--wt-bg-story)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "calc(40px + env(safe-area-inset-bottom))",
        overflow: "hidden",
      }}
    >
      {/* Back button */}
      <button
        onClick={onBack}
        style={{
          position: "absolute",
          top: "calc(16px + env(safe-area-inset-top))",
          left: 16,
          background: "rgba(45,53,97,0.6)",
          border: "1px solid rgba(255,248,240,0.1)",
          borderRadius: "var(--wt-radius-full)",
          cursor: "pointer",
          color: "var(--wt-text-muted)",
          fontSize: 18,
          zIndex: 10,
          width: 44,
          height: 44,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backdropFilter: "blur(8px)",
        }}
        aria-label="Go back"
      >
        ←
      </button>

      {/* Subtle ambient glow at top */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: "20%",
          right: "20%",
          height: 200,
          background: "radial-gradient(ellipse at top, rgba(139,159,212,0.12) 0%, transparent 70%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* ── Floating idea bubbles — illustrated circles (IDLE / SUGGESTIONS) ── */}
      <AnimatePresence>
        {(voiceState === "IDLE" || voiceState === "SUGGESTIONS") &&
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
                opacity: { duration: 3.5 + i * 0.3, repeat: Infinity, ease: "easeInOut" },
                y: { duration: 4 + i * 0.4, repeat: Infinity, ease: "easeInOut" },
                x: { duration: 5 + i * 0.5, repeat: Infinity, ease: "easeInOut" },
                scale: { duration: 0.5 },
              }}
              style={{
                position: "absolute",
                left: b.x,
                top: b.y,
                // Round illustrated circle per spec "30–50px circles with theme illustrations inside"
                width: b.size,
                height: b.size,
                borderRadius: "50%",
                background: b.hue,
                border: "1.5px solid rgba(255,248,240,0.15)",
                backdropFilter: "blur(4px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 4px 16px ${b.hue.replace("0.25", "0.4")}`,
                pointerEvents: "none",
                zIndex: 1,
                fontSize: b.size * 0.5,
              }}
            >
              {b.emoji}
            </motion.div>
          ))}
      </AnimatePresence>

      {/* ── Companion ──
           Normal: in flex flow.
           LAUNCHING: keep invisible spacer in flex (holds layout) while the
           real companion flies fixed to StoryTransitionScreen coords.        */}

      {/* Spacer — always in flex flow so buttons never jump */}
      <div style={{
        position: 'relative', zIndex: 2, marginTop: 72,
        width: 200, height: 200, flexShrink: 0,
      }}>
        {/* In-flow companion — hidden while fixed flier takes over */}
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
              top: 'calc(17% + 72px)', // match where it was in flex flow
              left: '50%',
              x: '-50%',
              opacity: 1,
              scale: 1,
            }}
            animate={{
              top: `calc(${TRANSITION_COMPANION_TOP_PCT * 100}% - 100px)`,
              left: '50%',
              x: '-50%',
              opacity: 1,
              scale: 1,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{
              position: 'fixed',
              zIndex: 50,
              pointerEvents: 'none',
            }}
          >
            <CompanionPlaceholder state="casting_spell" size={200} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Centre content ── */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, zIndex: 2, width: "100%", padding: "0 28px" }}>
        <AnimatePresence mode="wait">
          {/* IDLE: breathing prompt */}
          {voiceState === "IDLE" && (
            <motion.h2
              key="idle-prompt"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              style={{
                fontFamily: "var(--wt-font-display)",
                fontSize: 28,
                fontWeight: 700,
                color: "var(--wt-text-primary)",
                textAlign: "center",
                animation: "wt-breathe-opacity 4s ease-in-out infinite",
                textShadow: "0 0 20px rgba(139,159,212,0.3)",
              }}
            >
              Tell me your story idea!
            </motion.h2>
          )}

          {/* LISTENING: prompt fades to 40% per spec */}
          {voiceState === "LISTENING" && (
            <motion.h2
              key="listening-prompt"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              style={{
                fontFamily: "var(--wt-font-display)",
                fontSize: 24,
                fontWeight: 700,
                color: "var(--wt-text-primary)",
                textAlign: "center",
              }}
            >
              Tell me your story idea!
            </motion.h2>
          )}

          {/* PROCESSING: speech bubble per spec */}
          {voiceState === "PROCESSING" && (
            <motion.div
              key="processing"
              initial={{ opacity: 0, scale: 0.85, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              style={{
                background: "rgba(26,31,58,0.85)",
                backdropFilter: "blur(12px)",
                border: "1px solid rgba(255,209,102,0.3)",
                borderRadius: "var(--wt-radius-lg)",
                padding: "14px 24px",
                boxShadow: "0 0 24px rgba(255,209,102,0.15)",
              }}
            >
              <p
                style={{
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 22,
                  fontWeight: 600,
                  color: "var(--wt-accent-amber)",
                  textAlign: "center",
                  margin: 0,
                }}
              >
                Ooh, I love that idea! ✨
              </p>
            </motion.div>
          )}

          {/* CONFIRMING: topic + yes/change buttons */}
          {voiceState === "CONFIRMING" && (
            <motion.div
              key="confirming"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, width: "100%" }}
            >
              <p
                style={{
                  fontFamily: "var(--wt-font-display)",
                  fontSize: 24,
                  fontWeight: 700,
                  color: "var(--wt-text-primary)",
                  textAlign: "center",
                  lineHeight: 1.3,
                }}
              >
                A story about <span style={{ color: "var(--wt-accent-gold)", textShadow: "0 0 16px rgba(255,209,102,0.4)" }}>{topic}</span>!
              </p>

              {/* Yes button — gold CTA 75px */}
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={handleLaunch}
                style={{
                  width: "100%",
                  height: 75,
                  background: "var(--wt-accent-gold)",
                  color: "var(--wt-text-on-accent)",
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 20,
                  fontWeight: 700,
                  borderRadius: "var(--wt-radius-lg)",
                  border: "none",
                  cursor: "pointer",
                  boxShadow: "0 0 32px rgba(255,209,102,0.4)",
                  letterSpacing: "0.01em",
                }}
              >
                Yes, let's go! ✦
              </motion.button>

              {/* Change button — glass-morphism secondary per spec */}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  setVoiceState("IDLE");
                  setTopic("");
                }}
                style={{
                  width: "100%",
                  height: 56,
                  background: "rgba(45,53,97,0.5)",
                  backdropFilter: "blur(12px)",
                  WebkitBackdropFilter: "blur(12px)",
                  color: "var(--wt-text-secondary)",
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 16,
                  fontWeight: 500,
                  borderRadius: "var(--wt-radius-md)",
                  border: "1px solid rgba(255,248,240,0.15)",
                  cursor: "pointer",
                }}
              >
                Hmm, change it
              </motion.button>
            </motion.div>
          )}

          {/* SUGGESTIONS: illustrated suggestion cards */}
          {voiceState === "SUGGESTIONS" && (
            <motion.div
              key="suggestions"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              style={{ display: "flex", gap: 12, padding: "0 4px", scrollbarWidth: "none" }}
            >
              {[
                { emoji: "🦕", label: "Dino story", color: "rgba(127,182,133,0.2)" },
                { emoji: "🌊", label: "Ocean tale", color: "rgba(91,190,238,0.2)" },
                { emoji: "🚀", label: "Space quest", color: "rgba(139,159,212,0.2)" },
              ].map((s, i) => (
                <motion.button
                  key={s.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setTopic(s.label);
                    setVoiceState("CONFIRMING");
                  }}
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 10,
                    padding: "20px 8px 16px",
                    background: s.color,
                    borderRadius: "var(--wt-radius-lg)",
                    border: "1.5px solid rgba(255,248,240,0.12)",
                    cursor: "pointer",
                    backdropFilter: "blur(8px)",
                  }}
                >
                  <span style={{ fontSize: 44 }}>{s.emoji}</span>
                  <span
                    style={{
                      fontFamily: "var(--wt-font-primary)",
                      fontSize: 14,
                      fontWeight: 600,
                      color: "var(--wt-text-primary)",
                    }}
                  >
                    {s.label}
                  </span>
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Waveform (LISTENING only) */}
        <AnimatePresence>
          {voiceState === "LISTENING" && (
            <motion.div
              initial={{ opacity: 0, scaleX: 0.6 }}
              animate={{ opacity: 1, scaleX: 1 }}
              exit={{ opacity: 0, scaleX: 0.6 }}
              transition={{ duration: 0.3 }}
            >
              <AudioWaveform amplitudes={amplitudes} active />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mic button — IDLE / SUGGESTIONS with concentric rings on LISTENING */}
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {isListening && <ConcentricRings />}

          <AnimatePresence>
            {(voiceState === "IDLE" || voiceState === "SUGGESTIONS" || voiceState === "LISTENING") && (
              <motion.button
                key="mic"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{
                  opacity: 1,
                  scale: isListening ? 1.0 : [1, 1.06, 1],
                  width: isListening ? 120 : 100,
                  height: isListening ? 120 : 100,
                }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{
                  scale: isListening ? { duration: 0.3 } : { repeat: Infinity, duration: 2, ease: "easeInOut" },
                  width: { duration: 0.3 },
                  height: { duration: 0.3 },
                }}
                onClick={voiceState === "LISTENING" ? undefined : startListening}
                aria-label="Tap to speak"
                style={{
                  borderRadius: "50%",
                  background: isListening ? "#E85D5D" : "var(--wt-accent-gold)",
                  border: "none",
                  cursor: voiceState === "LISTENING" ? "default" : "pointer",
                  boxShadow: isListening ? "0 0 40px rgba(232,93,93,0.5)" : "var(--wt-glow-gold-active)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  zIndex: 2,
                  position: "relative",
                }}
              >
                {isListening ? (
                  // Recording indicator
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="#FFF8F0">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                ) : (
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="#1A1A2E">
                    <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
                  </svg>
                )}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Companion scales up briefly on LAUNCHING, then screen switches */}
      <AnimatePresence>
        {voiceState === "LAUNCHING" && (
          <motion.div
            key="launching-flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 50,
              background: "rgba(255,248,235,0.15)",
              pointerEvents: "none",
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
