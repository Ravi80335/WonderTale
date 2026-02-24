/**
 * WonderTale — Main App Component
 *
 * Phase 0: Voice-first interface with microphone capture,
 * WebSocket streaming to backend, and audio playback.
 */

import { useCallback, useRef, useState } from "react";
import { useWebSocket, type WsMessage } from "./hooks/useWebSocket";
import { useAudioCapture } from "./hooks/useAudioCapture";
import { useAudioPlayback } from "./hooks/useAudioPlayback";
import "./App.css";

function App() {
  const [transcripts, setTranscripts] = useState<string[]>([]);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [textInput, setTextInput] = useState("");
  const hasInitializedAudioRef = useRef(false);

  // Audio playback
  const { queueAudio, clearQueue, initContext } = useAudioPlayback();

  // WebSocket — receives audio from server and control messages
  const { status, connect, disconnect, sendAudio, sendText } = useWebSocket({
    onAudioData: (data) => {
      queueAudio(data);
      setAgentSpeaking(true);
    },
    onMessage: (msg: WsMessage) => {
      switch (msg.type) {
        case "transcription":
          if (msg.text) {
            setTranscripts((prev) => {
              const last = prev[prev.length - 1];
              // Append to last transcript if agent is still speaking
              if (last !== undefined && agentSpeaking) {
                return [...prev.slice(0, -1), last + " " + msg.text];
              }
              return [...prev, msg.text!];
            });
          }
          break;
        case "turn_complete":
          setAgentSpeaking(false);
          break;
        case "interrupted":
          clearQueue();
          setAgentSpeaking(false);
          break;
        case "error":
          console.error("[Agent Error]", msg.message);
          break;
      }
    },
  });

  // Audio capture — sends PCM chunks to server
  const { isCapturing, startCapture, stopCapture } = useAudioCapture({
    onAudioChunk: (chunk) => {
      sendAudio(chunk);
    },
  });

  // Toggle session (connect + start mic, or disconnect + stop mic)
  const toggleSession = useCallback(async () => {
    if (isSessionActive) {
      // Stop
      stopCapture();
      disconnect();
      setIsSessionActive(false);
      setAgentSpeaking(false);
    } else {
      // Start — need user gesture for AudioContext
      if (!hasInitializedAudioRef.current) {
        initContext();
        hasInitializedAudioRef.current = true;
      }
      connect();
      try {
        await startCapture();
        setIsSessionActive(true);
      } catch (err) {
        console.error("Failed to start:", err);
        disconnect();
      }
    }
  }, [isSessionActive, connect, disconnect, startCapture, stopCapture, initContext]);

  // Send text message (alternative to voice)
  const handleSendText = useCallback(() => {
    const text = textInput.trim();
    if (!text || !isSessionActive) return;
    sendText(text);
    setTranscripts((prev) => [...prev, `🧒 ${text}`]);
    setTextInput("");
  }, [textInput, isSessionActive, sendText]);

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-950 via-indigo-950 to-purple-950 text-white flex flex-col items-center justify-between p-6">
      {/* Header */}
      <header className="text-center mt-8">
        <h1 className="text-5xl font-bold bg-linear-to-r from-amber-300 via-pink-400 to-purple-400 bg-clip-text text-transparent tracking-tight">
          ✨ WonderTale
        </h1>
        <p className="text-slate-400 mt-2 text-sm tracking-wide">Your AI Storytelling Companion</p>
      </header>

      {/* Illustration area — placeholder for Phase 3 */}
      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-2xl my-8 gap-6">
        {/* Status indicator */}
        <div className="flex items-center gap-2 text-sm">
          <span
            className={`w-2 h-2 rounded-full ${
              status === "connected"
                ? "bg-emerald-400 shadow-lg shadow-emerald-400/50"
                : status === "connecting"
                  ? "bg-amber-400 animate-pulse"
                  : "bg-slate-600"
            }`}
          />
          <span className="text-slate-400">
            {status === "connected"
              ? agentSpeaking
                ? "WonderTale is speaking..."
                : isCapturing
                  ? "Listening..."
                  : "Connected"
              : status === "connecting"
                ? "Connecting..."
                : "Ready to start"}
          </span>
        </div>

        {/* Transcripts */}
        <div className="w-full bg-white/5 backdrop-blur-sm rounded-2xl border border-white/10 p-6 min-h-50 max-h-100 overflow-y-auto">
          {transcripts.length === 0 ? (
            <p className="text-slate-500 text-center italic">
              {isSessionActive ? 'Say something like "Tell me about the dinosaurs!"' : "Press the button below to start talking to WonderTale"}
            </p>
          ) : (
            <div className="space-y-3">
              {transcripts.map((text, i) => (
                <p key={i} className="text-slate-200 leading-relaxed text-lg">
                  {text}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Waveform / agent activity indicator */}
        {agentSpeaking && (
          <div className="flex items-center gap-1">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="w-1 bg-purple-400 rounded-full animate-pulse"
                style={{
                  height: `${12 + Math.random() * 20}px`,
                  animationDelay: `${i * 0.15}s`,
                  animationDuration: "0.6s",
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="w-full max-w-2xl mb-8 flex flex-col items-center gap-4">
        {/* Text input — alternative to voice */}
        {isSessionActive && (
          <div className="w-full flex gap-2">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendText()}
              placeholder='Type a message, e.g. "Tell me about dinosaurs!"'
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-400/50 focus:ring-1 focus:ring-purple-400/30 transition-all"
            />
            <button
              onClick={handleSendText}
              disabled={!textInput.trim()}
              className="px-4 py-3 bg-purple-500/20 border border-purple-400/50 rounded-xl text-purple-300 hover:bg-purple-500/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              Send
            </button>
          </div>
        )}

        {/* Microphone button */}
        <div>
          <button
            onClick={toggleSession}
            className={`relative w-20 h-20 rounded-full flex items-center justify-center text-3xl transition-all duration-300 cursor-pointer ${
              isSessionActive
                ? "bg-red-500/20 border-2 border-red-400 text-red-400 hover:bg-red-500/30 shadow-lg shadow-red-500/20"
                : "bg-purple-500/20 border-2 border-purple-400 text-purple-300 hover:bg-purple-500/30 shadow-lg shadow-purple-500/20"
            }`}
            title={isSessionActive ? "Stop session" : "Start session"}
          >
            {isSessionActive ? "⏹" : "🎤"}
            {isSessionActive && <span className="absolute inset-0 rounded-full border-2 border-red-400 animate-ping opacity-30" />}
          </button>
          <p className="text-center text-sm text-slate-500 mt-3">{isSessionActive ? "Tap to stop" : "Tap to start"}</p>
        </div>
      </div>
    </div>
  );
}

export default App;
