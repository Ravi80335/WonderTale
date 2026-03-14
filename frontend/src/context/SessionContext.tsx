// context/SessionContext.tsx — WS session lifecycle + audio playback
//
// Owns the single WebSocket connection and AudioContext that persist across
// VoiceInputScreen → StoryTransitionScreen → LivingStorybookScreen.
//
// Two session modes:
//  • 'audio' — connects to Gemini Live (bidi audio); user speaks topic naturally.
//              Profile is sent on connect; NO text topic turn is sent.
//  • 'text'  — connects to text-only agent; topic sent as a text turn after profile.
//
// Flow:
//  1. VoiceInputScreen confirms → App calls startSession(topic, mode)
//  2. SessionContext connects WS with ?mode=audio|text, sends profile
//  3. Text mode: also sends "Tell me a story about {topic}" after 500ms
//  4. Audio mode: user speaks topic into the live session on LivingStorybookScreen
//  5. First backend event → status ACTIVE → StoryTransitionScreen calls onComplete()
//  6. LivingStorybookScreen mounts, registers message handler, buffered events flushed

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useApp } from './AppContext';
import { useAuth } from "./AuthContext";
import { useAudioPlayback } from '../hooks/useAudioPlayback';
import { useWebSocket } from '../hooks/useWebSocket';
import type { WsServerMessage } from '../types';

// ── Status ───────────────────────────────────────────────────────────────────

export type SessionStatus = 'IDLE' | 'CONNECTING' | 'ACTIVE';

// ── Shape ────────────────────────────────────────────────────────────────────

interface SessionContextValue {
  /** Current lifecycle phase of the WS session. */
  sessionStatus: SessionStatus;
  /** Server-provided error message if the connection drops or fails. */
  sessionError: string | null;
  /** True once the WebSocket handshake is complete. */
  isConnected: boolean;
  /** 'audio' = Gemini Live bidi; 'text' = text-only agent. */
  sessionMode: "audio" | "text";
  /**
   * The agent's opening excitement sentence, accumulated from transcription
   * events that arrive while the session is still CONNECTING (i.e. before
   * research_topic returns).  Cleared on every new startSession / endSession.
   * Displayed in StoryTransitionScreen so the child sees it even if
   * VoiceInputScreen unmounts quickly.
   */
  greeting: string;

  /**
   * Connect to the backend and start a story session.
   * mode='audio' → Gemini Live bidi; user speaks topic into the live session.
   * mode='text'  → text-only agent; topic sent as a text turn automatically.
   */
  startSession: (topic: string, mode: "audio" | "text") => void;
  /** Disconnect and reset all story state. Call from App.tsx on story end. */
  endSession: () => void;

  /** Send a text turn to the agent. */
  sendText: (text: string) => void;
  /** Send a raw PCM chunk (16kHz, 16-bit, mono) for barge-in. */
  sendAudio: (pcm: ArrayBuffer) => void;
  /** Stop audio playback immediately (barge-in / interruption). */
  stopAudio: () => void;

  /**
   * Queue a story_resume context message to be sent right after the profile
   * turn — restores the chapter tracker so the backend treats the next
   * generate_story call as a continuation rather than a fresh story.
   * Must be called before startSession resolves (i.e. before WS connects).
   */
  sendResumeContext: (storyId: string, chaptersDone: number, totalSegments: number) => void;

  /**
   * Register a handler for all backend WS messages.
   * Any messages buffered before registration are flushed synchronously.
   * Pass null to unregister (e.g. on component unmount).
   */
  setMessageHandler: (handler: ((msg: WsServerMessage) => void) | null) => void;

  /** True while agent is processing user input (after user_transcription, before audio starts). */
  isThinking: boolean;
  /** True while agent is actively streaming audio back. */
  isAgentSpeaking: boolean;
}

// ── Context ──────────────────────────────────────────────────────────────────

const SessionCtx = createContext<SessionContextValue | null>(null);

// ── Provider ─────────────────────────────────────────────────────────────────

