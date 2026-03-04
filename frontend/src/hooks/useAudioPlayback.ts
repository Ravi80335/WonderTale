// hooks/useAudioPlayback.ts — 24kHz PCM gapless playback from WebSocket
// TODO: ElevenLabs word-level timestamp sync for karaoke highlighting

import { useRef, useCallback } from 'react';

export interface AudioPlaybackHook {
  enqueueChunk: (pcm: ArrayBuffer) => void;
  stop: () => void;
}

export function useAudioPlayback(): AudioPlaybackHook {
  const ctxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  const getCtx = useCallback((): AudioContext => {
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      ctxRef.current = new AudioContext({ sampleRate: 24000 });
      nextStartTimeRef.current = 0;
    }
    return ctxRef.current;
  }, []);

  const enqueueChunk = useCallback((pcm: ArrayBuffer) => {
    const ctx = getCtx();
    // Convert raw 16-bit PCM to Float32
    const int16 = new Int16Array(pcm);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
  }, [getCtx]);

  const stop = useCallback(() => {
    ctxRef.current?.close();
    ctxRef.current = null;
    nextStartTimeRef.current = 0;
  }, []);

  return { enqueueChunk, stop };
}
