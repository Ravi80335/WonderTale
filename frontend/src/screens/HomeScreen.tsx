// screens/HomeScreen.tsx — Central Hub (orchestrator only)
// State + effects live here; rendering is delegated to sub-components in ./home/

import { useMemo, useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import heroIllustration from "../assets/hero-illustration.jpg";
import AmbientParticles from "../components/AmbientParticles";

import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";

import { getGreeting, STARS, pickRandomSuggestions } from "./home/constants";
import type { MascotAnim, Suggestion } from "./home/types";
import type { RecentStory } from "../types";
import { fetchSuggestions } from "../lib/suggestionsApi";
import { getStoryDetails } from "../lib/api";
import { pickRenderableMediaUrl } from "../lib/media";
import HomeHeader from "./home/HomeHeader";
import RecentStoriesRow from "./home/RecentStoriesRow";
import MascotDisplay from "./home/MascotDisplay";
import SuggestionCarousel from "./home/SuggestionCarousel";
import StoryInputBar from "./home/StoryInputBar";

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, paddingBottom: 10 }}>
      <span style={{ color: "var(--wt-accent-amber)", fontSize: 11, lineHeight: 1 }}>✦</span>
      <span
        style={{
          fontFamily: "var(--wt-font-primary)",
          fontSize: 11,
          fontWeight: 700,
          color: "var(--wt-text-muted)",
          textTransform: "uppercase",
          letterSpacing: "0.1em",
        }}
      >
        {children}
      </span>
    </div>
  );
}

