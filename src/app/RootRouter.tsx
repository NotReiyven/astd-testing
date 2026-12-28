
import { lazy, Suspense, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useLayoutStore } from "../store/useLayoutStore";
import { supabase } from "../lib/supabase";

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
 * Supabase is initialized here so OAuth callbacks are processed even
 * when Discord redirects users to the public homepage.
 */
export default function RootRouter() {
  const location = useLocation();
  const theme = useLayoutStore((state) => state.theme);
  const isLandingRoute = location.pathname === "/";

  // Initialize Supabase authentication on every route, including "/".
  // This allows detectSessionInUrl to process Discord OAuth callbacks
  // before the user navigates from the landing page to the workspace.
  useEffect(() => {
    void supabase.auth.getSession();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme || "dark");
  }, [theme]);

  return (
    <Suspense fallback={<RouteLoadingFallback landing={isLandingRoute} />}>
      {isLandingRoute ? <LandingPage /> : <WorkspaceApp />}
    </Suspense>
  );
}
