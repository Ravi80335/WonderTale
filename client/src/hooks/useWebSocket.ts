/**
 * useWebSocket — Custom React hook for WebSocket communication with the WonderTale server.
 *
 * Handles:
 * - Connection lifecycle (connect, disconnect, auto-reconnect)
 * - Sending binary audio data (PCM frames) and JSON text messages
 * - Receiving binary audio data and JSON control messages
 * - Connection state tracking
 */

import { useCallback, useEffect, useRef, useState } from "react";

export type ConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

export interface WsMessage {
  type: "transcription" | "turn_complete" | "interrupted" | "error";
  text?: string;
  message?: string;
}

interface UseWebSocketOptions {
  /** Called when binary audio data is received from the server */
  onAudioData?: (data: ArrayBuffer) => void;
  /** Called when a JSON message is received from the server */
  onMessage?: (msg: WsMessage) => void;
  /** Called when connection status changes */
  onStatusChange?: (status: ConnectionStatus) => void;
}

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws/session";

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const wsRef = useRef<WebSocket | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const updateStatus = useCallback((s: ConnectionStatus) => {
    setStatus(s);
    optionsRef.current.onStatusChange?.(s);
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    updateStatus("connecting");
    const ws = new WebSocket(WS_URL);
    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      console.log("[WS] Connected");
      updateStatus("connected");
    };

    ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        // Binary audio data from server (24kHz PCM)
        optionsRef.current.onAudioData?.(event.data);
      } else {
        // JSON control message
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

  /** Send raw PCM audio bytes to the server */
  const sendAudio = useCallback((data: ArrayBuffer) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(data);
    }
  }, []);

  /** Send a text message to the server */
  const sendText = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "text", text }));
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  return { status, connect, disconnect, sendAudio, sendText };
}