export default function HomeScreen() {
  const { profile, userId } = useAuth();
  const {
    recentStories,
    setScreen,
    setCurrentStoryTopic,
    setLibrarySlideDirection,
    setStorySegments,
    setStoryChoices,
    setQuizQuestions,
    setCurrentResearchFact,
    setCurrentIllustrationUrl,
    setIsReplaySession,
    setActiveStoryRouteId,
    setStoryIllustrations,
    setStoryChapters,
    setReplaySource,
  } = useApp();

  // ── Suggestion cycling ────────────────────────────────────────────────────
  const [suggIdx, setSuggIdx] = useState(0);
  // Incrementing this key restarts the 6 s auto-cycle timer from zero.
  const [timerResetKey, setTimerResetKey] = useState(0);
  // Dynamic suggestions — 6 random picks from the ~30-item pool on mount;
  // replaced by API data if the scheduler has run, otherwise stays random-static.
  const [suggestions, setSuggestions] = useState<Suggestion[]>(() => pickRandomSuggestions(6));

  // ── Mascot state machine ──────────────────────────────────────────────────
  const [mascotAnim, setMascotAnim] = useState<MascotAnim>("idle");

  // ── Text input ────────────────────────────────────────────────────────────
  const [textInput, setTextInput] = useState("");

  const greeting = useMemo(() => getGreeting(profile.name || "friend"), [profile.name]);
  const homeRecentStories = useMemo(
    () =>
      [...recentStories]
        .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
        .slice(0, 5),
    [recentStories],
  );

  // Load dynamic suggestions from the scheduler API on mount
  useEffect(() => {
    fetchSuggestions()
      .then((s) => { if (s.length > 0) setSuggestions(s); })
      .catch(() => {}); // silent fallback — static suggestions remain
  }, []);

  // Auto-cycle suggestions every 6 s.
  // timerResetKey changes on manual advance → interval is cleared and restarted,
  // so the next auto-advance is always 6 s after the last manual tap.
  useEffect(() => {
    const t = setInterval(() => {
      setSuggIdx((i) => (i + 1) % suggestions.length);
    }, 6000);
    return () => clearInterval(t);
  }, [timerResetKey, suggestions.length]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const advanceSuggestion = () => {
    if (mascotAnim === "joy") return;
    setSuggIdx((i) => (i + 1) % suggestions.length);
    setTimerResetKey((k) => k + 1); // restart the 6 s countdown
  };

  // useCallback keeps the function reference stable so React.memo on
  // MascotDisplay doesn't see new props on unrelated re-renders.
  const handleLookaroundComplete = useCallback(() => setMascotAnim("idle"), []);
  const handleJoyComplete = useCallback(() => setScreen("VOICE_INPUT"), [setScreen]);

  const handleLaunch = useCallback(
    (e: React.MouseEvent, topic: string) => {
      e.stopPropagation();
      setCurrentStoryTopic(topic);
      // setMascotAnim("joy");
      setScreen("VOICE_INPUT");
    },
    [setCurrentStoryTopic, setScreen],
  );

  const handleTextSubmit = () => {
    const t = textInput.trim();
    if (!t) return;
    setCurrentStoryTopic(t);
    setTextInput("");
    setScreen("VOICE_INPUT");
  };

  const handleMicTap = () => {
    setCurrentStoryTopic("");
    setScreen("VOICE_INPUT");
  };

  const handleReplayFromRecent = useCallback(
    async (story: RecentStory) => {
      if (!userId || !story.id) return;
      try {
        const details = await getStoryDetails(userId, story.id);
        setStorySegments(details.segments);
        setStoryChoices(details.choices.length > 0 ? details.choices : null);
        setQuizQuestions(details.quiz.length > 0 ? details.quiz : null);
        setCurrentResearchFact(details.research?.facts?.[0] ?? details.segments[0] ?? null);
        setStoryIllustrations(details.illustrations ?? []);
        setStoryChapters(details.chapters ?? []);
        setCurrentIllustrationUrl(pickRenderableMediaUrl(details.illustrations?.[0], story.thumbnailUrl));
        setCurrentStoryTopic(story.title);
        setActiveStoryRouteId(story.id);
        setReplaySource("home");
        setIsReplaySession(true);
        setScreen("LIVING_STORYBOOK");
      } catch (e) {
        console.error("Failed to load full story details", e);
      }
    },
    [
      userId,
      setStorySegments,
      setStoryChoices,
      setQuizQuestions,
      setCurrentResearchFact,
      setStoryIllustrations,
      setStoryChapters,
      setCurrentIllustrationUrl,
      setCurrentStoryTopic,
      setActiveStoryRouteId,
      setReplaySource,
      setIsReplaySession,
      setScreen,
    ],
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`.wt-home-input::placeholder{color:var(--wt-text-muted);opacity:1;}`}</style>

      <div
        style={{
          position: "absolute",
          inset: 0,
          margin: "0 auto",
          maxWidth: 480,
          backgroundImage: `url(${heroIllustration})`,
          backgroundSize: "cover",
          backgroundPosition: "33% 55%",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 0 60px rgba(0,0,0,0.6)",
        }}
      >
        {/* Dark overlay — sits above the bg image, below all content */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(rgba(13,13,26,0.65),rgba(13,13,26,1))",
            pointerEvents: "none",
          }}
        />

        {/* ── SCROLLABLE BODY — header scrolls with content ──────────────── */}
        <div
          style={{
            position: "relative",
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            scrollbarWidth: "none",
            paddingBottom: "64px",
            display: "flex",
            flexDirection: "column",
            minHeight: "100%",
          }}
        >
          <HomeHeader greeting={greeting} name={profile.name || "friend"} />

          <RecentStoriesRow stories={homeRecentStories} onStorySelect={handleReplayFromRecent} />

          {/* Flex spacer — pushes Ideas section to bottom of available space */}
          <div style={{ flex: 1 }} />

          {/* ── COMPANION ZONE ──────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ padding: "0" }}
          >
            <div style={{ marginLeft: "16px" }}>
              <SectionLabel>Ideas from Spark</SectionLabel>
            </div>

            {/* Dusk card — tapping anywhere cycles to next suggestion */}
            <div
              onClick={advanceSuggestion}
              style={{
                borderRadius: "var(--wt-radius-lg)",
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                background: "var(--wt-gradient-dusk)",
                overflow: "hidden",
                cursor: "pointer",
                boxShadow: "inset 0 0 48px rgba(88,86,168,0.22), 0 4px 28px rgba(0,0,0,0.4)",
                display: "flex",
                flexDirection: "column",
                position: "relative",
              }}
            >
              {/* Static star field */}
              <div style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none" }} aria-hidden>
                {STARS.map((s, i) => (
                  <div
                    key={i}
                    style={{
                      position: "absolute",
                      width: s.w,
                      height: s.w,
                      borderRadius: "50%",
                      background: "var(--wt-text-primary)",
                      left: `${s.left}%`,
                      top: `${s.top}%`,
                      opacity: s.op,
                      animation: `wt-twinkle ${s.dur}s ease-in-out ${s.del}s infinite`,
                    }}
                  />
                ))}
              </div>

              <AmbientParticles theme="night" count={7} />

              {/* Suggestion carousel — re-renders on suggIdx; mascot is separate */}
              <SuggestionCarousel suggestions={suggestions} suggIdx={suggIdx} onLaunch={handleLaunch} />

              {/* Mascot — React.memo prevents re-render on suggIdx changes */}
              <MascotDisplay anim={mascotAnim} onLookaroundComplete={handleLookaroundComplete} onJoyComplete={handleJoyComplete} />

              {/* Progress dots */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: 5,
                  paddingBottom: 16,
                  paddingTop: 6,
                  position: "relative",
                  zIndex: 5,
                  flexShrink: 0,
                }}
              >
                {suggestions.map((_, i) => (
                  <div
                    key={i}
                    style={{
                      width: i === suggIdx ? 20 : 5,
                      height: 5,
                      borderRadius: 3,
                      background: i === suggIdx ? "var(--wt-accent-amber)" : "rgba(255,248,240,0.18)",
                      transition: "width 0.3s ease, background 0.3s ease",
                    }}
                  />
                ))}
              </div>

              {/* Bottom vignette — fades fully to match dark overlay */}
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 96,
                  background: "linear-gradient(to top, rgba(13,13,26,1) 0%, rgba(13,13,26,0.7) 40%, transparent 100%)",
                  zIndex: 4,
                  pointerEvents: "none",
                }}
              />

              {/* "tap for next" hint */}
              <div style={{ position: "absolute", top: 8, right: 14, zIndex: 6 }}>
                <span
                  style={{
                    fontFamily: "var(--wt-font-primary)",
                    fontSize: 11,
                    color: "rgba(255,248,240,0.28)",
                  }}
                >
                  tap for next ›
                </span>
              </div>
            </div>
          </motion.div>

          <div style={{ height: 8 }} />
        </div>
        {/* end scrollable */}

        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 10 }}>
          <StoryInputBar
            value={textInput}
            onChange={setTextInput}
            onSubmit={handleTextSubmit}
            onMicTap={handleMicTap}
            onLibraryPress={() => {
              setLibrarySlideDirection("right");
              setScreen("LIBRARY");
            }}
          />
        </div>
      </div>
    </>
  );
}
