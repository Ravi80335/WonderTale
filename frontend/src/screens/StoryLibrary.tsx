import { useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import BottomNav from '../components/BottomNav';
import type { RecentStory } from '../types';
import AmbientParticles from '../components/AmbientParticles';

// Helper to assign a color based on some string hash (pseudo-random but stable)
function getStarColor(title: string) {
  const colors = [
    { name: 'ocean', hex: '#8B9FD4' },
    { name: 'nature', hex: '#7FB685' },
    { name: 'fantasy', hex: '#F0B775' },
    { name: 'adventure', hex: '#D4838F' },
    { name: 'space', hex: '#FFD166' },
  ];
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash += title.charCodeAt(i);
  return colors[hash % colors.length].hex;
}

export default function StoryLibrary() {
  const { recentStories, setScreen, setCurrentStoryTopic } = useApp();
  const [selectedStory, setSelectedStory] = useState<RecentStory | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Generate stable positions for stars
  const starsInfo = useMemo(() => {
    // Canvas size assumption for the layout (we allow panning if needed, though this fits within a mobile screen usually)
    const W = 390 * 1.5;
    const H = 844 * 1.2;
    const cx = W / 2;
    const cy = H * 0.4; // Center slightly above middle

    return recentStories.map((story, i) => {
      // Use a phyllotaxis spiral for a natural, network-like branching pattern
      const angle = i * 2.39996; // 137.5 degrees in radians
      const radius = 70 * Math.sqrt(i + 1); // scale factor pushing stars outward

      // Add a small stable jitter based on title to make it look organic
      const jitterX = (story.title.length * 7) % 40 - 20;
      const jitterY = (story.title.length * 11) % 40 - 20;

      const x = cx + Math.cos(angle) * radius + jitterX;
      const y = cy + Math.sin(angle) * radius + jitterY;

      const size = 12 + ((story.title.length % 3) * 4); // 12, 16, or 20px
      const color = getStarColor(story.title);

      return { story, x, y, size, color };
    });
  }, [recentStories]);

  const handleReplay = (story: RecentStory) => {
    setCurrentStoryTopic(story.title); // Simplification: we'd ideally load the actual saved state, but this works for the demo
    setScreen('LIVING_STORYBOOK');
  };

  return (
    <div
      style={{
        position: 'absolute', inset: 0,
        margin: '0 auto', maxWidth: 480,
        background: 'var(--wt-bg-story)', // deep indigo
        display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
        boxShadow: '0 0 40px rgba(0,0,0,0.5)',
      }}
    >
      {/* Header */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0,
        padding: 'calc(20px + env(safe-area-inset-top)) 24px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        zIndex: 10,
        pointerEvents: 'none',
        background: 'linear-gradient(180deg, rgba(13,13,26,0.8) 0%, transparent 100%)',
      }}>
        <h1 style={{
          fontFamily: 'var(--wt-font-display)',
          fontSize: 24, fontWeight: 700,
          color: 'var(--wt-text-primary)',
          pointerEvents: 'auto',
        }}>
          My Stories ✦
        </h1>
      </div>

      {/* Interactive Constellation Area */}
      <div style={{ flex: 1, position: 'relative', touchAction: 'none' }} ref={containerRef}>
        <motion.div
          drag
          dragConstraints={containerRef}
          // Slight spring to make the sky feel buoyant
          dragElastic={0.2}
          initial={{ x: -100, y: -50 }}
          style={{ width: 390 * 1.5, height: 844 * 1.2, position: 'absolute', cursor: 'grab' }}
          whileTap={{ cursor: 'grabbing' }}
        >
          {/* Faint background stars */}
          <AmbientParticles theme="night" count={40} />

          {/* SVG Constellation Lines */}
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
            {starsInfo.map((star, i) => {
              if (i === starsInfo.length - 1) return null;
              const next = starsInfo[i + 1];
              // Only connect if they are somewhat close to form "clusters"
              const dist = Math.hypot(star.x - next.x, star.y - next.y);
              if (dist > 250) return null;

              return (
                <motion.line
                  key={`line-${i}`}
                  x1={star.x} y1={star.y}
                  x2={next.x} y2={next.y}
                  stroke="rgba(255,248,240,0.15)"
                  strokeWidth="1"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.5, ease: "easeInOut", delay: i * 0.2 }}
                />
              );
            })}
          </svg>

          {/* Glowing Stars */}
          {starsInfo.map((star) => {
            const isSelected = selectedStory?.id === star.story.id;
            return (
              <motion.button
                key={star.story.id}
                onClick={() => setSelectedStory(star.story)}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.5 + Math.random() * 0.5, duration: 0.5 }}
                style={{
                  position: 'absolute',
                  left: star.x - star.size / 2,
                  top: star.y - star.size / 2,
                  width: star.size,
                  height: star.size,
                  borderRadius: '50%',
                  background: star.color,
                  border: 'none', cursor: 'pointer', padding: 0,
                  boxShadow: `0 0 ${star.size * 1.5}px ${star.color}80, 0 0 ${star.size * 3}px ${star.color}40`,
                  zIndex: isSelected ? 20 : 5,
                }}
                whileHover={{ scale: 1.2 }}
                whileTap={{ scale: 0.9 }}
              >
                {/* Twinkle effect */}
                <motion.div
                  animate={{ opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 2 + Math.random() * 2, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ width: '100%', height: '100%', borderRadius: '50%', background: '#fff' }}
                />
              </motion.button>
            );
          })}
        </motion.div>
      </div>

      {/* Detail Card Overlay */}
      <AnimatePresence>
        {selectedStory && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", bounce: 0.3, duration: 0.4 }}
            style={{
              position: 'absolute',
              bottom: 100, left: 24, right: 24,
              background: 'rgba(26,31,58,0.9)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              borderRadius: 'var(--wt-radius-lg)',
              border: '1px solid rgba(255,248,240,0.1)',
              padding: 16,
              zIndex: 30,
              boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
            }}
          >
            {/* Close button hitbox */}
            <button
              onClick={() => setSelectedStory(null)}
              style={{ position: 'absolute', top: -12, right: -12, width: 32, height: 32, borderRadius: '50%', background: 'var(--wt-bg-surface)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', zIndex: 10 }}
            >
              ✕
            </button>

            <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
              <div style={{
                width: 80, height: 80, borderRadius: 'var(--wt-radius-md)', flexShrink: 0,
                background: selectedStory.thumbnailBase64
                  ? `url(data:image/png;base64,${selectedStory.thumbnailBase64}) center/cover`
                  : 'var(--wt-bg-surface)',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                 {!selectedStory.thumbnailBase64 && <span style={{ fontSize: 32 }}>✨</span>}
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 18, fontWeight: 700, color: 'var(--wt-text-primary)', marginBottom: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {selectedStory.title}
                </h3>
                <p style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 13, color: 'var(--wt-accent-gold)', marginBottom: 2 }}>
                  {new Date(selectedStory.completedAt).toLocaleDateString()}
                </p>
                <p style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 12, color: 'var(--wt-text-muted)' }}>
                  12 mins • 3 facts
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button
                onClick={() => handleReplay(selectedStory)}
                style={{
                  flex: 1, height: 44, borderRadius: 'var(--wt-radius-md)',
                  background: 'var(--wt-accent-periwinkle)', color: 'var(--wt-text-primary)',
                  fontFamily: 'var(--wt-font-primary)', fontSize: 14, fontWeight: 600,
                  border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                }}
              >
                <span>▶</span> Replay
              </button>
              <button
                style={{
                  flex: 1, height: 44, borderRadius: 'var(--wt-radius-md)',
                  background: 'transparent', color: 'var(--wt-text-primary)',
                  fontFamily: 'var(--wt-font-primary)', fontSize: 14, fontWeight: 600,
                  border: '1px solid rgba(255,248,240,0.2)', cursor: 'pointer',
                }}
              >
                Share
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty State Overlay */}
      <AnimatePresence>
        {recentStories.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{
              position: 'absolute', inset: 0,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16,
              pointerEvents: 'none', zIndex: 1,
            }}
          >
            <span style={{ fontSize: 64 }}>🦊</span>
            <p style={{ fontFamily: 'var(--wt-font-primary)', fontSize: 18, color: 'var(--wt-text-muted)', textAlign: 'center', padding: '0 48px', fontStyle: 'italic' }}>
              Your first adventure awaits here...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <BottomNav />
    </div>
  );
}
