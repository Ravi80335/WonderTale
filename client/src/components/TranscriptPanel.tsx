import { useEffect, useRef } from "react";

interface Props {
  transcripts: string[];
  isConnected: boolean;
  profileName?: string;
}

export default function TranscriptPanel({ transcripts, isConnected, profileName }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);

  return (
    <div className="w-full bg-white/5 backdrop-blur-sm rounded-2xl border border-white/10 p-5 min-h-40 max-h-72 overflow-y-auto">
      {transcripts.length === 0 ? (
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
          <div ref={endRef} />
        </div>
      )}
    </div>
  );
}
