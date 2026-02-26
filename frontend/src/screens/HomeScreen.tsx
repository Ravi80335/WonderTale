// screens/HomeScreen.tsx — Spec §4.5: Screen 2 (Central Hub)

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import CompanionPlaceholder from '../components/CompanionPlaceholder';
import BottomNav from '../components/BottomNav';
import AmbientParticles from '../components/AmbientParticles';
import { useApp } from '../context/AppContext';

// ── Time-aware greeting ─────────────────────────────

function getGreeting(name: string): string {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 19) return `Good evening, ${name}! ✦`;
  if (hour >= 19 && hour < 20) return `Story time soon, ${name}? ✦`;
  return `Ready for a bedtime story, ${name}? ✦`;
}

// ── Quick Themes ────────────────────────────────────

const QUICK_THEMES = [
  { emoji: '🦕', label: 'Dino adventure',  topic: 'a dinosaur adventure' },
  { emoji: '🌊', label: 'Underwater',       topic: 'an underwater exploration' },
  { emoji: '🚀', label: 'Space mission',    topic: 'a mission to outer space' },
  { emoji: '🏰', label: 'Magic castle',     topic: 'a magical castle adventure' },
  { emoji: '🐉', label: 'Dragon friend',    topic: 'a friendly dragon' },
  { emoji: '🧚', label: 'Fairy forest',     topic: 'a fairy in an enchanted forest' },
];

// ── Component ───────────────────────────────────────