export function SessionProvider({ children }: { children: ReactNode }) {
  const { setCurrentIllustrationUrl, setCurrentResearchFact, setStorySegments, setStoryChoices, setQuizQuestions } = useApp();
  const { profile } = useAuth();

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("IDLE");
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("");
  const greetingRef = useRef("");
  const [sessionMode, setSessionMode] = useState<"audio" | "text">("audio");
  // Ref mirror lets the WS message handler read the latest status without a
  // stale closure (the handler function is recreated on each render).
  const statusRef = useRef<SessionStatus>("IDLE");

  const updateStatus = useCallback((s: SessionStatus) => {
    statusRef.current = s;
    setSessionStatus(s);
  }, []);

  // ── Resume token ────────────────────────────────────────────────────────────

  const resumeTokenRef = useRef<string | null>(sessionStorage.getItem("wondertale_resume_token"));

  // ── Pending init ────────────────────────────────────────────────────────────

  const pendingTopicRef = useRef<string | null>(null);
  const pendingModeRef = useRef<"audio" | "text">("audio");
  const hasSentInitRef = useRef(false);
  // Holds the story_resume payload to flush right after profile in replay-continuation.
  const pendingResumeRef = useRef<{ storyId: string; chaptersDone: number; totalSegments: number } | null>(null);
  // Always reflects the latest profile without being a useCallback dep.
  const profileRef = useRef(profile);
  profileRef.current = profile;
  // Once the session becomes story-ready, hold subsequent WS messages until the
  // next screen registers its handler. This prevents VoiceInputScreen from
  // swallowing story payloads during the transition to LivingStorybookScreen.
  const bufferUntilNextHandlerRef = useRef(false);

  // ── Message routing ─────────────────────────────────────────────────────────

  const bufferedMsgsRef = useRef<WsServerMessage[]>([]);
  const messageHandlerRef = useRef<((msg: WsServerMessage) => void) | null>(null);

  // ── Audio playback ──────────────────────────────────────────────────────────

  const { enqueueChunk, stop: stopAudio } = useAudioPlayback();

  // ── Internal WS message handler ─────────────────────────────────────────────
  // Not wrapped in useCallback: useWebSocket reads it via onMessageRef.current
  // which is updated every render, so stale closures are never an issue.

  const handleWsMessage = (msg: WsServerMessage) => {
    // Accumulate the agent's opening excitement sentence so it can be shown in
    // StoryTransitionScreen even after VoiceInputScreen has unmounted.
    // We only capture transcriptions that arrive before research_topic completes
    // (CONNECTING phase) — that window contains exactly the greeting sentence.
    if (msg.type === "transcription" && msg.text && statusRef.current === "CONNECTING") {
      greetingRef.current += msg.text + " ";
      setGreeting(greetingRef.current.trim());
    }

    if (msg.type === "error") {
      setSessionError(msg.message || "An unknown error occurred.");
    }

    // Advance to ACTIVE as soon as the session is definitively story-ready.
    // Tool results are the normal trigger, but in audio mode the ADK BIDI tool
    // events can arrive very late. The side-channel story payloads are timelier,
    // so they also count as proof that we should leave VoiceInputScreen now.
    if (statusRef.current === "CONNECTING") {
      const hasActiveToolResult =
        msg.type === "tool_result" &&
        (msg.name === "research_topic" || msg.name === "generate_story");
      const hasStoryPayload =
        msg.type === "story_id" ||
        msg.type === "accessibility_text" ||
        msg.type === "illustration" ||
        msg.type === "story_choices" ||
        msg.type === "quiz_data";

      if (hasActiveToolResult || hasStoryPayload) {
        bufferUntilNextHandlerRef.current = true;
        updateStatus("ACTIVE");
      }
    }

    // Update AppContext for data needed before LivingStorybookScreen mounts
    if (msg.type === "illustration") {
      if (msg.url) {
        setCurrentIllustrationUrl(msg.url);
      } else if (msg.data) {
        setCurrentIllustrationUrl(`data:image/png;base64,${msg.data}`);
      }
    }
    if (msg.type === "session_resumption" && msg.token) {
      resumeTokenRef.current = msg.token;
      sessionStorage.setItem("wondertale_resume_token", msg.token);
    }

    // During the screen handoff from VoiceInputScreen -> StoryTransition ->
    // LivingStorybookScreen, hold all inbound messages so the temporary
    // VoiceInputScreen handler does not drop story payloads it doesn't consume.
    if (bufferUntilNextHandlerRef.current) {
      bufferedMsgsRef.current.push(msg);
      return;
    }

    // Route to registered screen handler, or buffer
    if (messageHandlerRef.current) {
      messageHandlerRef.current(msg);
    } else {
      bufferedMsgsRef.current.push(msg);
    }
  };

  // ── WS hook ──────────────────────────────────────────────────────────────────

  const { isConnected, connect, disconnect, sendText, sendRaw, sendProfile, sendAudio, isThinking, isAgentSpeaking } = useWebSocket({
    onAudioData: enqueueChunk,
    onMessage: handleWsMessage,
  });

  // ── Send profile + topic once WS is open ────────────────────────────────────

  useEffect(() => {
    if (!isConnected || statusRef.current !== "CONNECTING" || hasSentInitRef.current) return;
    hasSentInitRef.current = true;

    const p = profileRef.current;
    const topic = pendingTopicRef.current;
    const resume = pendingResumeRef.current;

    sendProfile({
      type: "profile",
      is_resume: !!resume,
      // For fresh (non-resume) sessions, pass the topic with the profile so the
      // backend can inject a combined "brief greeting + immediate research" instruction
      // into the live queue.  This collapses the 2-minute greeting→wait→research
      // delay in audio mode into a single model turn.
      pending_topic: (!resume && topic) ? topic : undefined,
      profile: {
        name: p.name,
        age: p.age,
        interests: p.interests,
        accessibility: p.accessibility,
      },
    });

    // Send the initial topic as a text turn for BOTH audio and text modes.
    //
    // Audio mode: the Gemini Live session accepts mixed text+audio input.
    //   Sending the topic as text kicks off research_topic immediately,
    //   which triggers the CONNECTING→ACTIVE transition so the app can
    //   navigate to StoryTransitionScreen. Once on LivingStorybookScreen
    //   the microphone starts for barge-in and ongoing voice conversation.
    //
    // Text mode: same behaviour — topic sent, agent responds with text only.
    //
    // Replay continuation (always text mode): story_resume context is sent
    //   first to restore the chapter tracker, then STORY_CHOICE: {direction}.
    const t = setTimeout(() => {
      // If a resume context was queued (replay continuation), send it first
      // so the backend chapter tracker is restored before the choice text arrives.
      if (resume) {
        sendRaw({
          type: "story_resume",
          story_id: resume.storyId,
          chapters_done: resume.chaptersDone,
          total_segments: resume.totalSegments,
        });
        pendingResumeRef.current = null;
        // For replay continuations, fire the story direction as a text turn.
        if (topic) sendText(`STORY_CHOICE: ${topic}`);
      }
      // NOTE: For fresh (non-resume) stories, pending_topic in the profile message
      // above already instructs the model to call research_topic immediately.
      // Do NOT send a redundant "Tell me a story about…" text turn here — it
      // would sit in the server's receive buffer until the first chapter finishes,
      // then trigger a second generate_story call as if the child asked again.
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected]);

  // ── Public API ───────────────────────────────────────────────────────────────

  const startSession = useCallback(
    (topic: string, mode: "audio" | "text") => {
      // Reset per-session routing state.
      // NOTE: do NOT clear messageHandlerRef here — VoiceInputScreen registers its
      // handler before startSession is called (via setTimeout delay) so it can
      // capture the greeting transcription while still on that screen.
      // endSession() already cleared the handler from any prior session.
      bufferedMsgsRef.current = [];
      bufferUntilNextHandlerRef.current = false;
      hasSentInitRef.current = false;
      greetingRef.current = "";
      pendingTopicRef.current = topic;
      pendingModeRef.current = mode;
      // Note: pendingResumeRef is NOT cleared here — it may have been set by
      // sendResumeContext() before startSession is called for replay continuation.
      setGreeting("");
      setSessionError(null);
      setSessionMode(mode);
      updateStatus("CONNECTING");
      connect(resumeTokenRef.current ?? undefined, mode);
    },
    [connect, updateStatus],
  );

  const sendResumeContext = useCallback((storyId: string, chaptersDone: number, totalSegments: number) => {
    pendingResumeRef.current = { storyId, chaptersDone, totalSegments };
  }, []);

  const endSession = useCallback(() => {
    disconnect();
    updateStatus("IDLE");
    hasSentInitRef.current = false;
    bufferedMsgsRef.current = [];
    bufferUntilNextHandlerRef.current = false;
    messageHandlerRef.current = null;
    pendingTopicRef.current = null;
    greetingRef.current = "";
    setGreeting("");
    setSessionError(null);
    // Clear resume token — next story starts a fresh session
    resumeTokenRef.current = null;
    sessionStorage.removeItem("wondertale_resume_token");
    // Reset AppContext story data so next session starts clean
    setCurrentIllustrationUrl(null);
    setCurrentResearchFact(null);
    setStorySegments([]);
    setStoryChoices(null);
    setQuizQuestions(null);
  }, [disconnect, updateStatus, setCurrentIllustrationUrl, setCurrentResearchFact, setStorySegments, setStoryChoices, setQuizQuestions]);

  const setMessageHandler = useCallback((handler: ((msg: WsServerMessage) => void) | null) => {
    messageHandlerRef.current = handler;
    // A new non-null handler means the next story screen is ready. Release any
    // transition hold and flush messages that arrived during the handoff.
    if (handler) {
      bufferUntilNextHandlerRef.current = false;
      if (bufferedMsgsRef.current.length > 0) {
        const flushed = bufferedMsgsRef.current.splice(0);
        flushed.forEach((m) => handler(m));
      }
    }
  }, []);

  return (
    <SessionCtx.Provider
      value={{
        sessionStatus,
        sessionError,
        isConnected,
        sessionMode,
        greeting,
        startSession,
        endSession,
        sendText,
        sendAudio,
        stopAudio,
        setMessageHandler,
        sendResumeContext,
        isThinking,
        isAgentSpeaking,
      }}
    >
      {children}
    </SessionCtx.Provider>
  );
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionCtx);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
