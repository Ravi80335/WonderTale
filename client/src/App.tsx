/**
 * WonderTale — App root
 *
 * Manages application state and coordinates hooks.
 * Renders <Onboarding> or <SessionScreen> based on current screen.
 *
 * Session lifecycle:
 *  - WebSocket auto-connects when entering the session screen.
 *  - Mic button is a separate control for audio capture only.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useWebSocket, type WsMessage } from "./hooks/useWebSocket";
import { useAudioCapture } from "./hooks/useAudioCapture";
import { useAudioPlayback } from "./hooks/useAudioPlayback";
import Onboarding, { type ChildProfile } from "./components/Onboarding";
import SessionScreen from "./components/SessionScreen";
import "./App.css";

type AppScreen = "onboarding" | "session";
type AgentStatus = "idle" | "thinking" | "streaming" | "tool";

function App() {
  const [screen, setScreen] = useState<AppScreen>("onboarding");
  const [profile, setProfile] = useState<ChildProfile | null>(null);
  const [transcripts, setTranscripts] = useState<string[]>([]);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [agentStatus, setAgentStatus] = useState<AgentStatus>("idle");
  const [streamingText, setStreamingText] = useState("");
  const [activeToolName, setActiveToolName] = useState<string | null>(null);
  const [textInput, setTextInput] = useState("");
  const [resumeToken, setResumeToken] = useState<string | null>(null);
  const audioInitRef = useRef(false);
  const sessionStartedRef = useRef(false);

  const { queueAudio, clearQueue, initContext } = useAudioPlayback();

  const { status, connect, disconnect, sendAudio, sendText, sendProfile } = useWebSocket({
    onAudioData: (data) => {
      queueAudio(data);
      setAgentSpeaking(true);
    },
    onMessage: (msg: WsMessage) => {
      switch (msg.type) {
        // ── Text-mode status events ──────────────────────────────────
        case "thinking":
          setAgentStatus("thinking");
          break;

        case "tool_call":
          setAgentStatus("tool");
          setActiveToolName(msg.name ?? null);
          break;

        case "tool_result":
          // Tool returned — agent is now synthesizing the answer
          setAgentStatus("thinking");
          setActiveToolName(null);
          break;

        // ── Transcription (audio mode chunks OR text-mode streaming) ─
        case "transcription":
          if (msg.partial === true) {
            // Streaming chunk — accumulate in streamingText
            setAgentStatus("streaming");
            setStreamingText((prev) => prev + (msg.text ?? ""));
          } else {
            // Complete segment — audio mode merge logic
            const incoming = msg.text ?? "";
            if (incoming) {
              setTranscripts((prev) => {
                const last = prev[prev.length - 1];
                if (last !== undefined && agentSpeaking && !last.startsWith("🧒")) {
                  return [...prev.slice(0, -1), last + " " + incoming];
                }
                return [...prev, incoming];
              });
            }
          }
          break;

        case "turn_complete":
          // Flush any accumulated streaming text to the transcript log
          if (streamingText) {
            setTranscripts((prev) => [...prev, streamingText]);
            setStreamingText("");
          }
          setAgentSpeaking(false);
          setAgentStatus("idle");
          setActiveToolName(null);
          break;

        case "interrupted":
          clearQueue();
          setStreamingText("");
          setAgentSpeaking(false);
          setAgentStatus("idle");
          break;

        case "session_resumption":
          if (msg.token) {
            setResumeToken(msg.token);
            sessionStorage.setItem("wondertale_resume_token", msg.token);
          }
          break;

        case "error":
          console.error("[Agent Error]", msg.message);
          setStreamingText("");
          setAgentStatus("idle");
          setTranscripts((prev) => [...prev, `⚠️ Something went wrong. Try again!`]);
          break;
      }
    },
  });

  const { isCapturing, startCapture, stopCapture } = useAudioCapture({
    onAudioChunk: (chunk) => sendAudio(chunk),
  });

  // Auto-connect WebSocket when entering the session screen
  useEffect(() => {
    if (screen !== "session" || !profile || sessionStartedRef.current) return;
    sessionStartedRef.current = true;

    if (!audioInitRef.current) {
      initContext();
      audioInitRef.current = true;
    }

    const storedToken =
      resumeToken || sessionStorage.getItem("wondertale_resume_token") || undefined;
    connect(storedToken);

    // Send profile after WebSocket handshake completes
    const timer = setTimeout(() => sendProfile(profile), 500);
    return () => clearTimeout(timer);
  }, [screen, profile, connect, sendProfile, initContext, resumeToken]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCapture();
      disconnect();
    };
  }, [stopCapture, disconnect]);

  const handleOnboardingComplete = useCallback((p: ChildProfile) => {
    setProfile(p);
    setScreen("session");
  }, []);

  // Mic button — audio capture only
  const toggleMic = useCallback(async () => {
    if (isCapturing) {
      stopCapture();
    } else {
      try {
        await startCapture();
      } catch (err) {
        console.warn("[Audio] Microphone unavailable:", err);
        setTranscripts((prev) => [...prev, "⚠️ Microphone access denied. Use text input instead."]);
      }
    }
  }, [isCapturing, startCapture, stopCapture]);

  // End session — disconnect WebSocket and stop mic
  const handleEndSession = useCallback(() => {
    stopCapture();
    disconnect();
    setAgentSpeaking(false);
    sessionStartedRef.current = false;
  }, [stopCapture, disconnect]);

  const handleSendText = useCallback(() => {
    const text = textInput.trim();
    if (!text || status !== "connected") return;
    sendText(text);
    setTranscripts((prev) => [...prev, `🧒 ${text}`]);
    setTextInput("");
  }, [textInput, status, sendText]);

  if (screen === "onboarding" || !profile) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  return (
    <SessionScreen
      profile={profile}
      status={status}
      isCapturing={isCapturing}
      agentSpeaking={agentSpeaking}
      agentStatus={agentStatus}
      streamingText={streamingText}
      activeToolName={activeToolName}
      transcripts={transcripts}
      textInput={textInput}
      onTextInputChange={setTextInput}
      onSendText={handleSendText}
      onToggleMic={toggleMic}
      onEndSession={handleEndSession}
    />
  );
}

export default App;
