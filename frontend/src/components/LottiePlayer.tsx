// components/LottiePlayer.tsx — Thin wrapper around @lottiefiles/dotlottie-react
// Supports .lottie (DotLottie) format; imported via Vite ?url suffix.
//
// NOTE: DotLottieReact does NOT expose onComplete as a prop — it only extends
// ComponentProps<'canvas'> + Config. Events must be wired via dotLottieRefCallback.

import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import type { DotLottie } from '@lottiefiles/dotlottie-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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

const DATA_CACHE = new Map<string, ArrayBuffer>();
const DATA_REQUESTS = new Map<string, Promise<ArrayBuffer>>();
const DEFAULT_RENDER_CONFIG = { autoResize: true } as const;

function loadLottieData(src: string): Promise<ArrayBuffer> {
  const cached = DATA_CACHE.get(src);
  if (cached) return Promise.resolve(cached);

  const inflight = DATA_REQUESTS.get(src);
  if (inflight) return inflight;

  const request = fetch(src)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Failed to load lottie: ${res.status}`);
      const buffer = await res.arrayBuffer();
      DATA_CACHE.set(src, buffer);
      DATA_REQUESTS.delete(src);
      return buffer;
    })
    .catch((err) => {
      DATA_REQUESTS.delete(src);
      throw err;
    });

  DATA_REQUESTS.set(src, request);
  return request;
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
  const [data, setData] = useState<ArrayBuffer | null>(() => DATA_CACHE.get(src) ?? null);
  const [loadFailed, setLoadFailed] = useState(false);

  // Keep stable refs so event listeners always call the latest callbacks
  // even if the parent re-renders with new inline function references.
  const onCompleteRef = useRef(onComplete);
  const onReadyRef = useRef(onReady);
  const dotLottieRef = useRef<DotLottie | null>(null);
  const listenersRef = useRef<{ complete: () => void; play: () => void } | null>(null);

  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { onReadyRef.current = onReady; }, [onReady]);

  useEffect(() => {
    const cached = DATA_CACHE.get(src);
    if (cached) {
      setData(cached);
      setLoadFailed(false);
      return;
    }

    let cancelled = false;
    setData(null);
    setLoadFailed(false);

    loadLottieData(src)
      .then((buffer) => {
        if (cancelled) return;
        setData(buffer);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [src]);

  // dotLottieRefCallback is called once on mount with the DotLottie instance.
  // Register events there — this is the only supported API.
  const handleRef = useCallback((dotLottie: DotLottie | null) => {
    const prev = dotLottieRef.current;
    const prevListeners = listenersRef.current;
    if (prev && prevListeners) {
      prev.removeEventListener('complete', prevListeners.complete);
      prev.removeEventListener('play', prevListeners.play);
    }

    dotLottieRef.current = dotLottie;
    listenersRef.current = null;
    if (!dotLottie) return;

    const complete = () => onCompleteRef.current?.();
    const play = () => onReadyRef.current?.();

    dotLottie.addEventListener('complete', complete);
    // 'play' fires when WASM is initialised and the first frame starts rendering
    dotLottie.addEventListener('play', play);
    listenersRef.current = { complete, play };
  }, []);

  return (
    <DotLottieReact
      src={loadFailed ? src : undefined}
      data={loadFailed ? undefined : (data ?? undefined)}
      loop={loop}
      autoplay={autoplay}
      dotLottieRefCallback={handleRef}
      // autoResize keeps the canvas sharp when the CSS container size changes;
      // devicePixelRatio defaults to window.devicePixelRatio (handles Retina).
      renderConfig={DEFAULT_RENDER_CONFIG}
      segment={segment}
      style={style}
      className={className}
    />
  );
}
