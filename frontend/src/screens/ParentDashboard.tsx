// screens/ParentDashboard.tsx — Parent settings screen

import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from "../context/AuthContext";
import type { AccessibilitySettings, ReadingLevel, SessionTimer } from "../types";

export default function ParentDashboard() {
  const { setScreen, recentStories } = useApp();
  const { profile, updateProfile } = useAuth();
  const [settings, setSettings] = useState<AccessibilitySettings>({ ...profile.accessibility });
  const [saved, setSaved] = useState(false);

  const save = () => {
    updateProfile({ accessibility: settings });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const Toggle = ({ label, subtext, value, onChange }: { label: string; subtext?: string; value: boolean; onChange: (v: boolean) => void }) => (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        padding: "14px 0",
        borderBottom: "1px solid rgba(255,248,240,0.06)",
      }}
    >
      <div>
        <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 15, color: "var(--wt-text-primary)", fontWeight: 500 }}>{label}</div>
        {subtext && <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 12, color: "var(--wt-text-muted)", marginTop: 2 }}>{subtext}</div>}
      </div>
      <button
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        style={{
          flexShrink: 0,
          marginLeft: 16,
          width: 48,
          height: 26,
          borderRadius: "var(--wt-radius-full)",
          background: value ? "var(--wt-accent-gold)" : "var(--wt-bg-surface)",
          border: "none",
          cursor: "pointer",
          position: "relative",
          transition: "background 200ms",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            left: value ? 24 : 2,
            width: 22,
            height: 22,
            borderRadius: "50%",
            background: "var(--wt-text-primary)",
            transition: "left 200ms var(--wt-ease-bounce)",
          }}
        />
      </button>
    </div>
  );

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--wt-bg-secondary)", display: "flex", flexDirection: "column", overflowY: "auto" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "calc(16px + env(safe-area-inset-top)) 24px 16px",
          borderBottom: "1px solid rgba(255,248,240,0.08)",
          position: "sticky",
          top: 0,
          background: "var(--wt-bg-secondary)",
          zIndex: 2,
        }}
      >
        <button
          onClick={() => setScreen("HOME")}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--wt-text-primary)",
            fontSize: 20,
            minWidth: 44,
            minHeight: 44,
            display: "flex",
            alignItems: "center",
          }}
        >
          ←
        </button>
        <h1 style={{ fontFamily: "var(--wt-font-primary)", fontSize: 18, fontWeight: 700, color: "var(--wt-text-primary)" }}>Parent Dashboard</h1>
        <div style={{ width: 44 }} />
      </div>

      <div style={{ padding: "16px 24px", flex: 1 }}>
        {/* Story Insights */}
        <div style={{ background: "var(--wt-bg-surface)", borderRadius: "var(--wt-radius-md)", padding: 16, marginBottom: 24 }}>
          <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 14, color: "var(--wt-text-muted)", marginBottom: 12, fontWeight: 600 }}>
            STORY INSIGHTS
          </div>
          <div style={{ display: "flex", gap: 24 }}>
            {[
              { label: "Stories", val: recentStories.length },
              { label: "Facts learned", val: recentStories.reduce((s, r) => s + r.factsCount, 0) },
            ].map((item) => (
              <div key={item.label} style={{ textAlign: "center" }}>
                <div style={{ fontFamily: "var(--wt-font-display)", fontSize: 32, fontWeight: 800, color: "var(--wt-accent-gold)" }}>{item.val}</div>
                <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 12, color: "var(--wt-text-muted)" }}>{item.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Accessibility */}
        <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 14, color: "var(--wt-text-muted)", marginBottom: 8, fontWeight: 600 }}>ACCESSIBILITY</div>
        <Toggle
          label="Dyslexia-Friendly Text"
          subtext="OpenDyslexic font, wider spacing"
          value={settings.dyslexiaMode}
          onChange={(v) => setSettings((s) => ({ ...s, dyslexiaMode: v }))}
        />
        <Toggle
          label="Shorter Story Segments"
          subtext="2-3 sentences per segment (ADHD pacing)"
          value={settings.adhdPacing}
          onChange={(v) => setSettings((s) => ({ ...s, adhdPacing: v }))}
        />
        <Toggle
          label="Predictable Structure"
          subtext="Always: Beginning → Middle → End"
          value={settings.autismStructure}
          onChange={(v) => setSettings((s) => ({ ...s, autismStructure: v }))}
        />
        <Toggle label="Always Read Aloud" value={settings.alwaysReadAloud} onChange={(v) => setSettings((s) => ({ ...s, alwaysReadAloud: v }))} />

        {/* Reading Level */}
        <div style={{ padding: "14px 0", borderBottom: "1px solid rgba(255,248,240,0.06)" }}>
          <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 15, color: "var(--wt-text-primary)", fontWeight: 500, marginBottom: 10 }}>
            Reading Level
          </div>
          <input
            type="range"
            min={1}
            max={5}
            value={settings.readingLevel}
            onChange={(e) => setSettings((s) => ({ ...s, readingLevel: Number(e.target.value) as ReadingLevel }))}
            style={{ width: "100%", accentColor: "var(--wt-accent-gold)" }}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontFamily: "var(--wt-font-primary)",
              fontSize: 11,
              color: "var(--wt-text-muted)",
              marginTop: 4,
            }}
          >
            <span>Emerging</span>
            <span>Developing</span>
            <span>Confident</span>
          </div>
        </div>

        {/* Session Timer */}
        <div style={{ padding: "14px 0", marginBottom: 24 }}>
          <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 15, color: "var(--wt-text-primary)", fontWeight: 500, marginBottom: 10 }}>
            Session Timer
          </div>
          <select
            value={settings.sessionTimerMinutes ?? ""}
            onChange={(e) => {
              const raw = e.target.value;
              setSettings((s) => ({ ...s, sessionTimerMinutes: raw === "" ? null : (Number(raw) as SessionTimer) }));
            }}
            style={{
              width: "100%",
              padding: 10,
              background: "var(--wt-bg-surface)",
              color: "var(--wt-text-primary)",
              border: "1px solid rgba(255,248,240,0.1)",
              borderRadius: "var(--wt-radius-sm)",
              fontFamily: "var(--wt-font-primary)",
              fontSize: 14,
            }}
          >
            {([10, 15, 20, 30, null] as SessionTimer[]).map((t) => (
              <option key={t ?? "none"} value={t ?? ""}>
                {t ? `${t} minutes` : "No limit"}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={save}
          style={{
            width: "100%",
            height: 52,
            background: saved ? "var(--wt-accent-sage)" : "var(--wt-bg-surface)",
            color: "var(--wt-text-primary)",
            fontFamily: "var(--wt-font-primary)",
            fontSize: 15,
            fontWeight: 600,
            borderRadius: "var(--wt-radius-md)",
            border: "1px solid rgba(255,248,240,0.12)",
            cursor: "pointer",
            marginBottom: 32,
            transition: "background 300ms",
          }}
        >
          {saved ? "Saved ✓" : "Save Settings"}
        </button>
      </div>
    </div>
  );
}
