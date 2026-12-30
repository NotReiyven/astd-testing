import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { PRIVACY_POLICY } from "../../../data/legal";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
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
    <div className="fixed bottom-0 left-0 right-0 z-[100000] p-3 sm:p-4 md:p-5 pointer-events-none flex justify-center animate-popover-in">
      <div className="relative pointer-events-auto w-full max-w-3xl">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[5px] translate-y-[5px] border border-foreground/30 bg-foreground/12 p-slash-bg pointer-events-none"
        />

        <div className="relative bg-card border-2 border-foreground p-cut-sm p-4 md:px-5 md:py-4 p-halftone flex flex-col md:flex-row items-start md:items-center gap-4 md:gap-5 overflow-hidden">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div
              className="p-skew w-9 h-9 bg-foreground text-background flex items-center justify-center flex-shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                className="w-4 h-4 p-unskew"
                stroke="currentColor"
                strokeWidth="1.8"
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
              <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                <span>PRIVACY</span>
                <span>// v{PRIVACY_POLICY.version}</span>
              </div>
              <h3 className="text-foreground text-[14px] font-black italic uppercase tracking-tight leading-snug">
                Optional Analytics Cookies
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
                  className="text-foreground underline underline-offset-2 hover:opacity-80 cursor-pointer font-bold"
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
              className="p-skew p-hard-press flex-1 md:flex-none px-4 py-2 text-[11px] font-black italic uppercase tracking-wider text-foreground bg-background hover:bg-muted border border-border-strong hover:border-foreground cursor-pointer"
            >
              <span className="p-unskew block">Decline</span>
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="p-skew p-hard-press p-hard-shadow-sm flex-1 md:flex-none px-4 py-2 text-[11px] font-black italic uppercase tracking-wider text-background bg-foreground border border-foreground cursor-pointer"
            >
              <span className="p-unskew block">Accept All</span>
            </button>
            <button
              type="button"
              onClick={handleDecline}
              aria-label="Decline optional cookies and close banner"
              className="hidden md:flex game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white items-center justify-center transition-colors cursor-pointer shrink-0 ml-1"
            >
              <X className="w-3.5 h-3.5 game-undiamond" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
