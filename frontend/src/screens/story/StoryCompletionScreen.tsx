// screens/story/StoryCompletionScreen.tsx — Spec §7: Screen 7

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import StarField from '../../components/StarField';
import CompanionPlaceholder from '../../components/CompanionPlaceholder';
import { useApp } from '../../context/AppContext';
import type { RecentStory } from '../../types';

interface StoryCompletionScreenProps {
  topic: string;
  onAnotherStory: () => void;
  onSleep: () => void;
}

export default function StoryCompletionScreen({ topic, onAnotherStory, onSleep }: StoryCompletionScreenProps) {
  const { addStory, profile, currentIllustrationUrl } = useApp();
  const [starVisible, setStarVisible] = useState(false);
  const [transitionState, setTransitionState] = useState<'IDLE' | 'RESTARTING' | 'SLEEPING'>('IDLE');

  // Save story to library on mount
  useEffect(() => {
    const story: RecentStory = {
      id: crypto.randomUUID(),
      title: topic || 'A magical adventure',
      summary: `${profile.name} went on an adventure!`,
      themes: profile.interests.slice(0, 2),
      factsCount: 3,
      completedAt: new Date().toISOString(),
    };
    addStory(story);
    // Star formation after 1.5s
    const t = setTimeout(() => setStarVisible(true), 1500);
    return () => clearTimeout(t);
  }, []);// eslint-disable-line react-hooks/exhaustive-deps

  const handleAnotherStory = () => {
    if (transitionState !== 'IDLE') return;
    setTransitionState('RESTARTING');
    setTimeout(() => onAnotherStory(), 800); // 800ms ripple transition
  };

  const handleSleepMode = () => {
    if (transitionState !== 'IDLE') return;
    setTransitionState('SLEEPING');
    setTimeout(() => onSleep(), 5000); // 5s dim to black transition
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'var(--wt-bg-story)',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 'calc(64px + env(safe-area-inset-top))',
        paddingBottom: 'calc(40px + env(safe-area-inset-bottom))',
        paddingLeft: 24, paddingRight: 24,
        overflow: 'hidden',
      }}
    >
      <StarField count={60} />

      {/* Companion looking up at the sky */}
      <motion.div
        initial={{ y: 200, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 3.5, duration: 1.5, type: 'spring' }}
        style={{
          position: 'absolute', bottom: -50, zIndex: 5,
        }}
      >
        <CompanionPlaceholder state={transitionState === 'SLEEPING' ? "idle_home" : "excited"} size={240} />
      </motion.div>

      {/* Star formation animation */}
      <motion.div
        initial={{ scale: 0, opacity: 0, y: 50 }}
        animate={starVisible ? { scale: 1, opacity: 1, y: 0 } : {}}
        transition={{ duration: 1.5, ease: [0.25, 0.46, 0.45, 0.94] }}
        style={{ position: 'relative', zIndex: 10, textAlign: 'center', marginTop: 40 }}
      >
        {/* Glowing Star */}
        <motion.div
          animate={{ scale: [1, 1.2, 1], boxShadow: ['0 0 20px rgba(255,209,102,0.6)', '0 0 40px rgba(255,209,102,1)', '0 0 20px rgba(255,209,102,0.6)'] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            width: 32, height: 32,
            background: 'var(--wt-accent-amber)',
            borderRadius: '50%',
            margin: '0 auto',
            position: 'relative',
          }}
        >
          {/* Star Rays */}
          <div style={{ position: 'absolute', top: -16, bottom: -16, left: 14, right: 14, background: 'var(--wt-accent-amber)', borderRadius: 4, opacity: 0.6 }} />
          <div style={{ position: 'absolute', left: -16, right: -16, top: 14, bottom: 14, background: 'var(--wt-accent-amber)', borderRadius: 4, opacity: 0.6 }} />
          <div style={{ position: 'absolute', top: -8, bottom: -8, left: 14, right: 14, background: 'var(--wt-accent-amber)', borderRadius: 4, transform: 'rotate(45deg)', opacity: 0.4 }} />
          <div style={{ position: 'absolute', left: -8, right: -8, top: 14, bottom: 14, background: 'var(--wt-accent-amber)', borderRadius: 4, transform: 'rotate(45deg)', opacity: 0.4 }} />
        </motion.div>
        
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.0, duration: 0.6 }}
          style={{
            fontFamily: 'var(--wt-font-display)',
            fontSize: 28, fontWeight: 800,
            color: 'var(--wt-accent-gold)',
            marginTop: 40,
            textShadow: '0 0 20px rgba(255,209,102,0.5)',
          }}
        >
          Story Complete!
        </motion.div>
      </motion.div>

      {/* Story summary card */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.0, duration: 0.6, type: 'spring' }}
        style={{
          width: '100%',
          background: 'rgba(26,31,58,0.8)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderRadius: 'var(--wt-radius-lg)',
          border: '1px solid rgba(255,248,240,0.1)',
          padding: 16,
          zIndex: 10,
          display: 'flex', gap: 16, alignItems: 'center',
        }}
      >
        {/* Thumbnail */}
        <div style={{
          width: 80, height: 80, borderRadius: 'var(--wt-radius-md)', flexShrink: 0,
          background: currentIllustrationUrl ? `url(data:image/png;base64,${currentIllustrationUrl.replace(/^data:image\/\w+;base64,/, '')}) center/cover` : 'var(--wt-gradient-dusk)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
        }} />
        
        {/* Content */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
          <p style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 20, fontWeight: 700, color: 'var(--wt-text-primary)', margin: 0, lineHeight: 1.2 }}>
            {topic || 'A Magical Adventure'}
          </p>
          
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            {profile.interests.slice(0, 2).map((theme) => (
              <span key={theme} style={{
                padding: '2px 8px', borderRadius: 4, background: 'rgba(255,248,240,0.1)',
                fontFamily: 'var(--wt-font-primary)', fontSize: 11, color: 'var(--wt-text-secondary)',
                border: '1px solid rgba(255,248,240,0.05)'
              }}>
                {theme}
              </span>
            ))}
          </div>
          
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 2 }}>
             <span style={{ fontSize: 12, color: 'var(--wt-text-muted)', fontFamily: 'var(--wt-font-primary)' }}>
               📚 3 facts
             </span>
             <span style={{ fontSize: 12, color: 'var(--wt-text-muted)', fontFamily: 'var(--wt-font-primary)' }}>
               ⏱️ 12 min
             </span>
          </div>
        </div>
      </motion.div>

      {/* Completion actions */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.5, duration: 0.5 }}
        style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', zIndex: 10 }}
      >
        <button
          onClick={handleAnotherStory}
          style={{
            height: 75,
            background: 'var(--wt-accent-gold)',
            color: 'var(--wt-text-on-accent)',
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 20, fontWeight: 600,
            borderRadius: 'var(--wt-radius-lg)',
            border: 'none', cursor: 'pointer',
            boxShadow: '0 0 24px rgba(255,209,102,0.3)',
          }}
        >
          Tell Another Story ✦
        </button>
        <button
          onClick={handleSleepMode}
          style={{
            height: 64,
            background: 'rgba(26,31,58,0.8)',
            color: 'var(--wt-text-secondary)',
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 17, fontWeight: 500,
            borderRadius: 'var(--wt-radius-lg)',
            border: '1px solid rgba(255,248,240,0.1)',
            cursor: 'pointer',
          }}
        >
          Time to Sleep 🌙
        </button>
      </motion.div>

      {/* Sleep Transition Overlay */}
      <AnimatePresence>
        {transitionState === 'SLEEPING' && (
          <motion.div
            initial={{ backgroundColor: 'rgba(0,0,0,0)' }}
            animate={{ backgroundColor: 'rgba(0,0,0,1)' }}
            transition={{ duration: 5, ease: "easeInOut" }}
            style={{ position: 'absolute', inset: 0, zIndex: 100, pointerEvents: 'none' }}
          />
        )}
      </AnimatePresence>

      {/* Restart Transition Ripple */}
      <AnimatePresence>
        {transitionState === 'RESTARTING' && (
          <motion.div
            initial={{ scale: 0, opacity: 0.8 }}
            animate={{ scale: 20, opacity: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            style={{
              position: 'absolute', top: '75%', left: '50%', transform: 'translate(-50%, -50%)',
              width: 100, height: 100, borderRadius: '50%',
              background: 'radial-gradient(circle, var(--wt-accent-gold) 0%, rgba(255,209,102,0) 70%)',
              zIndex: 100, pointerEvents: 'none',
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
