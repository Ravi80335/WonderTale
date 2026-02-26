// screens/story/VoiceInputScreen.tsx — Spec §5.1: Screen 3
// State machine: IDLE → LISTENING → PROCESSING → CONFIRMING → LAUNCHING

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import AudioWaveform from '../../components/AudioWaveform';
import { useAudioCapture } from '../../hooks/useAudioCapture';
import { useApp } from '../../context/AppContext';
import type { VoiceInputState, CompanionState } from '../../types';

// Floating idea bubbles
const IDEA_BUBBLES = [
  { emoji: '🦕', x: '8%',  y: '15%', size: 48 },
  { emoji: '🚀', x: '72%', y: '10%', size: 44 },
  { emoji: '🌊', x: '20%', y: '28%', size: 40 },
  { emoji: '🐉', x: '65%', y: '25%', size: 46 },
  { emoji: '⭐', x: '40%', y: '8%',  size: 38 },
  { emoji: '🌲', x: '80%', y: '40%', size: 42 },
  { emoji: '🦋', x: '5%',  y: '45%', size: 36 },
  { emoji: '🏰', x: '55%', y: '42%', size: 44 },
];

const COMPANION_STATES: Record<VoiceInputState, CompanionState> = {
  IDLE:        'listening_eager',
  LISTENING:   'listening_active',
  PROCESSING:  'thinking',
  CONFIRMING:  'excited',
  LAUNCHING:   'casting_spell',
  SUGGESTIONS: 'listening_eager',
};

