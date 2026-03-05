// hooks/useWebSocket.ts — WS connection to backend (Spec §README WebSocket Protocol)

import { useRef, useState, useCallback } from 'react';
import { useAuth } from "../context/AuthContext";
import type { WsServerMessage, WsClientMessage } from "../types";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws/session";

export interface UseWebSocketOptions {
  onAudioData?: (pcm: ArrayBuffer) => void;
  onMessage?: (msg: WsServerMessage) => void;
}

export interface WebSocketHook {
  isConnected: boolean;
  connect: (resumeToken?: string, mode?: "audio" | "text") => void;
  disconnect: () => void;
  sendText: (text: string) => void;
  sendRaw: (payload: Record<string, unknown>) => void;
  sendProfile: (profile: WsClientMessage & { type: "profile"; is_resume?: boolean }) => void;
  sendAudio: (pcmChunk: ArrayBuffer) => void;
  isThinking: boolean;
  isAgentSpeaking: boolean;
}

export function useWebSocket(options?: UseWebSocketOptions): WebSocketHook {
  const wsRef = useRef<WebSocket | null>(null);
  // Keep stable refs to callbacks so closure inside ws.onmessage never goes stale
  const onAudioDataRef = useRef(options?.onAudioData);
  const onMessageRef = useRef(options?.onMessage);
  onAudioDataRef.current = options?.onAudioData;
  onMessageRef.current = options?.onMessage;

  const { userId } = useAuth();

  const [isConnected, setIsConnected] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);

  const connect = useCallback(
    (resumeToken?: string, mode?: "audio" | "text") => {
      const state = wsRef.current?.readyState;
      if (state === WebSocket.OPEN || state === WebSocket.CONNECTING || !userId) return;

      let url = `${WS_URL}?user_id=${userId}`;
      if (resumeToken) url += `&resume_token=${encodeURIComponent(resumeToken)}`;
      if (mode) url += `&mode=${mode}`;

      const ws = new WebSocket(url);
      ws.binaryType = "arraybuffer";

      ws.onopen = () => {
        setIsConnected(true);
      };

      ws.onclose = () => {
        setIsConnected(false);
        setIsThinking(false);
        setIsAgentSpeaking(false);
        wsRef.current = null;
      };

      ws.onerror = () => {
        setIsConnected(false);
      };

      ws.onmessage = (event) => {
        if (event.data instanceof ArrayBuffer) {
          // Binary = PCM audio (24kHz, 16-bit, mono) — pipe to audio playback
          setIsAgentSpeaking(true);
          setIsThinking(false); // Agent started speaking — clear thinking indicator
          onAudioDataRef.current?.(event.data);
          return;
        }
        try {
          const msg = JSON.parse(event.data as string) as WsServerMessage;

          // Update derived state
          switch (msg.type) {
            case "user_transcription":
              // User just spoke in audio mode — agent is now processing their input.
              // Show thinking indicator until agent starts generating audio (binary
              // frame above clears isThinking) or transcription arrives.
              setIsThinking(true);
              break;
            case "thinking":
            case "tool_call":
              setIsThinking(true);
              break;
            case "tool_result":
              setIsThinking(false);
              break;
            case "transcription":
              // Agent finished an utterance — no longer in a thinking state
              setIsThinking(false);
              break;
            case "turn_complete":
              setIsThinking(false);
              setIsAgentSpeaking(false);
              break;
            case "interrupted":
              setIsThinking(false);
              setIsAgentSpeaking(false);
              break;
          }

          onMessageRef.current?.(msg);
        } catch {
          // ignore non-JSON messages
        }
      };

      wsRef.current = ws;
    },
    [userId],
  );

  const disconnect = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    setIsConnected(false);
    setIsThinking(false);
    setIsAgentSpeaking(false);
  }, []);

  const sendText = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const msg: WsClientMessage = { type: "text", text };
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const sendProfile = useCallback((profile: WsClientMessage & { type: "profile"; is_resume?: boolean }) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(profile));
    }
  }, []);

  /** Send any raw JSON payload directly (no {type:'text'} wrapping). */
  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const sendAudio = useCallback((pcmChunk: ArrayBuffer) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(pcmChunk);
    }
  }, []);

  return {
    isConnected,
    connect,
    disconnect,
    sendText,
    sendRaw,
    sendProfile,
    sendAudio,
    isThinking,
    isAgentSpeaking,
  };
}
