/**
 * AccessibleText — Phase 3
 *
 * Displays the story text with accessibility formatting applied based on the
 * child's learning profile.
 *
 * Accessibility modes:
 *  - dyslexia: OpenDyslexic font, increased line-height and letter-spacing
 *  - adhd: Shows one short segment at a time with animated progress dots
 *
 * In ADHD mode the child can tap "Next" to advance segments.
 * In non-ADHD mode all received segments are shown in sequence.
 */

import { useState, useEffect } from "react";

export interface StorySegment {
  text: string;
  segmentIndex: number;
  totalSegments: number;
}

interface AccessibilitySettings {
  dyslexia: boolean;
  adhd: boolean;
}

interface Props {
  segments: StorySegment[];
  accessibility: AccessibilitySettings;
}

export default function AccessibleText({ segments, accessibility }: Props) {
  const [visibleUpTo, setVisibleUpTo] = useState(0);

  // Auto-advance in non-ADHD mode; in ADHD mode stay at first unseen segment
  useEffect(() => {
    if (!accessibility.adhd) {
      setVisibleUpTo(segments.length);
    } else {
      // In ADHD mode: show first segment automatically, then wait for "Next"
      setVisibleUpTo((prev) => (prev === 0 && segments.length > 0 ? 1 : prev));
    }
  }, [segments, accessibility.adhd]);

  if (segments.length === 0) return null;

  const total = segments[segments.length - 1]?.totalSegments ?? segments.length;
  const displayedSegments = accessibility.adhd
    ? segments.slice(0, visibleUpTo)
    : segments;

  const currentIndex = displayedSegments.length - 1;
  const canAdvance =
    accessibility.adhd && visibleUpTo < segments.length;
  const progress = total > 0 ? (visibleUpTo / total) * 100 : 0;

  // CSS classes based on accessibility settings
  const textClass = [
    "leading-relaxed text-slate-100",
    accessibility.dyslexia
      ? "font-dyslexic text-lg leading-[1.9] tracking-wide"
      : "text-base leading-relaxed",
  ].join(" ");

  return (
    <div className="w-full bg-white/5 backdrop-blur-sm rounded-2xl border border-white/10 p-5">
      {/* Progress bar */}
      {total > 1 && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-slate-500 uppercase tracking-wider">Story Progress</span>
            <span className="text-xs text-slate-500">
              {Math.min(visibleUpTo, total)}/{total}
            </span>
          </div>
          <div className="h-1 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-purple-400 to-pink-400 rounded-full transition-all duration-700"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Story text */}
      <div className="space-y-4">
        {displayedSegments.map((seg, i) => (
          <p
            key={seg.segmentIndex}
            className={`${textClass} ${
              i === currentIndex ? "opacity-100" : "opacity-60"
            } transition-opacity duration-500`}
          >
            {seg.text}
          </p>
        ))}
      </div>

      {/* ADHD mode: "Next segment" button */}
      {accessibility.adhd && (
        <div className="mt-4 flex items-center justify-between">
          {/* Animated dots for attention */}
          {canAdvance && (
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce"
                  style={{ animationDelay: `${i * 0.15}s` }}
                />
              ))}
            </div>
          )}
          {canAdvance ? (
            <button
              onClick={() => setVisibleUpTo((p) => p + 1)}
              className="ml-auto px-4 py-1.5 text-sm bg-purple-500/20 border border-purple-400/50 rounded-full text-purple-300 hover:bg-purple-500/30 transition-all cursor-pointer"
            >
              Next ›
            </button>
          ) : (
            <span className="ml-auto text-xs text-slate-600 italic">
              {segments.length > 0 ? "Story continues..." : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
