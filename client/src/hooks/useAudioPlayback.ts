/**
 * useAudioPlayback — Custom React hook for playing raw PCM audio from the server.
 *
 * Receives 24kHz 16-bit mono PCM chunks via the WebSocket
 * and queues them for seamless playback using the Web Audio API.
 */

import { useCallback, useRef, useState } from "react";

export function useAudioPlayback() {
  const [isPlaying, setIsPlaying] = useState(false);
  const contextRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef(0);

  /** Initialize AudioContext on first use (must be triggered by user gesture) */
  const initContext = useCallback(() => {
    if (!contextRef.current) {
      contextRef.current = new AudioContext({ sampleRate: 24000 });
      nextPlayTimeRef.current = 0;
    }
    // Resume if suspended (browser autoplay policy)
    if (contextRef.current.state === "suspended") {
      contextRef.current.resume();
    }
  }, []);

  /**
   * Queue a raw PCM audio chunk for playback.
   * Called by the WebSocket handler when binary data arrives.
   */
  const queueAudio = useCallback(
    (pcmData: ArrayBuffer) => {
      initContext();
      const ctx = contextRef.current;
      if (!ctx) return;

      // Convert Int16 PCM to Float32 for Web Audio API
      const int16 = new Int16Array(pcmData);
      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) {
        float32[i] = int16[i] / 0x8000;
      }

      // Create an AudioBuffer and fill it
      const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
      audioBuffer.getChannelData(0).set(float32);

      // Schedule playback at the next available time slot
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const now = ctx.currentTime;
      const startTime = Math.max(now, nextPlayTimeRef.current);
      source.start(startTime);

      // Track when this chunk will finish for seamless scheduling
      nextPlayTimeRef.current = startTime + audioBuffer.duration;

      if (!isPlaying) setIsPlaying(true);

      source.onended = () => {
        // Check if no more audio is queued
        if (ctx.currentTime >= nextPlayTimeRef.current) {
          setIsPlaying(false);
        }
      };
    },
    [initContext, isPlaying],
  );

  /** Stop all audio playback and reset */
  const stopPlayback = useCallback(() => {
    if (contextRef.current) {
      contextRef.current.close();
      contextRef.current = null;
    }
    nextPlayTimeRef.current = 0;
    setIsPlaying(false);
  }, []);

  /** Clear the schedule (for barge-in — stop future queued audio) */
  const clearQueue = useCallback(() => {
    if (contextRef.current) {
      // Close and recreate to dump all scheduled buffers
      const oldCtx = contextRef.current;
      contextRef.current = new AudioContext({ sampleRate: 24000 });
      nextPlayTimeRef.current = 0;
      oldCtx.close();
    }
    setIsPlaying(false);
  }, []);

  return { isPlaying, queueAudio, stopPlayback, clearQueue, initContext };
}
