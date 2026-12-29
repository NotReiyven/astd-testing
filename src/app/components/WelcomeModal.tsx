import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  useLayoutStore,
  ThemeMode,
  BootChannel,
} from "../../store/useLayoutStore";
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
import { BRANDING } from "../../data/constants";

const AQUA_AVATAR_URL = BRANDING.GUIDE_AVATAR;

const IconCheck = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
  </svg>
);

const IconArrowRight = ({
  className = "w-4 h-4",
}: {
  className?: string;
}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 8H13M9 4L13 8L9 12" />
  </svg>
);

const IconArrowLeft = ({
  className = "w-4 h-4",
}: {
  className?: string;
}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M13 8H3M7 4L3 8L7 12" />
  </svg>
);

const IconClose = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 4L12 12M12 4L4 12" />
  </svg>
);

const THEME_DETAILS: {
  id: ThemeMode;
  label: string;
  shortDesc: string;
  whatChanges: string;
  previewBg: string;
  previewCard: string;
  previewBorder: string;
  previewText: string;
  previewMuted: string;
}[] = [
  {
    id: "dark",
    label: "Deep Dark",
    shortDesc: "Monochrome default",
    whatChanges:
      "Pure black and white surfaces with neutral borders and high-contrast typography.",
    previewBg: "#000000",
    previewCard: "#0a0a0a",
    previewBorder: "#262626",
    previewText: "#ededed",
    previewMuted: "#a1a1a1",
  },
  {
    id: "discord",
    label: "Discord",
    shortDesc: "Classic gray",
    whatChanges:
      "Familiar Discord-inspired slate gray surfaces with blurple accents.",
    previewBg: "#1e1f22",
    previewCard: "#2b2d31",
    previewBorder: "#383a40",
    previewText: "#f2f3f5",
    previewMuted: "#b5bac1",
  },
  {
    id: "light",
    label: "Crisp Light",
    shortDesc: "Daylight",
    whatChanges:
      "Clean light workspace with high-contrast dark text for bright environments.",
    previewBg: "#f4f6f9",
    previewCard: "#ffffff",
    previewBorder: "#dde1e8",
    previewText: "#111318",
    previewMuted: "#5c6370",
  },
];

const BOOT_CHANNELS: {
  id: BootChannel;
  label: string;
  shortDesc: string;
  whatChanges: string;
}[] = [
  {
    id: "value-list",
    label: "Value List",
    shortDesc: "Unit prices & tags",
    whatChanges:
      "Opens straight to the unit database so you can search prices, demand, and status tags right away.",
  },
  {
    id: "trading-ads",
    label: "Trading Ads",
    shortDesc: "Community trade board",
    whatChanges:
      "Opens to live trade posts from other players where you can browse deals or post your own offer.",
  },
  {
    id: "home",
    label: "Home",
    shortDesc: "Update logs & news",
    whatChanges:
      "Opens to the latest value changes, announcements, and community notices first.",
  },
  {
    id: "last-used",
    label: "Last Used",
    shortDesc: "Remember my tab",
    whatChanges:
      "Automatically reopens whichever page you were looking at the last time you visited.",
  },
];