// ── Story Launch Vortex Animation ──────────────────
function StoryLaunchVortex() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Make canvas full screen
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let animationFrame: number;
    let startTime = performance.now();
    const cx = canvas.width / 2;
    const cy = canvas.height / 2 - 80; // approximate companion position

    const particles: { angle: number, radius: number, speed: number, size: number, color: string }[] = [];

    // Initialize initial particles
    for (let i = 0; i < 60; i++) {
        particles.push({
            angle: Math.random() * Math.PI * 2,
            radius: Math.random() * 20, // Start close to center
            speed: 2 + Math.random() * 5,
            size: 1 + Math.random() * 3,
            color: Math.random() > 0.5 ? '#FFD166' : '#FFF8F0' // Gold or Cream
        });
    }

    const draw = (t: DOMHighResTimeStamp) => {
      const elapsed = t - startTime;
      
      // Phase darkens background
      const darkOverlayAlpha = Math.min(0.95, elapsed / 800);
      ctx.fillStyle = `rgba(13, 13, 26, ${Math.max(0, darkOverlayAlpha - 0.1)})`; // Clear with trailing effect
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Phase 3: White flash peak at 1000ms
      if (elapsed > 800 && elapsed < 1200) {
          const flashProgress = (elapsed - 800) / 200; // 0 to 1 at 1000ms, then >1
          const flashIntensity = flashProgress <= 1 ? flashProgress : 2 - flashProgress;
          ctx.fillStyle = `rgba(255, 248, 240, ${Math.max(0, flashIntensity)})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      // Draw and update particles
      if (elapsed < 1000) {
          particles.forEach(p => {
              // Spiral outward
              p.angle += 0.1; 
              p.radius += p.speed * (elapsed / 200); // Accelerate
              
              const px = cx + Math.cos(p.angle) * p.radius;
              const py = cy + Math.sin(p.angle) * p.radius;

              ctx.beginPath();
              ctx.arc(px, py, p.size * (1 + elapsed/500), 0, Math.PI * 2);
              ctx.fillStyle = p.color;
              ctx.shadowColor = p.color;
              ctx.shadowBlur = 10;
              ctx.fill();
          });
      }

      if (elapsed < 2000) {
          animationFrame = requestAnimationFrame(draw);
      }
    };

    animationFrame = requestAnimationFrame(draw);

    return () => {
        cancelAnimationFrame(animationFrame);
        window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <motion.canvas
      ref={canvasRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0, zIndex: 50, pointerEvents: 'none', mixBlendMode: 'screen'
      }}
    />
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
  const [topic, setTopic]                     = useState(currentStoryTopic || '');
  const [amplitudes, setAmplitudes]            = useState<number[]>([]);
  const { isCapturing, startCapture, stopCapture } = useAudioCapture();
  void isCapturing;

  // Idle timeout → SUGGESTIONS
  useEffect(() => {
    if (voiceState !== 'IDLE') return;
    const t = setTimeout(() => setVoiceState('SUGGESTIONS'), 5000);
    return () => clearTimeout(t);
  }, [voiceState]);

  const startListening = useCallback(async () => {
    setVoiceState('LISTENING');
    try {
      await startCapture((chunk) => {
        // TODO: send to WebSocket once backend real-time voice is wired
        // analyse amplitude for waveform
        const int16 = new Int16Array(chunk);
        const bars = Array.from({ length: 15 }, (_, i) => {
          const start = Math.floor((i / 15) * int16.length);
          const end = Math.floor(((i + 1) / 15) * int16.length);
          let sum = 0;
          for (let j = start; j < end; j++) sum += Math.abs(int16[j]);
          return Math.min(1, (sum / (end - start)) / 8000);
        });
        setAmplitudes(bars);
      });
      // Simulate 3s listening then processing
      setTimeout(() => {
        stopCapture();
        setAmplitudes([]);
        setVoiceState('PROCESSING');
        // Simulate AI parse: show confirming after 1.5s
        setTimeout(() => {
          setTopic(topic || 'a magical adventure');
          setVoiceState('CONFIRMING');
        }, 1500);
      }, 3000);
    } catch {
      setVoiceState('IDLE');
    }
  }, [startCapture, stopCapture, topic]);

  const handleLaunch = () => {
    setVoiceState('LAUNCHING');
    setTimeout(() => onLaunch(topic), 2500);
  };

  const companionState = COMPANION_STATES[voiceState];

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'var(--wt-bg-secondary)',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'calc(32px + env(safe-area-inset-bottom))',
        overflow: 'hidden',
      }}
    >
      {/* Back button */}
      <button
        onClick={onBack}
        style={{
          position: 'absolute', top: 'calc(16px + env(safe-area-inset-top))', left: 16,
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--wt-text-muted)', fontSize: 24, zIndex: 10,
          minWidth: 44, minHeight: 44, display: 'flex', alignItems: 'center',
        }}
      >
        ←
      </button>

      {/* Floating idea bubbles (IDLE / SUGGESTIONS) */}
      <AnimatePresence>
        {(voiceState === 'IDLE' || voiceState === 'SUGGESTIONS') &&
          IDEA_BUBBLES.map((b, i) => (
            <motion.div
              key={b.emoji}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{
                opacity: [0.4, 0.7, 0.4],
                y: [0, -10, 0],
              }}
              exit={{ opacity: 0, scale: 0.3 }}
              transition={{
                opacity: { duration: 3 + i * 0.4, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 4 + i * 0.3, repeat: Infinity, ease: 'easeInOut' },
                scale: { duration: 0.4 },
              }}
              style={{
                position: 'absolute',
                left: b.x, top: b.y,
                fontSize: b.size,
                pointerEvents: 'none',
                zIndex: 1,
              }}
            >
              {b.emoji}
            </motion.div>
          ))}
      </AnimatePresence>

      {/* Companion — 200×200px */}
      <motion.div
        layout
        style={{ position: 'relative', zIndex: 2, marginTop: 80 }}
        animate={{
          scale: voiceState === 'LAUNCHING' ? 1.2 : 1,
          opacity: voiceState === 'LAUNCHING' ? 0 : 1, // Fades into the light
        }}
        transition={{ duration: 0.4, opacity: { delay: 0.8, duration: 0.2 } }}
      >
        <CompanionPlaceholder state={companionState} size={200} />
      </motion.div>

      {/* Centre content */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, zIndex: 2, width: '100%', padding: '0 32px' }}>

        {/* IDLE: prompt text */}
        <AnimatePresence mode="wait">
          {voiceState === 'IDLE' && (
            <motion.h2
              key="idle-prompt"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              style={{
                fontFamily: 'var(--wt-font-display)', fontSize: 28, fontWeight: 700,
                color: 'var(--wt-text-primary)', textAlign: 'center',
                animation: 'wt-breathe-opacity 4s ease-in-out infinite',
              }}
            >
              Tell me your story idea!
            </motion.h2>
          )}

          {/* PROCESSING: speech bubble */}
          {voiceState === 'PROCESSING' && (
            <motion.p
              key="processing"
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              style={{
                fontFamily: 'var(--wt-font-primary)', fontSize: 22, fontWeight: 600,
                color: 'var(--wt-accent-amber)', textAlign: 'center',
              }}
            >
              Ooh, I love that idea!
            </motion.p>
          )}

          {/* CONFIRMING: topic + yes/change buttons */}
          {voiceState === 'CONFIRMING' && (
            <motion.div
              key="confirming"
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, width: '100%' }}
            >
              <p style={{
                fontFamily: 'var(--wt-font-display)', fontSize: 24, fontWeight: 700,
                color: 'var(--wt-text-primary)', textAlign: 'center',
              }}>
                A story about{' '}
                <span style={{ color: 'var(--wt-accent-gold)' }}>{topic}</span>!
              </p>
              <button
                onClick={handleLaunch}
                style={{
                  width: '100%', height: 75,
                  background: 'var(--wt-accent-gold)', color: 'var(--wt-text-on-accent)',
                  fontFamily: 'var(--wt-font-primary)', fontSize: 20, fontWeight: 600,
                  borderRadius: 'var(--wt-radius-lg)', border: 'none', cursor: 'pointer',
                  boxShadow: '0 0 24px rgba(255,209,102,0.3)',
                }}
              >
                Yes, let's go! ✦
              </button>
              <button
                onClick={() => { setVoiceState('IDLE'); setTopic(''); }}
                style={{
                  width: '100%', height: 56,
                  background: 'rgba(45,53,97,0.8)', color: 'var(--wt-text-secondary)',
                  fontFamily: 'var(--wt-font-primary)', fontSize: 16, fontWeight: 500,
                  borderRadius: 'var(--wt-radius-md)', border: '1px solid rgba(255,248,240,0.1)',
                  cursor: 'pointer',
                }}
              >
                Hmm, change it
              </button>
            </motion.div>
          )}

          {/* SUGGESTIONS: 3 illustrated suggestion cards */}
          {voiceState === 'SUGGESTIONS' && (
            <motion.div
              key="suggestions"
              initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
              style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '0 8px', scrollbarWidth: 'none' }}
            >
              {[
                { emoji: '🦕', label: 'Dino story' },
                { emoji: '🌊', label: 'Ocean tale' },
                { emoji: '🚀', label: 'Space quest' },
              ].map((s) => (
                <button
                  key={s.label}
                  onClick={() => { setTopic(s.label); setVoiceState('CONFIRMING'); }}
                  style={{
                    flexShrink: 0, width: 100,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                    padding: '16px 12px',
                    background: 'var(--wt-bg-surface)',
                    borderRadius: 'var(--wt-radius-md)',
                    border: '1px solid rgba(255,248,240,0.1)',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: 36 }}>{s.emoji}</span>
                  <span style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 13, color: 'var(--wt-text-primary)' }}>{s.label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Waveform (LISTENING only) */}
        <AnimatePresence>
          {voiceState === 'LISTENING' && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            >
              <AudioWaveform amplitudes={amplitudes} active />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mic button — IDLE / SUGGESTIONS */}
        <AnimatePresence>
          {(voiceState === 'IDLE' || voiceState === 'SUGGESTIONS') && (
            <motion.button
              key="mic"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: [1, 1.06, 1] }}
              exit={{ opacity: 0 }}
              transition={{ scale: { repeat: Infinity, duration: 2, ease: 'easeInOut' } }}
              onClick={startListening}
              aria-label="Tap to speak"
              style={{
                width: 100, height: 100, borderRadius: '50%',
                background: 'var(--wt-accent-gold)', border: 'none', cursor: 'pointer',
                boxShadow: 'var(--wt-glow-gold-active)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="#FFF8F0">
                <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
              </svg>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Signature Launch Transition Vortex */}
      <AnimatePresence>
        {voiceState === 'LAUNCHING' && <StoryLaunchVortex />}
      </AnimatePresence>
    </div>
  );
}
