/**
 * useAudioCapture — Custom React hook for capturing microphone audio as raw PCM.
 *
 * Uses AudioWorklet to capture 16kHz 16-bit mono PCM audio
 * suitable for the Gemini Live API input format.
 *
 * Flow: getUserMedia → AudioContext (16kHz) → AudioWorklet → PCM Int16 → callback
 */

import { useCallback, useRef, useState } from "react";

interface UseAudioCaptureOptions {
  /** Called with PCM audio chunks (Int16 ArrayBuffer) at ~50ms intervals */
  onAudioChunk?: (chunk: ArrayBuffer) => void;
}

export function useAudioCapture(options: UseAudioCaptureOptions = {}) {
  const [isCapturing, setIsCapturing] = useState(false);
  const contextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const startCapture = useCallback(async () => {
    if (isCapturing) return;

    try {
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Create AudioContext at 16kHz to match Live API input spec
      const audioContext = new AudioContext({ sampleRate: 16000 });
      contextRef.current = audioContext;

      // Register the PCM capture worklet
      await audioContext.audioWorklet.addModule("/audio-capture-worklet.js");

      // Create the worklet node
      const workletNode = new AudioWorkletNode(audioContext, "pcm-capture-processor");
      workletRef.current = workletNode;

      // Handle PCM data from the worklet
      workletNode.port.onmessage = (event) => {
        if (event.data.type === "audio-chunk") {
          // event.data.buffer is a Float32Array; convert to Int16
          const float32 = event.data.buffer as Float32Array;
          const int16 = float32ToInt16(float32);
          optionsRef.current.onAudioChunk?.(int16.buffer as ArrayBuffer);
        }
      };

      // Connect: microphone → worklet
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(workletNode);
      // Don't connect worklet to destination (we don't want echo)

      setIsCapturing(true);
      console.log("[Audio] Capture started (16kHz PCM)");
    } catch (err) {
      console.error("[Audio] Failed to start capture:", err);
      throw err;
    }
  }, [isCapturing]);

  const stopCapture = useCallback(() => {
    // Stop microphone stream
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    // Disconnect and close worklet
    workletRef.current?.disconnect();
    workletRef.current = null;

    // Close audio context
    contextRef.current?.close();
    contextRef.current = null;

    setIsCapturing(false);
    console.log("[Audio] Capture stopped");
  }, []);

  return { isCapturing, startCapture, stopCapture };
}

/**
 * Convert Float32 audio samples [-1.0, 1.0] to Int16 [-32768, 32767].
 * This is the PCM format expected by the Gemini Live API.
 */
function float32ToInt16(float32: Float32Array): Int16Array {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16;
}
