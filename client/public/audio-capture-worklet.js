/**
 * PCM Capture AudioWorklet Processor
 *
 * Captures raw Float32 audio samples from the microphone
 * and forwards them in chunks to the main thread for
 * conversion to Int16 PCM and transmission via WebSocket.
 *
 * This file runs in the AudioWorklet thread, separate from the main thread.
 */

class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    // Target ~50ms chunks at 16kHz = 800 samples
    this._chunkSize = 800;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    // Mono channel
    const channelData = input[0];

    // Accumulate samples
    for (let i = 0; i < channelData.length; i++) {
      this._buffer.push(channelData[i]);
    }

    // When we have enough samples, send a chunk
    while (this._buffer.length >= this._chunkSize) {
      const chunk = new Float32Array(this._buffer.splice(0, this._chunkSize));
      this.port.postMessage({
        type: "audio-chunk",
        buffer: chunk,
      });
    }

    return true; // Keep processor alive
  }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
