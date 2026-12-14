import { lazy, Suspense, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useLayoutStore } from "../store/useLayoutStore";

const WorkspaceApp = lazy(() => import("./App"));
const LandingPage = lazy(() => import("./components/LandingPage"));

function RouteLoadingFallback({ landing }: { landing: boolean }) {
  if (landing) {
    return (
      <main className="landing-loading" aria-label="Loading ASTD Value List">
        ASTD Value List
      </main>
    );
  }

  return (
    <main className="workspace-loading" role="status" aria-live="polite">
      Loading workspace...
    </main>
  );
}

/**
 * The public landing page is kept separate from the workspace shell.
 * The saved website theme is applied here as well, so the landing page and
 * workspace always use the same dark, light, or Discord color scheme.
 */
export default function RootRouter() {
  const location = useLocation();
  const theme = useLayoutStore((state) => state.theme);
  const isLandingRoute = location.pathname === "/";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme || "dark");
  }, [theme]);

  return (
    <Suspense fallback={<RouteLoadingFallback landing={isLandingRoute} />}>
      {isLandingRoute ? <LandingPage /> : <WorkspaceApp />}
    </Suspense>
  );
}