// components/AudioWaveform.tsx — Spec §5.1: 15 amber bars responding to mic amplitude

interface AudioWaveformProps {
  /** Amplitude array, 15 values 0–1. If not provided, shows idle flat state. */
  amplitudes?: number[];
  active?: boolean;
}

export default function AudioWaveform({ amplitudes, active = false }: AudioWaveformProps) {
  const bars = amplitudes ?? Array.from({ length: 15 }, (_, i) => {
    // idle gentle wave pattern
    return 0.1 + 0.08 * Math.sin((i / 14) * Math.PI);
  });

  return (
    <div
      className="flex items-center justify-center gap-1"
      style={{ width: 200, height: 60 }}
      aria-label="Voice waveform"
    >
      {bars.map((amp, i) => (
        <div
          key={i}
          style={{
            width: 4,
            height: `${Math.max(4, amp * 52)}px`,
            backgroundColor: 'var(--wt-accent-amber)',
            opacity: active ? 0.8 : 0.35,
            borderRadius: 'var(--wt-radius-full)',
            transition: 'height 80ms ease-out',
            animation: active ? undefined : `wt-breathe-opacity 2s ${i * 0.1}s ease-in-out infinite`,
          }}
        />
      ))}
    </div>
  );
}