export function WelcomeModal() {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [step, setStep] = useState<"legal" | "personalization" | "crossroads">(
    "legal"
  );
  const [legalView, setLegalView] = useState<"tos" | "pp" | null>(null);
  const [hasConsented, setHasConsented] = useState(false);
  const [aquaReply, setAquaReply] = useState<"default" | "praise" | "tease">(
    "default"
  );

  const navigate = useNavigate();

  const {
    theme,
    setTheme,
    globalCompactMode,
    setGlobalCompactMode,
    bootChannel,
    setBootChannel,
  } = useLayoutStore();

  useEffect(() => {
    const handleOpen = () => {
      setIsVisible(true);
      setStep("legal");
      setLegalView(null);
      setAquaReply("default");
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

  const handleFinishOnboarding = (startTutorial: boolean) => {
    triggerHaptic("success");
    
    // Only persist acceptance if the user actually checked the box.
    // If they just closed the modal, we don't want to falsely track consent.
    if (hasConsented) {
      localStorage.setItem(WELCOME_ACK_STORAGE_KEY, "true");
      localStorage.setItem(WELCOME_VERSION_STORAGE_KEY, LEGAL_VERSION);
      localStorage.setItem("astd_welcome_completed", "true");
    }

    // NOTE: We deliberately do NOT set `astd_cookie_consent` here.
    // The CookieBanner handles consent separately (and Google Consent Mode v2 defaults to denied).

    setIsVisible(false);
    document.body.style.overflow = "auto";
    window.dispatchEvent(new Event("welcome-closed"));

    if (startTutorial) {
      window.dispatchEvent(new CustomEvent("start-guest-tour"));
    } else if (bootChannel !== "last-used") {
      navigate(`/${bootChannel}`);
    }
  };

  useEffect(() => {
    if (!isVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleFinishOnboarding(false);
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
  }, [isVisible, bootChannel]);

  if (!isVisible) return null;

  const activeThemeInfo =
    THEME_DETAILS.find((t) => t.id === theme) || THEME_DETAILS[0];
  const activeBootInfo =
    BOOT_CHANNELS.find((b) => b.id === bootChannel) || BOOT_CHANNELS[0];

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/75 backdrop-blur-[2px] select-none font-sans overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to ASTD Value List"
    >
      <div className="bg-card w-full max-w-[560px] rounded-[12px] flex flex-col border border-border-strong shadow-2xl overflow-hidden my-auto animate-popover-in">
        {/* Header Bar */}
        <div className="bg-popover/80 px-5 py-3 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            <span className="text-[12px] font-semibold text-foreground">
              {legalView === "tos" && TERMS_OF_SERVICE.title}
              {legalView === "pp" && PRIVACY_POLICY.title}
              {!legalView && step === "legal" && "Step 1 of 3 · Ground rules"}
              {!legalView &&
                step === "personalization" &&
                "Step 2 of 3 · Workspace setup"}
              {!legalView &&
                step === "crossroads" &&
                "Step 3 of 3 · Quick tour"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {!legalView && (
              <span className="px-2 py-0.5 rounded-[4px] bg-secondary border border-border text-[11px] font-mono font-semibold text-muted-foreground tabular-nums">
                {step === "legal"
                  ? "1/3"
                  : step === "personalization"
                  ? "2/3"
                  : "3/3"}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleFinishOnboarding(false)}
              className="w-7 h-7 rounded-[6px] flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              title="Close setup"
              aria-label="Close setup"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* INLINE LEGAL VIEWER */}
        {legalView && (
          <div className="flex flex-col h-[60vh] max-h-[480px]">
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-card">
              <LegalDocument
                document={
                  legalView === "tos" ? TERMS_OF_SERVICE : PRIVACY_POLICY
                }
                variant="compact"
              />
            </div>
            <div className="p-4 border-t border-border bg-popover/70 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setLegalView(null);
                }}
                className="w-full h-9 rounded-[6px] bg-secondary hover:bg-accent border border-border text-foreground text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <IconArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>
          </div>
        )}

        {/* STEP 1: GROUND RULES */}
        {!legalView && step === "legal" && (
          <div className="p-5 md:p-6 flex flex-col gap-4">
            <div>
              <h2 className="font-display text-[24px] md:text-[26px] text-foreground tracking-wide leading-tight">
                Welcome to ASTD Value List
              </h2>
              <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
                Keep these three rules in mind before trading:
              </p>
            </div>

            <div className="bg-popover/60 rounded-[8px] p-4 border border-border flex flex-col gap-3 text-[12.5px] text-muted-foreground leading-relaxed">
              {TERMS_OF_SERVICE.summaryPoints.map((point, index) => (
                <div
                  key={point.title}
                  className={index > 0 ? "border-t border-border pt-2.5" : ""}
                >
                  <span className="text-foreground font-semibold text-[12.5px] block mb-0.5">
                    {point.title}
                  </span>
                  {point.description}
                  {index === TERMS_OF_SERVICE.summaryPoints.length - 1 && (
                    <>
                      {" "}
                      Read our{" "}
                      <button
                        type="button"
                        onClick={() => setLegalView("tos")}
                        className="text-primary hover:underline font-medium cursor-pointer"
                      >
                        {TERMS_OF_SERVICE.title}
                      </button>{" "}
                      and{" "}
                      <button
                        type="button"
                        onClick={() => setLegalView("pp")}
                        className="text-primary hover:underline font-medium cursor-pointer"
                      >
                        {PRIVACY_POLICY.title}
                      </button>{" "}
                      (v{LEGAL_VERSION}).
                    </>
                  )}
                </div>
              ))}
            </div>

            {/* Consent Checkbox */}
            <label
              onClick={() => {
                triggerHaptic("light");
                setHasConsented(!hasConsented);
              }}
              className={`flex items-center gap-3 p-3.5 rounded-[8px] border transition-colors cursor-pointer ${
                hasConsented
                  ? "bg-primary/10 border-primary/50"
                  : "bg-popover/60 border-border hover:border-border-strong"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-[5px] flex items-center justify-center border transition-colors shrink-0 ${
                  hasConsented
                    ? "bg-primary border-primary text-primary-foreground"
                    : "bg-card border-border-strong"
                }`}
              >
                {hasConsented && <IconCheck className="w-3.5 h-3.5" />}
              </div>
              <span className="text-[12.5px] font-medium text-foreground leading-snug">
                I understand that values are community estimates and I agree to
                the {TERMS_OF_SERVICE.title} and {PRIVACY_POLICY.title}.
              </span>
            </label>

            <button
              type="button"
              onClick={() => {
                if (!hasConsented) return;
                triggerHaptic("light");
                setStep("personalization");
              }}
              disabled={!hasConsented}
              className="w-full h-10 rounded-[6px] bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none text-[13px] font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <span>Continue to setup</span>
              <IconArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 2: INTERFACE SETUP */}
        {!legalView && step === "personalization" && (
          <div className="p-5 md:p-6 flex flex-col gap-4 max-h-[82vh] overflow-y-auto custom-scrollbar">
            <div>
              <h2 className="text-[19px] md:text-[21px] font-semibold text-foreground tracking-tight">
                Customize workspace
              </h2>
              <p className="text-[12.5px] text-muted-foreground mt-0.5 leading-relaxed">
                Pick your color theme, startup page, and interface density. Editable anytime in Profile.
              </p>
            </div>

            {/* LIVE PREVIEW */}
            <div className="rounded-[8px] border border-border overflow-hidden shrink-0">
              <div className="px-3.5 py-2 bg-popover/80 border-b border-border flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Preview · {activeThemeInfo.label} ·{" "}
                  {globalCompactMode ? "Compact" : "Standard"}
                </span>
                <span className="text-[11px] font-medium text-primary">
                  Starts: {activeBootInfo.label}
                </span>
              </div>

              <div
                style={{
                  backgroundColor: activeThemeInfo.previewBg,
                  color: activeThemeInfo.previewText,
                }}
                className="transition-colors"
              >
                {/* Mini window chrome */}
                <div
                  style={{ borderColor: activeThemeInfo.previewBorder }}
                  className="flex items-center justify-between px-3 py-1.5 border-b text-[10px] font-mono"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-foreground/20" />
                    <span className="w-2 h-2 rounded-full bg-foreground/20" />
                    <span className="w-2 h-2 rounded-full bg-foreground/20" />
                  </div>
                  <span style={{ color: activeThemeInfo.previewMuted }}>
                    /{bootChannel === "last-used" ? "value-list" : bootChannel}
                  </span>
                </div>

                {/* Mini workspace grid */}
                <div className="flex items-stretch">
                  <div
                    style={{ borderColor: activeThemeInfo.previewBorder }}
                    className="hidden sm:flex flex-col gap-1.5 p-2.5 w-20 border-r shrink-0"
                  >
                    <div className="h-2 rounded-[2px] bg-foreground/20 w-full" />
                    <div className="h-2 rounded-[2px] bg-foreground/10 w-3/4" />
                    <div className="h-2 rounded-[2px] bg-foreground/10 w-5/6" />
                    <div className="h-2 rounded-[2px] bg-foreground/10 w-2/3" />
                  </div>

                  <div className="flex-1 p-3">
                    <div
                      style={{
                        backgroundColor: activeThemeInfo.previewCard,
                        borderColor: activeThemeInfo.previewBorder,
                      }}
                      className={`rounded-[7px] border flex items-center justify-between transition-colors ${
                        globalCompactMode ? "px-2.5 py-1.5" : "px-3.5 py-2.5"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`rounded-[5px] bg-primary text-primary-foreground font-mono font-bold flex items-center justify-center shrink-0 ${
                            globalCompactMode
                              ? "w-7 h-7 text-[10px]"
                              : "w-9 h-9 text-[12px]"
                          }`}
                        >
                          S
                        </div>
                        <div className="min-w-0">
                          <div
                            className={`font-semibold truncate ${
                              globalCompactMode ? "text-[12.5px]" : "text-[14px]"
                            }`}
                          >
                            Fire Zio
                          </div>
                          <div
                            style={{ color: activeThemeInfo.previewMuted }}
                            className="text-[11px] truncate font-sans"
                          >
                            {globalCompactMode
                              ? "Compact row spacing"
                              : "Standard card spacing"}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-3">
                        <div
                          className={`font-mono font-semibold text-success tabular-nums ${
                            globalCompactMode ? "text-[12.5px]" : "text-[14px]"
                          }`}
                        >
                          2,450
                        </div>
                        <span className="inline-flex items-center rounded-[3px] text-[9.5px] font-mono font-semibold uppercase px-1.5 py-[1px] bg-success/15 text-success border border-success/30 mt-0.5">
                          Rising
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Theme Selector */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-mono uppercase tracking-wider text-muted-foreground">
                  Color Theme
                </span>
                <span className="text-[11.5px] font-medium text-foreground">
                  {activeThemeInfo.label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {THEME_DETAILS.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setTheme(t.id);
                      }}
                      className={`p-2 rounded-[8px] border text-left flex flex-col gap-2 transition-colors cursor-pointer ${
                        active
                          ? "bg-accent border-foreground"
                          : "bg-popover/50 border-border hover:border-border-strong"
                      }`}
                    >
                      <div
                        className="w-full h-9 rounded-[5px] border flex items-end p-1.5 gap-1 overflow-hidden"
                        style={{
                          backgroundColor: t.previewBg,
                          borderColor: t.previewBorder,
                        }}
                      >
                        <div
                          className="h-full w-4 rounded-[2px]"
                          style={{ backgroundColor: t.previewCard }}
                        />
                        <div
                          className="flex-1 h-4 rounded-[2px]"
                          style={{ backgroundColor: t.previewCard }}
                        />
                      </div>
                      <div className="flex flex-col px-0.5">
                        <span className="text-[12px] font-semibold text-foreground leading-tight">
                          {t.label}
                        </span>
                        <span className="text-[10.5px] text-muted-foreground mt-0.5">
                          {t.shortDesc}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start On Channel */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-mono uppercase tracking-wider text-muted-foreground">
                  Startup Page
                </span>
                <span className="text-[11.5px] font-medium text-foreground">
                  {activeBootInfo.label}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BOOT_CHANNELS.map((b) => {
                  const active = bootChannel === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setBootChannel(b.id);
                      }}
                      className={`p-2.5 rounded-[8px] border text-left flex flex-col transition-colors cursor-pointer ${
                        active
                          ? "bg-accent border-foreground"
                          : "bg-popover/50 border-border hover:border-border-strong"
                      }`}
                    >
                      <span className="text-[12.5px] font-semibold text-foreground leading-tight">
                        {b.label}
                      </span>
                      <span className="text-[11px] text-muted-foreground mt-0.5">
                        {b.shortDesc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("medium");
                setGlobalCompactMode(!globalCompactMode);
              }}
              className={`flex items-center justify-between p-3 rounded-[8px] border text-left transition-colors cursor-pointer ${
                globalCompactMode
                  ? "bg-accent border-foreground"
                  : "bg-popover/50 border-border hover:border-border-strong"
              }`}
            >
              <div className="flex flex-col pr-3">
                <span className="text-[12.5px] font-semibold text-foreground">
                  Compact density
                </span>
                <span className="text-[11.5px] text-muted-foreground leading-snug mt-0.5">
                  {globalCompactMode
                    ? "Tighter spacing to fit more units on screen."
                    : "Standard spacing across panels and cards."}
                </span>
              </div>
              <div
                className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                  globalCompactMode
                    ? "bg-primary justify-end"
                    : "bg-muted border border-border-strong justify-start"
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full transition-transform ${
                    globalCompactMode
                      ? "bg-primary-foreground"
                      : "bg-foreground/70"
                  }`}
                />
              </div>
            </button>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep("legal")}
                className="px-4 h-9 rounded-[6px] bg-secondary hover:bg-accent border border-border text-foreground text-[13px] font-semibold cursor-pointer transition-colors"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setStep("crossroads");
                }}
                className="flex-1 h-9 rounded-[6px] bg-primary text-primary-foreground hover:bg-primary/90 text-[13px] font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <span>Confirm setup</span>
                <IconArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: AQUA OPT-IN */}
        {!legalView && step === "crossroads" && (
          <div className="p-5 md:p-6 flex flex-col gap-5">
            <div className="flex items-start gap-4 bg-popover/60 p-4 rounded-[10px] border border-border">
              <img
                src={AQUA_AVATAR_URL}
                alt="Goddess Aqua"
                className="w-14 h-14 rounded-[8px] border border-border object-cover object-top shrink-0 bg-muted shadow-xs"
              />
              <div className="flex flex-col flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[14.5px] font-semibold text-foreground">
                    Goddess Aqua
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-popover text-muted-foreground border border-border leading-none">
                    Guide
                  </span>
                </div>

                {aquaReply === "default" && (
                  <p className="text-[13px] text-foreground/90 mt-2 leading-relaxed">
                    &ldquo;Hey! Look who finally finished setting up their
                    screen! Listen up, shut-in NEET: before you go trading your
                    best units for magic cabbages like Kazuma, do you want my
                    divine guidance on how this site works, or are you going to
                    arrogantly wing it?&rdquo;
                  </p>
                )}

                {aquaReply === "praise" && (
                  <p className="text-[13px] text-foreground/90 mt-2 leading-relaxed">
                    &ldquo;Hehehe, say it louder! Finally someone around here
                    shows proper respect for the Goddess of Water! Stick with me
                    and you&apos;ll never fall for an inflated trap unit again.
                    Come on, let&apos;s start the tour!&rdquo;
                  </p>
                )}

                {aquaReply === "tease" && (
                  <p className="text-[13px] text-foreground/90 mt-2 leading-relaxed">
                    &ldquo;WAAAAAH! Who told you my Intelligence stat is low?!
                    Did Kazuma spread rumors about me again?! I&apos;ll have you
                    know I am an elite Archpriest! If you skip my tour and get
                    scammed in five minutes, don&apos;t come crying to me!&rdquo;
                  </p>
                )}

                {/* Quick banter replies */}
                <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setAquaReply("praise");
                    }}
                    className={`px-2.5 py-1 rounded-[5px] text-[11.5px] font-medium border transition-colors cursor-pointer ${
                      aquaReply === "praise"
                        ? "bg-primary/12 border-primary/50 text-foreground"
                        : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-border-strong"
                    }`}
                  >
                    &ldquo;Praise Lady Aqua! Lead the way!&rdquo;
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setAquaReply("tease");
                    }}
                    className={`px-2.5 py-1 rounded-[5px] text-[11.5px] font-medium border transition-colors cursor-pointer ${
                      aquaReply === "tease"
                        ? "bg-destructive/12 border-destructive/50 text-foreground"
                        : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-border-strong"
                    }`}
                  >
                    &ldquo;Wait, aren&apos;t you the useless goddess?&rdquo;
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => handleFinishOnboarding(true)}
                className="w-full h-10 px-4 rounded-[6px] bg-primary text-primary-foreground hover:bg-primary/90 text-[13px] font-semibold transition-colors flex items-center justify-between cursor-pointer shadow-xs group"
              >
                <span>Show me around (Quick tour)</span>
                <IconArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep("personalization")}
                  className="px-4 h-9 rounded-[6px] bg-secondary hover:bg-accent text-foreground border border-border text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => handleFinishOnboarding(false)}
                  className="flex-1 h-9 px-4 rounded-[6px] bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground border border-border text-[13px] font-semibold transition-colors flex items-center justify-center cursor-pointer"
                >
                  Skip to app
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}