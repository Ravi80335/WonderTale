// public/audio-capture-worklet.js
// 16kHz PCM capture AudioWorklet processor
// Registered as 'audio-capture-processor'

class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    this._CHUNK_SIZE = 1024; // ~64ms @ 16kHz
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0];
    for (let i = 0; i < channelData.length; i++) {
      this._buffer.push(channelData[i]);
    }

    while (this._buffer.length >= this._CHUNK_SIZE) {
      const chunk = this._buffer.splice(0, this._CHUNK_SIZE);
      // Convert Float32 to Int16 PCM
      const int16 = new Int16Array(chunk.length);
      let sum = 0;
      for (let i = 0; i < chunk.length; i++) {
        int16[i] = Math.max(-32768, Math.min(32767, Math.round(chunk[i] * 32767)));
        sum += Math.abs(chunk[i]);
      }
      const amplitude = sum / chunk.length;
      this.port.postMessage({ pcm: int16.buffer, amplitude }, [int16.buffer]);
    }

    return true;
  }
}

registerProcessor('audio-capture-processor', AudioCaptureProcessor);
