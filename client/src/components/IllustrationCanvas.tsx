/**
 * IllustrationCanvas — Phase 3
 *
 * Displays the current story illustration with a smooth fade-in transition.
 * Shows a loading skeleton while the image is being generated, and a
 * decorative placeholder when no story has started yet.
 */

interface IllustrationData {
  data: string;   // base64-encoded image
  alt: string;
  segmentIndex: number;
  totalSegments: number;
}

interface Props {
  illustration: IllustrationData | null;
  isLoading: boolean;
}

export default function IllustrationCanvas({ illustration, isLoading }: Props) {
  return (
    <div className="w-full aspect-video rounded-2xl overflow-hidden border border-white/10 bg-slate-900/60 relative">
      {/* No content yet — decorative placeholder */}
      {!illustration && !isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <div className="text-5xl opacity-20 select-none">🎨</div>
          <p className="text-slate-600 text-xs tracking-wider uppercase">
            Illustrations appear here
          </p>
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading && !illustration && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="flex gap-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="w-2 h-2 rounded-full bg-purple-400 animate-bounce"
                  style={{ animationDelay: `${i * 0.2}s` }}
                />
              ))}
            </div>
            <p className="text-slate-500 text-xs">Painting your scene...</p>
          </div>
        </div>
      )}

      {/* Illustration image */}
      {illustration && (
        <>
          <img
            key={illustration.segmentIndex}
            src={`data:image/png;base64,${illustration.data}`}
            alt={illustration.alt}
            className="w-full h-full object-cover animate-fade-in"
            style={{ animation: "fadeIn 0.8s ease-in-out" }}
          />

          {/* Scene progress dots */}
          {illustration.totalSegments > 1 && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
              {Array.from({ length: illustration.totalSegments }, (_, i) => (
                <span
                  key={i}
                  className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                    i === illustration.segmentIndex
                      ? "bg-white scale-125"
                      : i < illustration.segmentIndex
                        ? "bg-white/50"
                        : "bg-white/20"
                  }`}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
