import { useState, useEffect } from "react";
import { PRIVACY_POLICY } from "../../../data/legal";

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
  }
}

export function CookieBanner() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("astd_cookie_consent");
    if (consent === "granted") {
      window.gtag?.("consent", "update", { analytics_storage: "granted" });
    } else if (!consent) {
      const timer = setTimeout(() => setIsVisible(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem("astd_cookie_consent", "granted");
    window.gtag?.("consent", "update", { analytics_storage: "granted" });
    setIsVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem("astd_cookie_consent", "denied");
    window.gtag?.("consent", "update", { analytics_storage: "denied" });
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[100000] p-4 md:p-5 pointer-events-none flex justify-center animate-slide-up">
      <div className="relative bg-card border border-border-strong p-4 md:px-5 md:py-4 rounded-xl shadow-[0_24px_60px_-16px_rgba(0,0,0,0.8)] pointer-events-auto w-full max-w-3xl flex flex-col md:flex-row items-start md:items-center gap-4 md:gap-5 overflow-hidden bg-canvas-dots">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-2 w-2 h-2 border-t border-l border-foreground/20"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-2 w-2 h-2 border-b border-r border-foreground/20"
        />

        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div
            className="w-9 h-9 rounded-lg bg-secondary border border-border-strong flex items-center justify-center flex-shrink-0 text-foreground mt-0.5"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="w-[18px] h-[18px]"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 2a8 8 0 1 0 8 8 3 3 0 0 1-3-3 3 3 0 0 1-3-3 2 2 0 0 1-2-2Z" />
              <circle cx="7.5" cy="10.5" r="0.8" fill="currentColor" />
              <circle cx="11.5" cy="13" r="0.8" fill="currentColor" />
              <circle cx="9.5" cy="7.5" r="0.8" fill="currentColor" />
            </svg>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Privacy
              </span>
              <span className="text-[10px] font-mono text-muted-foreground/70">
                v{PRIVACY_POLICY.version}
              </span>
            </div>
            <h3 className="text-foreground text-[14px] font-bold tracking-tight leading-snug">
              Optional analytics cookies
            </h3>
            <p className="text-muted-foreground text-[12px] leading-relaxed">
              Essential storage keeps the app working. Optional analytics stay
              off unless you allow them. Read the{" "}
              <button
                type="button"
                onClick={() =>
                  window.document.dispatchEvent(
                    new CustomEvent("navigate", { detail: "privacy-policy" })
                  )
                }
                className="text-foreground underline underline-offset-2 hover:opacity-80 cursor-pointer font-semibold"
              >
                {PRIVACY_POLICY.title}
              </button>
              .
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto flex-shrink-0">
          <button
            type="button"
            onClick={handleDecline}
            className="flex-1 md:flex-none px-4 py-2 rounded-lg text-[12px] font-semibold text-foreground bg-secondary hover:bg-muted border border-border hover:border-border-strong transition-colors cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={handleAccept}
            className="flex-1 md:flex-none px-4 py-2 rounded-lg text-[12px] font-semibold text-primary-foreground bg-primary hover:bg-primary/90 transition-colors cursor-pointer"
          >
            Accept all
          </button>
          <button
            type="button"
            onClick={handleDecline}
            aria-label="Decline optional cookies and close banner"
            className="hidden md:flex text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-md transition-colors cursor-pointer"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className="w-3.5 h-3.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 4L12 12M12 4L4 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
