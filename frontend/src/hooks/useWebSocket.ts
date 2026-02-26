// hooks/useWebSocket.ts — WS connection to backend (Spec §README WebSocket Protocol)
// TODO: ElevenLabs integration for audio streaming handled separately

import { useRef, useState, useCallback } from 'react';
import { getUserId } from '../lib/auth';
import type { WsServerMessage, WsClientMessage } from '../types';

const WS_URL = 'ws://localhost:8000/ws/session';

export interface WebSocketHook {
  isConnected: boolean;
  connect: () => void;
  disconnect: () => void;
  sendText: (text: string) => void;
  sendProfile: (profile: WsClientMessage & { type: 'profile' }) => void;
  sendAudio: (pcmChunk: ArrayBuffer) => void;
  messages: WsServerMessage[];
  lastIllustrationBase64: string | null;
  lastIllustrationAlt: string | null;
  isThinking: boolean;
  lastTranscription: string | null;
}

export function useWebSocket(): WebSocketHook {
  const wsRef = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<WsServerMessage[]>([]);
  const [lastIllustrationBase64, setLastIllustrationBase64] = useState<string | null>(null);
  const [lastIllustrationAlt, setLastIllustrationAlt] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [lastTranscription, setLastTranscription] = useState<string | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const userId = getUserId();
    const ws = new WebSocket(`${WS_URL}?user_id=${userId}`);
    ws.binaryType = 'arraybuffer';

    ws.onopen = () => {
      setIsConnected(true);
    };

    ws.onclose = () => {
      setIsConnected(false);
      wsRef.current = null;
    };

    ws.onerror = () => {
      setIsConnected(false);
    };

    ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        // Binary = PCM audio (24kHz, 16-bit, mono)
        // TODO: pipe to useAudioPlayback
        return;
      }
      try {
        const msg = JSON.parse(event.data as string) as WsServerMessage;
        setMessages((prev) => [...prev.slice(-200), msg]); // cap at 200

        switch (msg.type) {
          case 'thinking':
            setIsThinking(true);
            break;
          case 'turn_complete':
          case 'tool_result':
            setIsThinking(false);
            break;
          case 'transcription':
            if (!msg.partial) setLastTranscription(msg.text);
            break;
          case 'illustration':
            setLastIllustrationBase64(msg.data);
            setLastIllustrationAlt(msg.alt);
            break;
          default:
            break;
        }
      } catch {
        // ignore non-JSON messages
      }
    };

    wsRef.current = ws;
  }, []);

  const disconnect = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    setIsConnected(false);
  }, []);

  const sendText = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const msg: WsClientMessage = { type: 'text', text };
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const sendProfile = useCallback((profile: WsClientMessage & { type: 'profile' }) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(profile));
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
    sendProfile,
    sendAudio,
    messages,
    lastIllustrationBase64,
    lastIllustrationAlt,
    isThinking,
    lastTranscription,
  };
}
