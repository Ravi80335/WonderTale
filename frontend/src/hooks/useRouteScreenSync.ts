import { useEffect } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import type { AppScreen } from "../types";

export function useRouteScreenSync(screen: AppScreen) {
  const {
    setScreen,
    activeStoryRouteId,
    setActiveStoryRouteId,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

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
    if (screen === "LIBRARY") {
      if (location.pathname !== "/library") navigate("/library", { replace: true });
      return;
    }

    if (screen === "LIVING_STORYBOOK") {
      // If activeStoryRouteId isn't set yet (e.g. page refresh where effect 1 and effect 2
      // fire before the setActiveStoryRouteId update is committed), fall back to the storyId
      // already in the URL rather than navigating to /story/live — that would cancel any
      // in-flight hydrate and leave the screen empty.
      const currentStoryMatch = matchPath("/story/:storyId", location.pathname);
      const routeId = activeStoryRouteId ?? currentStoryMatch?.params.storyId ?? "live";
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
