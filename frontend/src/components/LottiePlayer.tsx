// components/LottiePlayer.tsx — Thin wrapper around @lottiefiles/dotlottie-react
// Supports .lottie (DotLottie) format; imported via Vite ?url suffix.
//
// NOTE: DotLottieReact does NOT expose onComplete as a prop — it only extends
// ComponentProps<'canvas'> + Config. Events must be wired via dotLottieRefCallback.

import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import type { DotLottie } from '@lottiefiles/dotlottie-react';
import { useCallback, useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';

interface LottiePlayerProps {
  src: string;
  loop?: boolean;
  autoplay?: boolean;
  onComplete?: () => void;
  /** Fires when the animation starts playing (WASM ready + first frame rendered) */
  onReady?: () => void;
  /** Frame range [startFrame, endFrame] — clips playback to a sub-range */
  segment?: [number, number];
  style?: CSSProperties;
  className?: string;
}

export default function LottiePlayer({
  src,
  loop = true,
  autoplay = true,
  onComplete,
  onReady,
  segment,
  style,
  className,
}: LottiePlayerProps) {
  // Keep stable refs so event listeners always call the latest callbacks
  // even if the parent re-renders with new inline function references.
  const onCompleteRef = useRef(onComplete);
  const onReadyRef = useRef(onReady);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { onReadyRef.current = onReady; }, [onReady]);

  // dotLottieRefCallback is called once on mount with the DotLottie instance.
  // Register events there — this is the only supported API.
  const handleRef = useCallback((dotLottie: DotLottie | null) => {
    if (!dotLottie) return;
    dotLottie.addEventListener('complete', () => onCompleteRef.current?.());
    // 'play' fires when WASM is initialised and the first frame starts rendering
    dotLottie.addEventListener('play', () => onReadyRef.current?.());
  }, []);

  return (
    <DotLottieReact
      src={src}
      loop={loop}
      autoplay={autoplay}
      dotLottieRefCallback={handleRef}
      // autoResize keeps the canvas sharp when the CSS container size changes;
      // devicePixelRatio defaults to window.devicePixelRatio (handles Retina).
      renderConfig={{ autoResize: true }}
      segment={segment}
      style={style}
      className={className}
    />
  );
}
