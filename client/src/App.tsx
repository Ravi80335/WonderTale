/**
 * WonderTale — App root
 *
 * Manages application state and coordinates hooks.
 * Renders <Onboarding> or <SessionScreen> based on current screen.
 *
 * Session lifecycle:
 *  - WebSocket auto-connects when entering the session screen.
 *  - Mic button is a separate control for audio capture only.
 *
 * Phase 3: Added illustration and accessible text state management.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useWebSocket, type WsMessage } from "./hooks/useWebSocket";
import { useAudioCapture } from "./hooks/useAudioCapture";
import { useAudioPlayback } from "./hooks/useAudioPlayback";
import Onboarding, { type ChildProfile } from "./components/Onboarding";
import SessionScreen from "./components/SessionScreen";
import type { StorySegment } from "./components/AccessibleText";
import "./App.css";

type AppScreen = "onboarding" | "session";
type AgentStatus = "idle" | "thinking" | "streaming" | "tool";

// Phase 3: illustration data shape
interface IllustrationData {
  data: string;
  alt: string;
  segmentIndex: number;
  totalSegments: number;
}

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

  // Phase 3: multimodal state
  const [currentIllustration, setCurrentIllustration] = useState<IllustrationData | null>(null);
  const [illustrationLoading, setIllustrationLoading] = useState(false);
  const [storySegments, setStorySegments] = useState<StorySegment[]>([]);

  const audioInitRef = useRef(false);
  const sessionStartedRef = useRef(false);
  // Stable ref for agentSpeaking so message handler closure doesn't go stale
  const agentSpeakingRef = useRef(false);
  agentSpeakingRef.current = agentSpeaking;
  // Stable ref for streamingText for turn_complete flush
  const streamingTextRef = useRef("");
  streamingTextRef.current = streamingText;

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
          setIllustrationLoading(true);
          break;

        case "tool_call":
          setAgentStatus("tool");
          setActiveToolName(msg.name ?? null);
          break;

        case "tool_result":
          setAgentStatus("thinking");
          setActiveToolName(null);
          break;

        // ── Transcription (audio mode chunks OR text-mode streaming) ─
        case "transcription":
          if (msg.partial === true) {
            setAgentStatus("streaming");
            setStreamingText((prev) => prev + (msg.text ?? ""));
          } else {
            const incoming = msg.text ?? "";
            if (incoming) {
              setTranscripts((prev) => {
                const last = prev[prev.length - 1];
                if (last !== undefined && agentSpeakingRef.current && !last.startsWith("🧒")) {
                  return [...prev.slice(0, -1), last + " " + incoming];
                }
                return [...prev, incoming];
              });
            }
          }
          break;

        case "turn_complete":
          if (streamingTextRef.current) {
            setTranscripts((prev) => [...prev, streamingTextRef.current]);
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

        // ── Phase 3: Illustration ────────────────────────────────────
        case "illustration":
          if (msg.data) {
            setCurrentIllustration({
              data: msg.data,
              alt: msg.alt ?? "Story illustration",
              segmentIndex: msg.segment_index ?? 0,
              totalSegments: msg.total_segments ?? 1,
            });
            setIllustrationLoading(false);
          }
          break;

        // ── Phase 3: Accessible story text ───────────────────────────
        case "accessibility_text":
          if (msg.text) {
            setStorySegments((prev) => {
              const idx = msg.segment_index ?? prev.length;
              const exists = prev.some((s) => s.segmentIndex === idx);
              if (exists) return prev;
              return [
                ...prev,
                {
                  text: msg.text!,
                  segmentIndex: idx,
                  totalSegments: msg.total_segments ?? prev.length + 1,
                },
              ];
            });
          }
          break;

        case "error":
          console.error("[Agent Error]", msg.message);
          setStreamingText("");
          setAgentStatus("idle");
          setIllustrationLoading(false);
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

  const handleEndSession = useCallback(() => {
    stopCapture();
    disconnect();
    setAgentSpeaking(false);
    sessionStartedRef.current = false;
    setCurrentIllustration(null);
    setIllustrationLoading(false);
    setStorySegments([]);
  }, [stopCapture, disconnect]);

  const handleSendText = useCallback(() => {
    const text = textInput.trim();
    if (!text || status !== "connected") return;
    sendText(text);
    setTranscripts((prev) => [...prev, `🧒 ${text}`]);
    setTextInput("");
    // Reset visual state for new story topic
    setStorySegments([]);
    setCurrentIllustration(null);
    setIllustrationLoading(true);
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
      currentIllustration={currentIllustration}
      illustrationLoading={illustrationLoading}
      storySegments={storySegments}
    />
  );
}

export default App;
