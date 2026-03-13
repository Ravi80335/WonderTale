// hooks/useAudioCapture.ts — 16kHz PCM mic via AudioWorklet
// TODO: ElevenLabs word-level timestamp sync

import { useRef, useState, useCallback } from 'react';

// ── VAD constants ─────────────────────────────────────────────────────────────
// amplitude is mean-absolute Float32 (0–1) from the worklet.
// Room noise is ~0.001–0.010; quiet speech starts around 0.015–0.025.
// Threshold raised to 0.02 to filter ambient noise (fan, HVAC, room tone)
// that would otherwise continuously saturate the upstream at ~30 KB/s.
const SILENCE_THRESHOLD = 0.02;
// How long to keep sending after speech drops below threshold (ms).
// Prevents clipping word endings and inter-word silences.
const SPEECH_HOLD_MS = 400;

export interface AudioCaptureHook {
  isCapturing: boolean;
  amplitude: number; // 0–1, for waveform visualisation
  startCapture: (onChunk: (chunk: ArrayBuffer) => void, opts?: { bypassVAD?: boolean }) => Promise<void>;
  stopCapture: () => void;
}

export function useAudioCapture(): AudioCaptureHook {
  const ctxRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastSpeechRef = useRef<number>(0); // timestamp of last above-threshold frame
  // Set to true by stopCapture so an in-flight async startCapture can abort
  // before it opens the MediaStream — prevents mic staying active after unmount.
  const cancelledRef = useRef(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [amplitude, setAmplitude] = useState(0);

  const startCapture = useCallback(async (onChunk: (chunk: ArrayBuffer) => void, opts?: { bypassVAD?: boolean }) => {
    if (isCapturing) return;
    cancelledRef.current = false;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: 16000,
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    // stopCapture() was called while getUserMedia was pending — release the
    // stream immediately and bail out so the mic indicator goes away.
    if (cancelledRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    streamRef.current = stream;

    const ctx = new AudioContext({ sampleRate: 16000 });
    ctxRef.current = ctx;

    // Load worklet (placed in /public/audio-capture-worklet.js)
    await ctx.audioWorklet.addModule('/audio-capture-worklet.js');

    const source = ctx.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(ctx, 'audio-capture-processor');
    workletNodeRef.current = workletNode;

    workletNode.port.onmessage = (e: MessageEvent) => {
      const { pcm, amplitude: amp } = e.data as { pcm: ArrayBuffer; amplitude: number };
      setAmplitude(amp);

      // bypassVAD: send every frame so the Gemini Live server stays alive and
      // its own server-side VAD can detect when the user starts speaking.
      // Use this in VoiceInputScreen where continuous audio is needed to keep
      // the BIDI session open; omit it in LivingStorybookScreen (barge-in only).
      if (opts?.bypassVAD) {
        onChunk(pcm);
        return;
      }

      const now = Date.now();
      if (amp >= SILENCE_THRESHOLD) {
        // Active speech — update hold timer and send
        lastSpeechRef.current = now;
        onChunk(pcm);
      } else if (now - lastSpeechRef.current < SPEECH_HOLD_MS) {
        // Just below threshold but within hold window — keep sending
        // so word endings and inter-word gaps aren't clipped
        onChunk(pcm);
      }
      // else: true silence — drop this frame
    };

    // Connect source → worklet only (NOT to destination — avoid mic echo)
    source.connect(workletNode);
    setIsCapturing(true);
  }, [isCapturing]);

  const stopCapture = useCallback(() => {
    cancelledRef.current = true; // abort any in-flight startCapture
    workletNodeRef.current?.disconnect();
    workletNodeRef.current = null;
    ctxRef.current?.close();
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsCapturing(false);
    setAmplitude(0);
  }, []);

  return { isCapturing, amplitude, startCapture, stopCapture };
}
