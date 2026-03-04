// screens/home/StoryInputBar.tsx — pinned bottom input (text field + mic button)

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import StoryActionButton from "../../components/story/StoryActionButton";

interface StoryInputBarProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onMicTap: () => void;
  onLibraryPress: () => void;
}

export default function StoryInputBar({ value, onChange, onSubmit, onMicTap, onLibraryPress }: StoryInputBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [micInvitation, setMicInvitation] = useState(false);

  useEffect(() => {
    let burstTimer: ReturnType<typeof setTimeout>;
    let resetTimer: ReturnType<typeof setTimeout>;

    const t = setInterval(() => {
      setMicInvitation(true);
      setTimeout(() => setMicInvitation(false), 5000);
    }, 30000);
    return () => clearInterval(t);

    function scheduleNext() {
      const delay = 7000 + Math.random() * 9000; // 7–16 s between bursts
      burstTimer = setTimeout(() => {
        setMicInvitation(true);
        resetTimer = setTimeout(() => {
          setMicInvitation(false);
          scheduleNext();
        }, 2600); // burst lasts ~2 invitation cycles (1.2s × 2 + buffer)
      }, delay);
    }

    scheduleNext();
    return () => {
      clearTimeout(burstTimer);
      clearTimeout(resetTimer);
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35, duration: 0.4 }}
      style={{
        flexShrink: 0,
        padding: `10px 14px calc(10px + env(safe-area-inset-bottom))`,
        display: "flex",
        alignItems: "center",
        gap: 10,
      }}
    >
      {/* Library icon button — left of text pill */}
      <motion.button
        onClick={onLibraryPress}
        whileTap={{ scale: 0.83 }}
        whileHover={{ opacity: 0.75 }}
        aria-label="Story Library"
        style={{
          flexShrink: 0,
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
          <defs>
            {/* Spine gradient: bright highlight left → maroon → deep shadow right */}
            <linearGradient id="spineDepth" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(230,100,115,0.95)" />
              <stop offset="30%" stopColor="rgba(163,32,50,0.9)" />
              <stop offset="100%" stopColor="rgba(55,8,18,0.82)" />
            </linearGradient>
          </defs>
          {/* Book body — rich purple */}
          <path d="M6 2H19C19.55 2 20 2.45 20 3V21C20 21.55 19.55 22 19 22H6C4.9 22 4 21.1 4 20V4C4 2.9 4.9 2 6 2Z" fill="#7B28C8" />
          {/* Spine — maroon with 3-D depth gradient */}
          <path d="M6 2C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H8V2H6Z" fill="url(#spineDepth)" />
          {/* Specular highlight — thin bright sliver on the far-left edge */}
          <line x1="4.6" y1="3.5" x2="4.6" y2="20.5" stroke="rgba(255,200,205,0.45)" strokeWidth="0.55" strokeLinecap="round" />
          {/* Constellation dots — warm amber glow */}
          <circle cx="12" cy="9" r="1.2" fill="rgba(255,200,90,0.97)" />
          <circle cx="16" cy="8" r="0.9" fill="rgba(255,200,90,0.97)" />
          <circle cx="17" cy="13" r="1.1" fill="rgba(255,200,90,0.97)" />
          <circle cx="13" cy="15.5" r="0.85" fill="rgba(255,200,90,0.97)" />
          {/* Constellation lines — translucent amber */}
          <line x1="12" y1="9" x2="16" y2="8" stroke="rgba(255,185,60,0.52)" strokeWidth="0.7" />
          <line x1="16" y1="8" x2="17" y2="13" stroke="rgba(255,185,60,0.52)" strokeWidth="0.7" />
          <line x1="17" y1="13" x2="13" y2="15.5" stroke="rgba(255,185,60,0.52)" strokeWidth="0.7" />
          {/* Floating sparkle star — soft cyan */}
          <path d="M21 1L21.55 2.7L23 3L21.55 3.95L21 6L20.45 3.95L19 3L20.45 2.7Z" fill="#7FE8FF" />
        </svg>
      </motion.button>
      {/* Text field pill */}
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          background: "var(--wt-bg-secondary)",
          borderRadius: "var(--wt-radius-full)",
          border: "1px solid rgba(255,248,240,0.1)",
          padding: "0 14px",
          height: 50,
          boxShadow: "inset 0 1px 3px rgba(0,0,0,0.2)",
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onSubmit()}
          placeholder="Type a story idea…"
          className="wt-home-input"
          style={{
            flex: 1,
            background: "none",
            border: "none",
            outline: "none",
            fontFamily: "var(--wt-font-primary)",
            fontSize: 15,
            fontWeight: 500,
            color: "var(--wt-text-primary)",
            caretColor: "var(--wt-accent-gold)",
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
                width: 30,
                height: 30,
                borderRadius: "50%",
                background: "var(--wt-accent-gold)",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                marginLeft: 8,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M5 12h14M12 5l7 7-7 7" stroke="var(--wt-text-on-accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Mic button — StoryActionButton */}
      <StoryActionButton
        onClick={onMicTap}
        ariaLabel="Start story with voice"
        background="var(--wt-accent-gold)"
        glowRgb="255,209,102"
        sparkleColor="#FFD166"
        breathe={false}
        invitation={micInvitation}
        idleDuration={2.6}
        activeDuration={1.2}
        enterDelay={1.2}
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M12 14C13.6569 14 15 12.6569 15 11V5C15 3.34315 13.6569 2 12 2C10.3431 2 9 3.34315 9 5V11C9 12.6569 10.3431 14 12 14Z" fill="white" />
            <path
              d="M19 10V11C19 14.866 15.866 18 12 18M12 18C8.13401 18 5 14.866 5 11V10M12 18V22M8 22H16"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        }
      />
    </motion.div>
  );
}