export default function HomeScreen() {
  const { profile, recentStories, setScreen, setCurrentStoryTopic } = useApp();

  const hour = new Date().getHours();
  // time-aware companion bg: golden (6-19), dusk (19-20), night (20+)
  const bgTint = useMemo(() => {
    if (hour >= 6 && hour < 19) return 'rgba(240,183,117,0.06)';
    if (hour >= 19 && hour < 20) return 'rgba(128,70,130,0.06)';
    return 'rgba(88,86,168,0.08)';
  }, [hour]);

  const handleMicTap = () => {
    setCurrentStoryTopic('');
    setScreen('VOICE_INPUT');
  };

  const handleThemeTap = (topic: string) => {
    setCurrentStoryTopic(topic);
    setScreen('VOICE_INPUT');
  };

  return (
    <div
      style={{
        position: 'absolute', inset: 0,
        margin: '0 auto', maxWidth: 480, // restricts width to a mobile aspect ratio
        background: 'var(--wt-bg-primary)',
        display: 'flex', flexDirection: 'column',
        overflowY: 'auto',
        overflowX: 'hidden',
        paddingBottom: 'calc(80px + env(safe-area-inset-bottom))',
        boxShadow: '0 0 40px rgba(0,0,0,0.5)',
      }}
    >
      {/* Status bar spacer */}
      <div style={{ height: 'calc(48px + env(safe-area-inset-top))', flexShrink: 0 }} />

      {/* Greeting — 92px zone */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        style={{
          padding: '0 24px',
          height: 92,
          display: 'flex',
          alignItems: 'center',
          background: 'linear-gradient(180deg, rgba(45,53,97,0.4) 0%, transparent 100%)',
          flexShrink: 0,
        }}
      >
        <h1
          style={{
            fontFamily: 'var(--wt-font-display)',
            fontSize: 24,
            fontWeight: 700,
            color: 'var(--wt-text-primary)',
            animation: 'wt-breathe-opacity 4s ease-in-out infinite',
          }}
        >
          {getGreeting(profile.name || 'friend')}
        </h1>
      </motion.div>

      {/* Companion Zone — 300px */}
      <div
        style={{
          position: 'relative',
          height: 300,
          margin: '0 16px',
          borderRadius: 'var(--wt-radius-lg)',
          background: `linear-gradient(180deg, #2D3561 0%, #1A1F3A 70%, #0D0D1A 100%)`,
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {/* Time-aware tint */}
        <div style={{ position: 'absolute', inset: 0, background: bgTint }} />
        {/* Ambient particles */}
        <AmbientParticles theme="night" count={12} />

        {/* Companion centered at bottom */}
        <div style={{
          position: 'absolute', bottom: 16, left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 2,
        }}>
          <CompanionPlaceholder state="idle_home" size={200} />
        </div>
      </div>

      {/* Story Prompt Card — glass-morphism */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
        style={{
          margin: '16px 16px 40px', // extra bottom margin for the mic button overlap
          height: 120, // fixed 120px height per spec
          background: 'rgba(45,53,97,0.8)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderRadius: 'var(--wt-radius-lg)',
          border: '1px solid rgba(255,248,240,0.08)',
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          position: 'relative',
          flexShrink: 0,
        }}
      >
        <p
          style={{
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 22, fontWeight: 600,
            color: 'var(--wt-text-primary)',
            textAlign: 'center',
            position: 'absolute', top: 24,
            animation: 'wt-breathe-opacity 4s ease-in-out infinite',
            padding: '0 24px',
          }}
        >
          What story shall we tell tonight? ✦
        </p>
        {/* Mic button — 80px circle overlapping bottom border */}
        <button
          onClick={handleMicTap}
          aria-label="Start story with voice"
          style={{
            position: 'absolute', bottom: -40,
            width: 80, height: 80, borderRadius: '50%',
            background: 'var(--wt-accent-gold)',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: 'var(--wt-glow-gold)',
            animation: 'wt-pulse-scale 2s ease-in-out infinite',
          }}
        >
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 14C13.6569 14 15 12.6569 15 11V5C15 3.34315 13.6569 2 12 2C10.3431 2 9 3.34315 9 5V11C9 12.6569 10.3431 14 12 14Z" fill="white"/>
            <path d="M19 10V11C19 14.866 15.866 18 12 18M12 18C8.13401 18 5 14.866 5 11V10M12 18V22M8 22H16" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </motion.div>

      {/* Recent Stories */}
      <div style={{ margin: '24px 0 0', flexShrink: 0 }}>
        <div style={{ padding: '0 24px 12px', fontFamily: 'var(--wt-font-primary)', fontSize: 16, fontWeight: 600, color: 'var(--wt-text-secondary)' }}>
          Recent Stories
        </div>
        <div style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '0 24px 8px', scrollbarWidth: 'none' }}>
          {recentStories.length === 0 ? (
            /* Empty state */
            <div style={{
              width: 160, height: 200, borderRadius: 'var(--wt-radius-md)',
              background: 'var(--wt-bg-secondary)',
              border: '1px solid rgba(255,248,240,0.08)',
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              flexShrink: 0, overflow: 'hidden',
            }}>
              <div style={{ height: 120, width: '100%', background: 'rgba(45,53,97,0.3)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 8 }}>
                 <span style={{ fontSize: 48, transform: 'translateY(12px)' }}>🦊</span>
                 <span style={{ fontSize: 32 }}>📚</span>
              </div>
              <div style={{ padding: '12px 10px', display: 'flex', flex: 1, alignItems: 'center' }}>
                <span style={{
                  fontFamily: 'var(--wt-font-primary)', fontSize: 13, fontWeight: 500,
                  color: 'var(--wt-text-muted)', textAlign: 'center', lineHeight: 1.4,
                }}>
                  Your stories will appear here
                </span>
              </div>
            </div>
          ) : (
            recentStories.map((story) => (
              <div
                key={story.id}
                style={{
                  width: 160, height: 200, borderRadius: 'var(--wt-radius-md)',
                  background: 'var(--wt-bg-secondary)',
                  border: '1px solid rgba(255,248,240,0.08)',
                  flexShrink: 0, cursor: 'pointer', overflow: 'hidden',
                }}
              >
                <div style={{
                  width: '100%', height: 120,
                  background: story.thumbnailBase64
                    ? `url(data:image/png;base64,${story.thumbnailBase64}) center/cover`
                    : 'var(--wt-bg-surface)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {!story.thumbnailBase64 && <span style={{ fontSize: 32 }}>✨</span>}
                </div>
                <div style={{ padding: '8px 10px' }}>
                  <div style={{
                    fontFamily: 'var(--wt-font-primary)', fontSize: 13,
                    color: 'var(--wt-text-primary)', fontWeight: 600,
                    overflow: 'hidden', display: '-webkit-box',
                    WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                  }}>
                    {story.title}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Quick Themes */}
      <div style={{ margin: '16px 0 0', flexShrink: 0 }}>
        <div style={{ padding: '0 24px 12px', fontFamily: 'var(--wt-font-primary)', fontSize: 16, fontWeight: 600, color: 'var(--wt-text-secondary)' }}>
          Try tonight:
        </div>
        <div style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '0 24px 8px', scrollbarWidth: 'none' }}>
          {QUICK_THEMES.map((theme) => (
            <button
              key={theme.topic}
              onClick={() => handleThemeTap(theme.topic)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '10px 16px',
                height: 48,
                borderRadius: 'var(--wt-radius-full)',
                background: 'var(--wt-bg-surface)',
                border: '1px solid rgba(255,248,240,0.1)',
                color: 'var(--wt-text-primary)',
                fontFamily: 'var(--wt-font-primary)',
                fontSize: 14, fontWeight: 500,
                cursor: 'pointer',
                flexShrink: 0, whiteSpace: 'nowrap',
              }}
            >
              <span style={{ fontSize: 18 }}>{theme.emoji}</span>
              {theme.label}
            </button>
          ))}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
