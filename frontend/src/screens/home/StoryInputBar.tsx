// screens/home/StoryInputBar.tsx — pinned bottom input (text field + mic button)

import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface StoryInputBarProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onMicTap: () => void;
}

export default function StoryInputBar({
  value,
  onChange,
  onSubmit,
  onMicTap,
}: StoryInputBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35, duration: 0.4 }}
      style={{
        flexShrink: 0,
        padding: `10px 14px calc(10px + env(safe-area-inset-bottom))`,
        // background: 'rgba(14,14,26,0)',
        // backdropFilter: 'blur(16px)',
        // WebkitBackdropFilter: 'blur(16px)',
        // borderTop: '1px solid rgba(255,248,240,0.06)',
        display: 'flex', alignItems: 'center', gap: 10,
      }}
    >
      {/* Text field pill */}
      <div style={{
        flex: 1,
        display: 'flex', alignItems: 'center',
        background: 'var(--wt-bg-secondary)',
        borderRadius: 'var(--wt-radius-full)',
        border: '1px solid rgba(255,248,240,0.1)',
        padding: '0 14px',
        height: 50,
        boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.2)',
      }}>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && onSubmit()}
          placeholder="Type a story idea…"
          className="wt-home-input"
          style={{
            flex: 1, background: 'none', border: 'none', outline: 'none',
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 15, fontWeight: 500,
            color: 'var(--wt-text-primary)',
            caretColor: 'var(--wt-accent-gold)',
          }}
        />

        {/* Send arrow — slides in when text exists */}
        <AnimatePresence>
          {value.trim() && (
            <motion.button
              onClick={onSubmit}
              initial={{ opacity: 0, scale: 0.65 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.65 }}
              transition={{ duration: 0.14 }}
              whileTap={{ scale: 0.84 }}
              aria-label="Submit story idea"
              style={{
                width: 30, height: 30, borderRadius: '50%',
                background: 'var(--wt-accent-gold)',
                border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, marginLeft: 8,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M5 12h14M12 5l7 7-7 7"
                  stroke="var(--wt-text-on-accent)" strokeWidth="2.5"
                  strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Mic button with glow ring */}
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <div style={{
          position: 'absolute', inset: -6, borderRadius: '50%',
          background: 'radial-gradient(circle,rgba(255,209,102,0.14) 0%,transparent 70%)',
          animation: 'wt-pulse-scale 2.5s ease-in-out infinite',
          pointerEvents: 'none',
        }} />
        <motion.button
          onClick={onMicTap}
          whileTap={{ scale: 0.86 }}
          aria-label="Start story with voice"
          style={{
            position: 'relative',
            width: 50, height: 50, borderRadius: '50%',
            background: 'var(--wt-accent-gold)',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            animation: 'wt-pulse-glow 2.5s ease-in-out infinite',
            boxShadow: 'var(--wt-glow-gold)',
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 14C13.6569 14 15 12.6569 15 11V5C15 3.34315 13.6569 2 12 2C10.3431 2 9 3.34315 9 5V11C9 12.6569 10.3431 14 12 14Z"
              fill="white"
            />
            <path
              d="M19 10V11C19 14.866 15.866 18 12 18M12 18C8.13401 18 5 14.866 5 11V10M12 18V22M8 22H16"
              stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            />
          </svg>
        </motion.button>
      </div>
    </motion.div>
  );
}
