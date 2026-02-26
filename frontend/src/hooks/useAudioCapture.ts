// hooks/useAudioCapture.ts — 16kHz PCM mic via AudioWorklet
// TODO: ElevenLabs word-level timestamp sync

import { useRef, useState, useCallback } from 'react';

export interface AudioCaptureHook {
  isCapturing: boolean;
  amplitude: number; // 0–1, for waveform visualisation
  startCapture: (onChunk: (chunk: ArrayBuffer) => void) => Promise<void>;
  stopCapture: () => void;
}

export function useAudioCapture(): AudioCaptureHook {
  const ctxRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [amplitude, setAmplitude] = useState(0);

  const startCapture = useCallback(async (onChunk: (chunk: ArrayBuffer) => void) => {
    if (isCapturing) return;

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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
      onChunk(pcm);
    };

    source.connect(workletNode);
    workletNode.connect(ctx.destination);
    setIsCapturing(true);
  }, [isCapturing]);

  const stopCapture = useCallback(() => {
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
