// screens/onboarding/AccessibilitySetup.tsx — Spec §4.3: Screen 1c (parent-facing)

import { useState } from 'react';
import { useAuth } from "../../context/AuthContext";
import type { AccessibilitySettings, ReadingLevel, SessionTimer } from "../../types";

interface AccessibilitySetupProps {
  onSave: () => void;
  onBack: () => void;
}

export default function AccessibilitySetup({ onSave, onBack }: AccessibilitySetupProps) {
  const { profile, updateProfile } = useAuth();
  const [settings, setSettings] = useState<AccessibilitySettings>({ ...profile.accessibility });

  const previewText = "The brave hero climbed the mountain...";
  const timerOptions: SessionTimer[] = [10, 15, 20, 30, null];

  const save = () => {
    updateProfile({ accessibility: settings }).catch(console.error);
    onSave();
  };

  const Toggle = ({ label, subtext, value, onChange }: { label: string; subtext?: string; value: boolean; onChange: (v: boolean) => void }) => (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        padding: "16px 0",
        borderBottom: "1px solid rgba(255,248,240,0.06)",
      }}
    >
      <div>
        <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 16, color: "var(--wt-text-primary)", fontWeight: 500 }}>{label}</div>
        {subtext && <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 13, color: "var(--wt-text-muted)", marginTop: 4 }}>{subtext}</div>}
      </div>
      <button
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        style={{
          flexShrink: 0,
          marginLeft: 16,
          width: 50,
          height: 28,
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
            top: 3,
            left: value ? 25 : 3,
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
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--wt-bg-secondary)",
        display: "flex",
        flexDirection: "column",
        overflowY: "auto",
      }}
    >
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
          onClick={onBack}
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
        <h1
          style={{
            fontFamily: "var(--wt-font-primary)",
            fontSize: 18,
            fontWeight: 700,
            color: "var(--wt-text-primary)",
          }}
        >
          Accessibility
        </h1>
        <div style={{ width: 44 }} />
      </div>

      <div style={{ padding: "16px 24px", flex: 1 }}>
        {/* Live preview */}
        <div
          style={{
            background: "var(--wt-bg-surface)",
            borderRadius: "var(--wt-radius-md)",
            padding: 16,
            marginBottom: 24,
          }}
        >
          <p
            style={{
              fontFamily: settings.dyslexiaMode ? "var(--wt-font-dyslexia)" : "var(--wt-font-primary)",
              fontSize: 16,
              lineHeight: settings.dyslexiaMode ? 2.0 : 1.65,
              letterSpacing: settings.dyslexiaMode ? "0.12em" : "0.01em",
              wordSpacing: settings.dyslexiaMode ? "0.45em" : "0.25em",
              color: "var(--wt-text-primary)",
            }}
          >
            Preview: "{previewText}"
          </p>
          {settings.adhdPacing && (
            <div
              style={{
                marginTop: 8,
                height: 6,
                width: "40%",
                background: "var(--wt-accent-gold)",
                borderRadius: "var(--wt-radius-full)",
              }}
            />
          )}
        </div>

        <Toggle
          label="Dyslexia-Friendly Text"
          subtext="OpenDyslexic font, wider spacing"
          value={settings.dyslexiaMode}
          onChange={(v) => setSettings((s) => ({ ...s, dyslexiaMode: v }))}
        />
        <Toggle
          label="Shorter Story Segments"
          subtext="Segments: 2-3 sentences (ADHD pacing)"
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

        {/* Reading Level slider */}
        <div style={{ padding: "16px 0", borderBottom: "1px solid rgba(255,248,240,0.06)" }}>
          <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 16, color: "var(--wt-text-primary)", fontWeight: 500, marginBottom: 12 }}>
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
              fontSize: 12,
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
        <div style={{ padding: "16px 0" }}>
          <div style={{ fontFamily: "var(--wt-font-primary)", fontSize: 16, color: "var(--wt-text-primary)", fontWeight: 500, marginBottom: 12 }}>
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
              padding: 12,
              background: "var(--wt-bg-surface)",
              color: "var(--wt-text-primary)",
              border: "1px solid rgba(255,248,240,0.1)",
              borderRadius: "var(--wt-radius-sm)",
              fontFamily: "var(--wt-font-primary)",
              fontSize: 15,
            }}
          >
            {timerOptions.map((t) => (
              <option key={t ?? "none"} value={t ?? ""}>
                {t ? `${t} minutes` : "No limit"}
              </option>
            ))}
          </select>
        </div>

        {/* Save */}
        <button
          onClick={save}
          style={{
            width: "100%",
            height: 56,
            background: "var(--wt-bg-surface)",
            color: "var(--wt-text-primary)",
            fontFamily: "var(--wt-font-primary)",
            fontSize: 16,
            fontWeight: 600,
            borderRadius: "var(--wt-radius-md)",
            border: "1px solid rgba(255,248,240,0.1)",
            cursor: "pointer",
            marginTop: 8,
            marginBottom: 32,
          }}
        >
          Save ✓
        </button>
      </div>
    </div>
  );
}
