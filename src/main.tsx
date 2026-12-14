import React, { Component, ErrorInfo, ReactNode } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import RootRouter from "./app/RootRouter";
import "./styles/index.css";
import "./styles/density.css";
import { UnitProvider } from "./context/UnitContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Sentry from "@sentry/react";
import { logger } from './lib/logger';

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  tunnel: "/api/monitoring",
  integrations: [
    Sentry.browserTracingIntegration({ enableInp: false }),
    Sentry.replayIntegration({
      // ── Explicit privacy mask for session replay (Item 16) ─────────────
      maskAllText: true,
      maskAllInputs: true,
      blockAllMedia: true,
    }),
  ],
  // Performance Monitoring: sample 10% to prevent transaction alert spam
  tracesSampleRate: 0.1,
  // Session Replay
  replaysSessionSampleRate: 0.05,
  replaysOnErrorSampleRate: 1.0,
  enabled: Boolean(import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN),
  traceLifecycle: "static",
  beforeSendTransaction(event) {
    if (!event || !event.spans) return event;
    event.spans = event.spans.filter((s) => s && typeof s.start_timestamp === "number");
    return event;
  },
});

// Auto-reload on deployment chunk version mismatches (prevents text/html MIME error)
// Guarded against infinite reload loops if the chunk is genuinely broken.
window.addEventListener("vite:preloadError", () => {
  if (sessionStorage.getItem("astd_chunk_reload") === "1") {
    logger.warn("ASTD-BOOT-004", "Chunk reload already attempted — skipping to prevent loop");
    return;
  }
  sessionStorage.setItem("astd_chunk_reload", "1");
  window.location.reload();
});

// Safely register Service Worker for PWA offline caching
try {
  import("virtual:pwa-register")
    .then(({ registerSW }) => {
      if ("serviceWorker" in navigator) {
        registerSW({ immediate: true });
      }
    })
    .catch((swErr) => {
      logger.warn("ASTD-BOOT-001", "Service worker registration failed", {
        scope: "main",
        action: "registerSW",
        error: swErr,
      });
    });
} catch (e) {
  logger.warn("ASTD-BOOT-002", "PWA module import failed", {
    scope: "main",
    action: "importPwaRegister",
    error: e,
  });
}

// Establish global caching and retry strategies for TanStack Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 2, // 2 minutes default staleness
    },
  },
});

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(_: Error): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error('ASTD-UI-002', `Uncaught app error: ${error}`, { errorInfo });
    Sentry.captureException(error, { extra: { errorInfo } });
  }

  handleReset = () => {
    try {
      localStorage.removeItem("astd_trade_storage");
      localStorage.removeItem("astd_cache_version");
      localStorage.removeItem("astd_give");
      localStorage.removeItem("astd_get");
      localStorage.removeItem("astd_notifications_cache_guest");
    } catch (err) {
      logger.warn("ASTD-UI-044", "Failed to clear corrupted local storage during reset", {
        scope: "ErrorBoundary",
        action: "handleReset",
        error: err,
      });
    }
    window.location.reload();
  };

  handleSoftReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center w-screen h-screen bg-[#313338] text-[#F2F3F5] font-sans p-6 text-center">
          <h1 className="text-2xl font-bold text-[#ed4245] mb-2">
            Something went wrong.
          </h1>
          <p className="text-[#949BA4] mb-6 max-w-md">
            The application encountered an unexpected error. You can try a soft
            reload first. If this keeps happening, your saved trade data might
            be corrupted.
          </p>
          <div className="flex gap-4">
            <button
              onClick={this.handleSoftReload}
              className="px-6 py-2.5 bg-[#5865F2] hover:bg-[#4752C4] transition-colors rounded-[4px] font-medium"
            >
              Reload Page
            </button>
            <button
              onClick={this.handleReset}
              className="px-6 py-2.5 bg-[#da373c] hover:bg-[#a1282c] transition-colors rounded-[4px] font-medium"
            >
              Clear Data & Reset
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Successful boot clears the reload-loop guard set by vite:preloadError.
try {
  sessionStorage.removeItem("astd_chunk_reload");
} catch {
  // Ignore storage errors — non-fatal.
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <UnitProvider>
            <BrowserRouter
              future={{
                v7_startTransition: true,
                v7_relativeSplatPath: true,
              }}
            >
              <RootRouter />
            </BrowserRouter>
          </UnitProvider>
        </QueryClientProvider>
      </MotionConfig>
    </ErrorBoundary>
  </React.StrictMode>
);