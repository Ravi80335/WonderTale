import { useEffect, useRef } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { getStoryDetails } from "../lib/api";
import { pickRenderableMediaUrl } from "../lib/media";
import type { AppScreen } from "../types";

export function useRouteScreenSync(screen: AppScreen) {
  const {
    setScreen,
    activeStoryRouteId,
    setActiveStoryRouteId,
    setStorySegments,
    setStoryChoices,
    setQuizQuestions,
    setCurrentResearchFact,
    setCurrentIllustrationUrl,
    setCurrentStoryTopic,
    setIsReplaySession,
    setStoryIllustrations,
    setStoryChapters,
  } = useApp();
  const { userId } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const previousPathnameRef = useRef<string | null>(null);

  // Sync from URL only when the path changes (refresh/deep-link/back/forward).
  // Do not react to local screen-state changes, or we can bounce routes:
  // e.g. LIBRARY -> HOME briefly sets "/" then gets forced back to "/library".
  useEffect(() => {
    const storyMatch = matchPath("/story/:storyId", location.pathname);
    if (location.pathname === "/library") {
      if (screen !== "LIBRARY") setScreen("LIBRARY");
      return;
    }

    if (storyMatch?.params.storyId) {
      const routeStoryId = decodeURIComponent(storyMatch.params.storyId);
      if (routeStoryId !== activeStoryRouteId) setActiveStoryRouteId(routeStoryId);
      if (screen !== "LIVING_STORYBOOK") setScreen("LIVING_STORYBOOK");
    }
    // Intentionally exclude `screen`/`activeStoryRouteId` from deps.
    // This effect is path-driven, not app-state-driven.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, setScreen, setActiveStoryRouteId]);

  useEffect(() => {
    const storyMatch = matchPath("/story/:storyId", location.pathname);
    const routeStoryId = storyMatch?.params.storyId ? decodeURIComponent(storyMatch.params.storyId) : null;
    if (!routeStoryId || routeStoryId === "live" || !userId) return;

    const previousPathname = previousPathnameRef.current;
    const previousStoryMatch = previousPathname ? matchPath("/story/:storyId", previousPathname) : null;
    const previousStoryId = previousStoryMatch?.params.storyId ? decodeURIComponent(previousStoryMatch.params.storyId) : null;

    // During live generation, backend emits a canonical story id and route changes
    // from /story/live -> /story/:id. Do not hydrate replay data for that transition.
    if (previousStoryId === "live") return;

    let cancelled = false;
    const hydrateFromRoute = async () => {
      try {
        const details = await getStoryDetails(userId, routeStoryId);
        if (cancelled) return;
        setStorySegments(details.segments);
        setStoryChoices(details.choices.length > 0 ? details.choices : null);
        setQuizQuestions(details.quiz.length > 0 ? details.quiz : null);
        setCurrentResearchFact(details.research?.facts?.[0] ?? details.segments[0] ?? null);
        setCurrentIllustrationUrl(pickRenderableMediaUrl(details.illustrations?.[0], details.thumbnailUrl));
        setCurrentStoryTopic(details.title);
        setStoryIllustrations(details.illustrations ?? []);
        setStoryChapters(details.chapters ?? []);
        setIsReplaySession(true);
      } catch (err) {
        console.error("Failed to hydrate story from route", err);
        if (!cancelled) navigate("/", { replace: true });
      }
    };

    hydrateFromRoute();
    return () => {
      cancelled = true;
    };
  }, [
    location.pathname,
    userId,
    navigate,
    setStorySegments,
    setStoryChoices,
    setQuizQuestions,
    setCurrentResearchFact,
    setCurrentIllustrationUrl,
    setCurrentStoryTopic,
    setIsReplaySession,
    setStoryIllustrations,
    setStoryChapters,
  ]);

  useEffect(() => {
    previousPathnameRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    if (screen === "LIBRARY") {
      if (location.pathname !== "/library") navigate("/library", { replace: true });
      return;
    }

    if (screen === "LIVING_STORYBOOK") {
      const routeId = activeStoryRouteId ?? "live";
      const target = `/story/${encodeURIComponent(routeId)}`;
      if (location.pathname !== target) navigate(target, { replace: true });
      return;
    }

    const onManagedRoute = location.pathname === "/library" || !!matchPath("/story/:storyId", location.pathname);
    if (onManagedRoute && screen === "ONBOARDING") return;
    if (onManagedRoute) {
      navigate("/", { replace: true });
    }
  }, [screen, activeStoryRouteId, location.pathname, navigate]);
}
