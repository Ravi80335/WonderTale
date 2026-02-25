import type { ConnectionStatus } from "../hooks/useWebSocket";

interface Props {
  status: ConnectionStatus;
  isCapturing: boolean;
  textInput: string;
  onTextInputChange: (value: string) => void;
  onSendText: () => void;
  onToggleMic: () => void;
  onEndSession: () => void;
}

export default function SessionControls({
  status,
  isCapturing,
  textInput,
  onTextInputChange,
  onSendText,
  onToggleMic,
  onEndSession,
}: Props) {
  const isConnected = status === "connected";

  return (
    <div className="w-full max-w-2xl mb-6 flex flex-col items-center gap-3">
      {/* Text input — always visible once connected */}
      {isConnected && (
        <div className="w-full flex gap-2">
          <input
            type="text"
            value={textInput}
            onChange={(e) => onTextInputChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSendText()}
            placeholder="Type your question here..."
            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-400/50 focus:ring-1 focus:ring-purple-400/30 transition-all"
          />
          <button
            onClick={onSendText}
            disabled={!textInput.trim()}
            className="px-4 py-2.5 bg-purple-500/20 border border-purple-400/50 rounded-xl text-sm text-purple-300 hover:bg-purple-500/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            Send
          </button>
        </div>
      )}

      {/* Mic + End session row */}
      <div className="flex items-center gap-6">
        {/* Mic button — audio capture only */}
        <div className="flex flex-col items-center">
          <button
            onClick={onToggleMic}
            disabled={!isConnected}
            className={`relative w-14 h-14 rounded-full flex items-center justify-center text-xl transition-all duration-300 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
              isCapturing
                ? "bg-red-500/20 border-2 border-red-400 text-red-400 hover:bg-red-500/30 shadow-lg shadow-red-500/20"
                : "bg-purple-500/20 border-2 border-purple-400 text-purple-300 hover:bg-purple-500/30 shadow-lg shadow-purple-500/20"
            }`}
            title={isCapturing ? "Stop microphone" : "Start microphone"}
          >
            {isCapturing ? "🔴" : "🎤"}
            {isCapturing && (
              <span className="absolute inset-0 rounded-full border-2 border-red-400 animate-ping opacity-30" />
            )}
          </button>
          <p className="text-xs text-slate-500 mt-1.5">
            {isCapturing ? "Tap to mute" : "Tap to talk"}
          </p>
        </div>

        {/* End session button */}
        {isConnected && (
          <div className="flex flex-col items-center">
            <button
              onClick={onEndSession}
              className="w-14 h-14 rounded-full flex items-center justify-center text-xl bg-slate-700/40 border-2 border-slate-500/60 text-slate-400 hover:bg-slate-600/50 hover:border-slate-400 transition-all duration-300 cursor-pointer"
              title="End session"
            >
              ⏹
            </button>
            <p className="text-xs text-slate-500 mt-1.5">End</p>
          </div>
        )}
      </div>
    </div>
  );
}
