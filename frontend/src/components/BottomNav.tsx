// components/BottomNav.tsx — Spec §4.5: 3-icon bottom navigation
// Hidden during story session (handled by parent)

import { useApp } from '../context/AppContext';
import type { AppScreen } from '../types';

interface NavItem {
  label: string;
  icon: string;
  screen: AppScreen;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Home',    icon: '🏠', screen: 'HOME' },
  { label: 'Library', icon: '⭐', screen: 'LIBRARY' },
  { label: 'Parent',  icon: '🔒', screen: 'PARENT_GATE' },
];

export default function BottomNav() {
  const { screen, setScreen } = useApp();

  return (
    <nav
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: `calc(40px + env(safe-area-inset-bottom))`,
        paddingBottom: 'env(safe-area-inset-bottom)',
        background: 'rgba(18,18,18,0.95)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        zIndex: 'var(--wt-z-system)',
        borderTop: '1px solid rgba(255,248,240,0.05)',
      }}
      aria-label="Main navigation"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = screen === item.screen;
        return (
          <button
            key={item.screen}
            onClick={() => setScreen(item.screen)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '4px 16px',
              minWidth: 75,
              minHeight: 40,
            }}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
          >
            <span style={{ fontSize: 24 }}>{item.icon}</span>
            <span
              style={{
                fontSize: 10,
                fontFamily: 'var(--wt-font-primary)',
                color: isActive ? 'var(--wt-accent-gold)' : 'var(--wt-text-muted)',
                letterSpacing: '0.02em',
              }}
            >
              {item.label}
            </span>
            {isActive && (
              <div
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: '50%',
                  backgroundColor: 'var(--wt-accent-amber)',
                  marginTop: 1,
                }}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
