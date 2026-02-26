// screens/home/HomeHeader.tsx — greeting + top-right nav buttons

import { motion } from 'framer-motion';

interface HomeHeaderProps {
  greeting: { main: string; sub: string };
  onLibraryPress: () => void;
  onParentPress: () => void;
}

function NavBtn({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.83 }}
      aria-label={label}
      style={{
        width: 40, height: 40, borderRadius: '50%',
        background: 'rgba(45,53,97,0.65)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: '1px solid rgba(255,248,240,0.1)',
        cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
      }}
    >
      {children}
    </motion.button>
  );
}

export default function HomeHeader({ greeting, onLibraryPress, onParentPress }: HomeHeaderProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      style={{
        padding: 'calc(24px + env(safe-area-inset-top)) 20px 18px',
        display: 'flex', alignItems: 'flex-start', gap: 12,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <h1 style={{
          fontFamily: 'var(--wt-font-display)',
          fontSize: 24, fontWeight: 700,
          color: 'var(--wt-text-primary)', lineHeight: 1.2,
          animation: 'wt-breathe-opacity 5s ease-in-out infinite',
        }}>
          {greeting.main}
        </h1>
        <p style={{
          fontFamily: 'var(--wt-font-primary)',
          fontSize: 13, color: 'var(--wt-text-muted)',
          marginTop: 4, lineHeight: 1.4,
        }}>
          {greeting.sub}
        </p>
      </div>

      <div style={{ display: 'flex', gap: 8, paddingTop: 2, flexShrink: 0 }}>
        <NavBtn label="Story Library" onClick={onLibraryPress}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M4 19.5A2.5 2.5 0 016.5 17H20"
              stroke="var(--wt-accent-amber)" strokeWidth="2" strokeLinecap="round" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"
              stroke="var(--wt-accent-amber)" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </NavBtn>
        <NavBtn label="Parent Controls" onClick={onParentPress}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="11" width="18" height="11" rx="2"
              stroke="var(--wt-text-muted)" strokeWidth="2" />
            <path d="M7 11V7a5 5 0 0110 0v4"
              stroke="var(--wt-text-muted)" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </NavBtn>
      </div>
    </motion.div>
  );
}
