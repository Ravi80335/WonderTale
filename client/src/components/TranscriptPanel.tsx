import { useEffect, useRef } from "react";

interface Props {
  transcripts: string[];
  /** In-flight streaming text (partial chunks, not yet committed to transcripts) */
  streamingText: string;
  isConnected: boolean;
  profileName?: string;
}

export default function TranscriptPanel({ transcripts, streamingText, isConnected, profileName }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new completed entries or streaming updates
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts, streamingText]);

  const isEmpty = transcripts.length === 0 && !streamingText;

  return (
    <div className="w-full bg-white/5 backdrop-blur-sm rounded-2xl border border-white/10 p-5 min-h-40 max-h-72 overflow-y-auto">
      {isEmpty ? (
        <p className="text-slate-500 text-center italic text-sm">
          {isConnected
            ? `Go ahead, ${profileName ?? "friend"} — ask about anything!`
            : "Connecting to WonderTale..."}
        </p>
      ) : (
        <div className="space-y-2.5">
          {transcripts.map((text, i) => (
            <p
              key={i}
              className={`leading-relaxed ${
                text.startsWith("🧒")
                  ? "text-purple-300 text-sm"
                  : text.startsWith("⚠️")
                    ? "text-amber-400 text-sm"
                    : "text-slate-200 text-base"
              }`}
            >
              {text}
            </p>
          ))}

          {/* Live streaming entry — shows while agent is mid-response */}
          {streamingText && (
            <p className="leading-relaxed text-slate-200 text-base">
              {streamingText}
              <span className="inline-block w-0.5 h-4 bg-purple-400 ml-0.5 align-middle animate-pulse" />
            </p>
          )}

          <div ref={endRef} />
        </div>
      )}
    </div>
  );
}
