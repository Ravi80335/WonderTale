/**
 * SessionScreen — Active storytelling session view.
 *
 * Phase 3: Replaced illustration placeholder with IllustrationCanvas,
 * added AccessibleText display below the canvas, and wired new props.
 */

import type { ConnectionStatus } from "../hooks/useWebSocket";
import type { ChildProfile } from "./Onboarding";
import TranscriptPanel from "./TranscriptPanel";
import SessionControls from "./SessionControls";
import IllustrationCanvas from "./IllustrationCanvas";
import AccessibleText, { type StorySegment } from "./AccessibleText";

type AgentStatus = "idle" | "thinking" | "streaming" | "tool";

interface IllustrationData {
  data: string;
  alt: string;
  segmentIndex: number;
  totalSegments: number;
}

interface Props {
  profile: ChildProfile;
  status: ConnectionStatus;
  isCapturing: boolean;
  agentSpeaking: boolean;
  agentStatus: AgentStatus;
  streamingText: string;
  activeToolName: string | null;
  transcripts: string[];
  textInput: string;
  onTextInputChange: (value: string) => void;
  onSendText: () => void;
  onToggleMic: () => void;
  onEndSession: () => void;
  // Phase 3: multimodal props
  currentIllustration: IllustrationData | null;
  illustrationLoading: boolean;
  storySegments: StorySegment[];
}

export default function SessionScreen({
  profile,
  status,
  isCapturing,
  agentSpeaking,
  agentStatus,
  streamingText,
  activeToolName,
  transcripts,
  textInput,
  onTextInputChange,
  onSendText,
  onToggleMic,
  onEndSession,
  currentIllustration,
  illustrationLoading,
  storySegments,
}: Props) {
  const isConnected = status === "connected";

  const statusDot =
    status === "connected"
      ? "bg-emerald-400 shadow-lg shadow-emerald-400/50"
      : status === "connecting"
        ? "bg-amber-400 animate-pulse"
        : status === "error"
          ? "bg-red-400"
          : "bg-slate-600";

  const statusLabel =
    status === "connected"
      ? agentSpeaking
        ? "WonderTale is telling a story..."
        : isCapturing
          ? "Listening..."
          : "Connected"
      : status === "connecting"
        ? "Connecting to WonderTale..."
        : status === "error"
          ? "Connection lost — tap End then reconnect"
          : "Disconnected";

  const hasStory = storySegments.length > 0 || currentIllustration !== null;

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-950 via-indigo-950 to-purple-950 text-white flex flex-col items-center justify-between p-4 md:p-6">
      {/* Header */}
      <header className="text-center mt-4 w-full">
        <h1 className="text-4xl font-bold bg-linear-to-r from-amber-300 via-pink-400 to-purple-400 bg-clip-text text-transparent tracking-tight">
          ✨ WonderTale
        </h1>
        <p className="text-slate-400 mt-1 text-sm">{profile.name}'s Adventure</p>
      </header>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center w-full max-w-2xl my-4 gap-3">
        {/* Connection status */}
        <div className="flex items-center gap-2 text-sm">
          <span className={`w-2 h-2 rounded-full ${statusDot}`} />
          <span className="text-slate-400">{statusLabel}</span>
        </div>

        {/* Phase 3: Illustration canvas */}
        <IllustrationCanvas
          illustration={currentIllustration}
          isLoading={illustrationLoading}
        />

        {/* Phase 3: Accessible story text (shown only when story segments arrive) */}
        {hasStory && (
          <AccessibleText
            segments={storySegments}
            accessibility={profile.accessibility}
          />
        )}

        {/* Transcript panel — always visible for conversation history */}
        <TranscriptPanel
          transcripts={transcripts}
          streamingText={streamingText}
          isConnected={isConnected}
          profileName={profile.name}
        />

        {/* Agent activity indicators */}
        {agentStatus === "thinking" && (
          <div className="flex items-center gap-2 text-sm text-purple-300">
            <span className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce"
                  style={{ animationDelay: `${i * 0.15}s` }}
                />
              ))}
            </span>
            <span>WonderTale is thinking...</span>
          </div>
        )}

        {agentStatus === "tool" && (
          <div className="flex items-center gap-2 text-sm text-amber-300">
            <span className="animate-spin text-base">🔍</span>
            <span>
              {activeToolName
                ? `Looking up ${activeToolName.replace(/_/g, " ")}...`
                : "Searching..."}
            </span>
          </div>
        )}

        {/* Audio speaking waveform */}
        {agentSpeaking && agentStatus === "idle" && (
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

      <SessionControls
        status={status}
        isCapturing={isCapturing}
        textInput={textInput}
        onTextInputChange={onTextInputChange}
        onSendText={onSendText}
        onToggleMic={onToggleMic}
        onEndSession={onEndSession}
      />
    </div>
  );
}
