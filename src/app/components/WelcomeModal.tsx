import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ArrowLeft, Check, X } from "lucide-react";
import { useLayoutStore, ThemeMode } from "../../store/useLayoutStore";
import { triggerHaptic } from "../../data/helpers";
import {
  LEGAL_VERSION,
  PRIVACY_POLICY,
  TERMS_OF_SERVICE,
  WELCOME_ACK_STORAGE_KEY,
  WELCOME_VERSION_STORAGE_KEY,
  hasAcceptedCurrentLegalVersion,
} from "../../data/legal";
import { LegalDocument } from "./shared/LegalDocument";
import { BrandLogo } from "./shared/BrandLogo";
import { BRANDING } from "../../data/constants";

const AQUA_AVATAR_URL = BRANDING.GUIDE_AVATAR;

const THEME_OPTIONS: {
  id: ThemeMode;
  label: string;
  swatchBg: string;
  swatchBorder: string;
}[] = [
  {
    id: "dark",
    label: "Deep Dark",
    swatchBg: "#050505",
    swatchBorder: "#333333",
  },
  {
    id: "discord",
    label: "Gray",
    swatchBg: "#2b2d31",
    swatchBorder: "#4e5058",
  },
  {
    id: "light",
    label: "Light",
    swatchBg: "#f4f4f5",
    swatchBorder: "#a1a1aa",
  },
];

