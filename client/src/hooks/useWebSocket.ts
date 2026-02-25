/**
 * useWebSocket — WebSocket communication with WonderTale server.
 *
 * Phase 1: Added session resumption token handling and profile sending.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { getUserId } from "../lib/auth";

export type ConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

export interface WsMessage {
  type:
    | "transcription"
    | "turn_complete"
    | "interrupted"
    | "session_resumption"
    | "thinking"
    | "tool_call"
    | "tool_result"
    | "error"
    // Phase 3: multimodal messages
    | "illustration"
    | "accessibility_text";
  /** Text content (transcription / accessibility_text) */
  text?: string;
  /** True when the text chunk is still streaming, false/absent when final */
  partial?: boolean;
  /** Tool name for tool_call / tool_result events */
  name?: string;
  /** Error description */
  message?: string;
  /** Session resumption token */
  token?: string;
  // ── Phase 3: Illustration fields ─────────────────────────────────────
  /** Base64-encoded image data */
  data?: string;
  /** Accessible alt text for the illustration */
  alt?: string;
  /** Which story segment this illustration / text belongs to (0-indexed) */
  segment_index?: number;
  /** Total number of story segments */
  total_segments?: number;
}

interface UseWebSocketOptions {
  onAudioData?: (data: ArrayBuffer) => void;
  onMessage?: (msg: WsMessage) => void;
  onStatusChange?: (status: ConnectionStatus) => void;
}

const WS_BASE = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws/session";

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const wsRef = useRef<WebSocket | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const updateStatus = useCallback((s: ConnectionStatus) => {
    setStatus(s);
    optionsRef.current.onStatusChange?.(s);
  }, []);

  /** Connect with optional session resumption token */
  const connect = useCallback((resumeToken?: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    updateStatus("connecting");

    // Build URL with user_id (always) and resume_token (optional)
    const params = new URLSearchParams({ user_id: getUserId() });
    if (resumeToken) params.set("resume_token", resumeToken);
    const url = `${WS_BASE}?${params.toString()}`;
    const ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      console.log("[WS] Connected");
      updateStatus("connected");
    };

    ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        optionsRef.current.onAudioData?.(event.data);
      } else {
        try {
          const msg: WsMessage = JSON.parse(event.data);
          optionsRef.current.onMessage?.(msg);
        } catch (e) {
          console.warn("[WS] Failed to parse message:", e);
        }
      }
    };

    ws.onclose = () => {
      console.log("[WS] Disconnected");
      updateStatus("disconnected");
      wsRef.current = null;
    };

    ws.onerror = (err) => {
      console.error("[WS] Error:", err);
      updateStatus("error");
    };

    wsRef.current = ws;
  }, [updateStatus]);

  const disconnect = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    updateStatus("disconnected");
  }, [updateStatus]);

  /** Send raw PCM audio bytes */
  const sendAudio = useCallback((data: ArrayBuffer) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(data);
    }
  }, []);

  /** Send a text message */
  const sendText = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "text", text }));
    }
  }, []);

  /** Send child profile to server */
  const sendProfile = useCallback((profile: { name: string; age: number; interests: string[] }) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "profile", profile }));
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  return { status, connect, disconnect, sendAudio, sendText, sendProfile };
}