export function WelcomeModal() {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [legalView, setLegalView] = useState<"tos" | "pp" | null>(null);
  const [hasConsented, setHasConsented] = useState(false);

  const navigate = useNavigate();
  const { theme, setTheme, bootChannel } = useLayoutStore();

  useEffect(() => {
    const handleOpen = () => {
      setIsVisible(true);
      setLegalView(null);
      setHasConsented(hasAcceptedCurrentLegalVersion());
      document.body.style.overflow = "hidden";
    };

    window.addEventListener("open-welcome-modal", handleOpen);
    window.addEventListener("trigger-welcome-modal", handleOpen);
    return () => {
      window.removeEventListener("open-welcome-modal", handleOpen);
      window.removeEventListener("trigger-welcome-modal", handleOpen);
    };
  }, []);

  const handleFinishOnboarding = useCallback(
    (startTutorial: boolean) => {
      triggerHaptic("success");

      if (hasConsented) {
        localStorage.setItem(WELCOME_ACK_STORAGE_KEY, "true");
        localStorage.setItem(WELCOME_VERSION_STORAGE_KEY, LEGAL_VERSION);
        localStorage.setItem("astd_welcome_completed", "true");
      }

      setIsVisible(false);
      document.body.style.overflow = "auto";
      window.dispatchEvent(new Event("welcome-closed"));

      if (startTutorial) {
        window.dispatchEvent(new CustomEvent("start-guest-tour"));
      } else if (bootChannel !== "last-used") {
        navigate(`/${bootChannel}`);
      }
    },
    [hasConsented, bootChannel, navigate]
  );

  useEffect(() => {
    if (!isVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (legalView) {
          setLegalView(null);
        } else if (hasConsented) {
          handleFinishOnboarding(false);
        }
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (
            document.activeElement === last ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isVisible, legalView, hasConsented, handleFinishOnboarding]);

  if (!isVisible) return null;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-5 bg-black/80 select-none font-sans overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to ASTD Value List"
    >
      <div className="relative w-full max-w-[540px] my-auto md:-rotate-[0.35deg]">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[7px] translate-y-[7px] bg-foreground/18 border border-foreground/35 p-cut pointer-events-none"
        />

        <div className="relative z-10 bg-card border-2 border-border-strong p-cut overflow-hidden flex flex-col shadow-2xl">
          {/* Header */}
          <div className="relative bg-background p-halftone px-5 py-3.5 border-b-2 border-border-strong flex items-center justify-between gap-3 overflow-hidden">
            <BrandLogo className="pointer-events-none absolute -right-6 -top-8 w-32 h-32 text-foreground/[0.05] -rotate-[14deg]" />
            <div className="relative z-10 flex items-center gap-2.5 min-w-0">
              <span className="p-skew px-2 py-0.5 bg-foreground text-background text-[9.5px] font-mono font-black uppercase tracking-widest shrink-0">
                <span className="p-unskew block">
                  {legalView ? "Rules" : "First Visit"}
                </span>
              </span>
              <span className="text-[12px] font-black italic uppercase tracking-wider text-foreground truncate">
                {legalView === "tos" && TERMS_OF_SERVICE.title}
                {legalView === "pp" && PRIVACY_POLICY.title}
                {!legalView && "ASTD Value List"}
              </span>
            </div>

            {hasAcceptedCurrentLegalVersion() && (
              <button
                type="button"
                onClick={() => handleFinishOnboarding(false)}
                className="relative z-10 game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center cursor-pointer shrink-0"
                title="Close"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5 game-undiamond" />
              </button>
            )}
          </div>

          {/* Inline Legal Document Viewer */}
          {legalView ? (
            <div className="flex flex-col h-[60vh] max-h-[460px]">
              <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 bg-card">
                <LegalDocument
                  document={
                    legalView === "tos" ? TERMS_OF_SERVICE : PRIVACY_POLICY
                  }
                  variant="compact"
                />
              </div>
              <div className="p-4 border-t border-border-strong bg-background p-halftone shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setLegalView(null);
                  }}
                  className="p-skew p-hard-press w-full h-9 bg-card hover:bg-accent border border-border-strong text-foreground text-[11.5px] font-black italic uppercase tracking-wider flex items-center justify-center cursor-pointer"
                >
                  <span className="p-unskew flex items-center gap-2">
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-5 sm:p-6 flex flex-col gap-4">
              <div>
                <h2 className="text-[22px] sm:text-[25px] font-black italic uppercase tracking-tight text-foreground leading-none">
                  Before You Start Trading
                </h2>
                <p className="text-[12.5px] text-muted-foreground mt-1.5 leading-relaxed">
                  Quick ground rules so everybody stays on the same page.
                </p>
              </div>

              {/* Ground Rules List */}
              <div className="bg-background/80 p-cut-sm border border-border-strong p-3.5 sm:p-4 flex flex-col gap-2.5 text-[12.5px] text-muted-foreground leading-relaxed">
                {TERMS_OF_SERVICE.summaryPoints.map((point, index) => (
                  <div
                    key={point.title}
                    className={
                      index > 0 ? "border-t border-border pt-2.5" : ""
                    }
                  >
                    <span className="text-foreground font-black italic uppercase tracking-wide text-[11.5px] block mb-0.5">
                      {String(index + 1).padStart(2, "0")} ·{" "}
                      {point.title.replace(/^\d+\.\s*/, "")}
                    </span>
                    <span>{point.description}</span>
                    {index === TERMS_OF_SERVICE.summaryPoints.length - 1 && (
                      <>
                        {" "}
                        Read the full{" "}
                        <button
                          type="button"
                          onClick={() => setLegalView("tos")}
                          className="text-foreground underline underline-offset-2 font-semibold hover:opacity-80 cursor-pointer"
                        >
                          {TERMS_OF_SERVICE.title}
                        </button>{" "}
                        and{" "}
                        <button
                          type="button"
                          onClick={() => setLegalView("pp")}
                          className="text-foreground underline underline-offset-2 font-semibold hover:opacity-80 cursor-pointer"
                        >
                          {PRIVACY_POLICY.title}
                        </button>{" "}
                        (v{LEGAL_VERSION}).
                      </>
                    )}
                  </div>
                ))}
              </div>

              {/* Optional Inline Theme Quick-Pick */}
              <div className="flex items-center justify-between gap-2 bg-popover/60 border border-border px-3 py-2 rounded-[2px]">
                <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                  Theme
                </span>
                <div className="flex items-center gap-1.5">
                  {THEME_OPTIONS.map((opt) => {
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setTheme(opt.id);
                        }}
                        className={`p-skew px-2.5 py-1 border text-[10.5px] font-black uppercase tracking-wider cursor-pointer transition-colors ${
                          active
                            ? "bg-foreground text-background border-foreground"
                            : "bg-card text-muted-foreground border-border-strong hover:text-foreground"
                        }`}
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-[1px] border shrink-0"
                            style={{
                              backgroundColor: opt.swatchBg,
                              borderColor: opt.swatchBorder,
                            }}
                          />
                          <span>{opt.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Consent Checkbox */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setHasConsented((prev) => !prev);
                }}
                aria-pressed={hasConsented}
                className={`w-full text-left flex items-center gap-3 p-3.5 p-cut-sm border-2 transition-colors cursor-pointer ${
                  hasConsented
                    ? "bg-foreground/10 border-foreground"
                    : "bg-popover/50 border-border-strong hover:border-foreground/60"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-[2px] flex items-center justify-center border-2 transition-colors shrink-0 ${
                    hasConsented
                      ? "bg-foreground border-foreground text-background"
                      : "bg-card border-border-strong"
                  }`}
                >
                  {hasConsented && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
                <span className="text-[12.5px] font-semibold text-foreground leading-snug">
                  I understand that values are community estimates and I agree
                  to the {TERMS_OF_SERVICE.title} and {PRIVACY_POLICY.title}.
                </span>
              </button>

              {/* Actions: Direct Enter + Optional Quick Tour */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!hasConsented}
                  onClick={() => {
                    if (!hasConsented) return;
                    handleFinishOnboarding(false);
                  }}
                  className="p-skew p-hard-press flex-1 h-10 px-5 bg-foreground text-background border-2 border-foreground disabled:opacity-35 disabled:pointer-events-none text-[12.5px] font-black italic uppercase tracking-wider flex items-center justify-center cursor-pointer p-hard-shadow-sm"
                >
                  <span className="p-unskew flex items-center gap-2">
                    <span>Open Value List</span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!hasConsented}
                  onClick={() => {
                    if (!hasConsented) return;
                    handleFinishOnboarding(true);
                  }}
                  className="p-skew p-hard-press h-10 px-3.5 bg-card hover:bg-accent text-foreground border border-border-strong disabled:opacity-35 disabled:pointer-events-none text-[11px] font-black italic uppercase tracking-wider flex items-center justify-center cursor-pointer shrink-0"
                >
                  <span className="p-unskew flex items-center gap-2">
                    <img
                      src={AQUA_AVATAR_URL}
                      alt=""
                      className="w-5 h-5 rounded-[2px] object-cover object-top border border-border-strong"
                    />
                    <span>Quick Tour</span>
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
