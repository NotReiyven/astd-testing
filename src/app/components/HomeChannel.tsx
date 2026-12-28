// ================================================
// FILE: src/app/components/HomeChannel.tsx
// ================================================

import React, { useState, useMemo, useEffect } from "react";
import { ExternalLink, ChevronRight, Check } from "lucide-react";
import {
  GiMeepleGroup,
  GiSpanner,
  GiSpellBook,
  GiMagicPortal,
  GiChatBubble,
  GiScrollUnfurled,
  GiTrophyCup,
  GiClockwork,
  GiCastle,
} from "react-icons/gi";
import { useUnits, useUnitSync, DEFAULT_CREDITS } from "../../context/UnitContext";
import { safeOpenExternal } from "../../store/useExternalLinkStore";
import { useLayoutStore } from "../../store/useLayoutStore";
import { useToastStore } from "../../store/useToastStore";
import { useShowDelay } from "../../hooks/useShowDelay";
import {
  getUnitAssetUrl,
  copyTextWithFallback,
  triggerHaptic,
} from "../../data/helpers";
import { StatusPill } from "./ui/StatusPill";
import { EmptyState } from "./ui/EmptyState";

const FIRE_ZIO_AVATAR = getUnitAssetUrl("firezio") || "";

function CreditBadge({ name, color }: { name: string; color: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    triggerHaptic("light");
    const ok = await copyTextWithFallback(name);
    if (ok) {
      setCopied(true);
      useToastStore
        .getState()
        .addToast(`Copied “${name}” to clipboard.`, "success", {
          dedupeKey: `copy-credit-${name}`,
        });
      setTimeout(() => setCopied(false), 1500);
    } else {
      useToastStore
        .getState()
        .addToast(`Could not copy automatically: ${name}`, "error");
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copy ${name} to clipboard`}
      aria-label={`Copy ${name} to clipboard`}
      className="game-skew bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 px-3 py-1.5 text-[12px] font-black italic uppercase tracking-wide shadow-sm transition-[background-color,border-color,transform] active:scale-95 flex items-center justify-center min-w-[60px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      style={{
        color: copied ? "#000000" : "inherit",
        backgroundColor: copied ? color : undefined,
        borderColor: copied ? color : undefined,
      }}
    >
      <span className="game-unskew flex items-center gap-1.5">
        {copied && <Check className="w-3.5 h-3.5" />}
        {name}
      </span>
    </button>
  );
}

export function HomeChannel({
  guideState,
}: {
  guideState?: { type: string | null; step: number };
}) {
  const [activeSection, setActiveSection] = useState<string>("info");
  const { changelog, credits } = useUnits();
  const { isLoading, isSyncing, isError, lastUpdatedAt, refetch } =
    useUnitSync();
  const showChangelogSkeleton = useShowDelay(isLoading);
  const globalCompactMode = useLayoutStore((s) => s.globalCompactMode);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const sections = ["info", "updates", "credits"];
    const scrollPos = e.currentTarget.scrollTop;

    for (const section of sections) {
      const el = document.getElementById(`section-${section}`);
      if (el && el.offsetTop <= scrollPos + 150) {
        setActiveSection(section);
      }
    }
  };

  const scrollTo = (id: string) => {
    const container = document.getElementById("home-content");
    const el = document.getElementById(`section-${id}`);
    if (container && el) {
      container.scrollTo({ top: el.offsetTop - 20, behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (guideState?.type === "developer") {
      setTimeout(() => scrollTo("credits"), 100);
    }
  }, [guideState]);

  const [secretClicks, setSecretClicks] = useState(0);
  const [secretUnlocked, setSecretUnlocked] = useState(false);
  const [secretQuoteIndex, setSecretQuoteIndex] = useState(0);

  const secretQuotes = [
    "Why is Cody fat asl",
    "The cult of Fire ZIO will never be forgotten...",
    "DENJI AND TOSHIRO ARE NEVER GETTING THEIR EVO",
    "Stop trying to impregnate the calculator Alu",
    "GRRs were duped stopped trying to trade so much for them",
  ];

  const handleSecretClick = () => {
    triggerHaptic("light");
    const next = secretClicks + 1;
    setSecretClicks(next);
    if (next >= 5) {
      setSecretUnlocked(true);
      setSecretQuoteIndex((prev) => (prev + 1) % secretQuotes.length);
      if (next === 5) {
        useToastStore
          .getState()
          .addToast("Secret archive transmission unlocked.", "info");
      }
    }
  };

  const parsedChangelog = useMemo(() => {
    if (!changelog || changelog.length === 0) return [];
    const blocks: { title: string; lines: string[] }[] = [];
    let currentBlock = { title: "Recent Changes", lines: [] as string[] };

    for (let i = 0; i < changelog.length; i++) {
      const clean = changelog[i].trim();
      if (!clean || clean.match(/^[-_]{3,}$/)) continue;
      const isHeader =
        i + 1 < changelog.length && changelog[i + 1].trim().match(/^[-_]{3,}$/);
      if (isHeader) {
        if (currentBlock.lines.length > 0) blocks.push({ ...currentBlock });
        currentBlock = { title: clean, lines: [] };
      } else {
        currentBlock.lines.push(clean);
      }
    }
    if (currentBlock.lines.length > 0) blocks.push(currentBlock);
    return blocks;
  }, [changelog]);

  const foundedBy = useMemo(() => {
    return credits?.foundedBy?.length ? credits.foundedBy : DEFAULT_CREDITS.foundedBy;
  }, [credits?.foundedBy]);

  const valueListTeam = useMemo(() => {
    return credits?.valueListTeam?.length ? credits.valueListTeam : DEFAULT_CREDITS.valueListTeam;
  }, [credits?.valueListTeam]);

  const qualityAssurance = useMemo(() => {
    return credits?.qualityAssurance?.length ? credits.qualityAssurance : DEFAULT_CREDITS.qualityAssurance;
  }, [credits?.qualityAssurance]);

  const exStaffList = useMemo(() => {
    return credits?.exStaff?.length ? credits.exStaff : DEFAULT_CREDITS.exStaff;
  }, [credits?.exStaff]);

  const creditsBottomImage = getUnitAssetUrl("all-star") || "";
  const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
  const syncState = isOffline
    ? "offline"
    : isError
    ? "error"
    : isSyncing
    ? "syncing"
    : "synced";

  return (
    <div className="flex-1 w-full h-full font-sans relative overflow-hidden flex flex-col bg-background">
      <div className="flex flex-col lg:flex-row gap-6 p-4 md:p-6 max-w-6xl mx-auto w-full h-full overflow-hidden">
        {/* Inner Nav now hides on lg (1024px) screens to make room for calculator overlay */}
        <nav
          aria-label="Home sections"
          className="hidden lg:flex flex-col w-56 shrink-0 sticky top-0 self-start z-10 game-chamfer border-2 border-border bg-card p-4 shadow-sm"
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b-2 border-border text-foreground">
            <div className="flex items-center gap-2.5">
              <GiCastle className="w-5 h-5 text-primary" />
              <h2 className="text-[14px] font-black italic uppercase tracking-wider">
                Welcome
              </h2>
            </div>
            <button
              type="button"
              aria-label="Activate secret portal"
              onClick={handleSecretClick}
              className="text-muted-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary p-1 cursor-pointer"
            >
              <GiMagicPortal className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {[
              { id: "info", label: "General Info" },
              { id: "updates", label: "Patch Notes" },
              { id: "credits", label: "Credits" },
            ].map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className={`game-skew ${active ? "game-sheen" : ""} text-left px-3.5 py-2 border-2 text-[12px] font-black italic uppercase tracking-wider transition-colors focus-visible:outline-none flex items-center cursor-pointer ${
                    active
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-popover/60 border-border text-muted-foreground hover:text-foreground hover:border-primary/50"
                  }`}
                >
                  <span className="game-unskew block">{item.label}</span>
                </button>
              );
            })}
          </div>

          {secretUnlocked && (
            <div
              role="status"
              aria-live="polite"
              className="mt-5 bg-popover/80 border-2 border-[#FAA61A]/60 game-chamfer-sm p-3 text-[11px] font-mono shadow-sm"
            >
              <div className="text-[#FAA61A] font-black mb-1">&gt; SYSTEM MESSAGE</div>
              <div className="text-muted-foreground">
                {secretQuotes[secretQuoteIndex]}
              </div>
              <button
                type="button"
                onClick={() => setSecretUnlocked(false)}
                className="mt-2 text-primary font-bold hover:underline cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </nav>

        {/* Added min-w-0 to prevent flexbox from crushing text elements */}
        <div
          id="home-content"
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto custom-scrollbar pr-1 md:pr-2 pb-16 flex flex-col gap-8 z-10 min-w-0"
        >
          <div className="game-chamfer border-2 border-border bg-card overflow-hidden shadow-md shrink-0">
            <div className="game-header-bar relative overflow-hidden px-5 py-3.5 border-b-2 border-border flex flex-wrap items-center justify-between gap-3">
              <div className="absolute inset-0 game-halftone pointer-events-none opacity-40" />
              <h1
                className={`relative z-10 ${
                  globalCompactMode
                    ? "text-lg md:text-xl"
                    : "text-xl md:text-2xl"
                } font-black italic uppercase tracking-wider text-white game-text-outline`}
              >
                ASTD Value List
              </h1>
              <div className="relative z-10">
                <StatusPill
                  state={syncState}
                  lastUpdatedAt={lastUpdatedAt}
                  nextStepHint={"Auto-syncs every 5\u00A0min"}
                  onRetry={refetch}
                />
              </div>
            </div>
            <div className="px-5 py-3 bg-popover/40">
              <p className="text-[13.5px] text-muted-foreground leading-relaxed font-medium">
                Live market estimates from community trades. Check tags and momentum before accepting offers.
              </p>
            </div>
          </div>

          <section id="section-info" className="flex flex-col gap-5 pt-1">
            <div className="flex items-center gap-2.5 border-b-2 border-border pb-2.5">
              <GiScrollUnfurled className="w-5 h-5 text-primary" />
              <h2 className="text-[18px] font-black italic uppercase tracking-wider text-foreground">
                General Info
              </h2>
            </div>

            <div
              className={`bg-card border-2 border-border border-l-[4px] border-l-primary game-chamfer-sm flex items-start shadow-sm ${
                globalCompactMode ? "p-3 gap-3" : "p-4 md:p-5 gap-4"
              }`}
            >
              <img
                src={FIRE_ZIO_AVATAR}
                className={`${
                  globalCompactMode ? "w-8 h-8" : "w-11 h-11"
                } game-chamfer-sm object-cover shrink-0 border-2 border-border`}
                alt="Fire Zio"
              />
              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-black italic text-foreground uppercase tracking-widest">
                  Fire Zio’s Briefing
                </span>
                <p className="text-muted-foreground text-[13.5px] leading-relaxed italic">
                  “Read the info before asking stupid questions in chat. Yes,
                  values are estimates based on community trades. No, we aren’t
                  psychic. Use your brain. Verify trades before wrongly assuming
                  a unit’s status.”
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="group bg-card border-2 border-border game-chamfer p-5 flex flex-col h-full shadow-sm hover:border-primary/50 transition-colors duration-200">
                <h3 className="flex items-center gap-2 text-[14px] font-black italic uppercase tracking-wider text-foreground mb-2.5">
                  <GiScrollUnfurled className="w-4 h-4 text-primary group-hover:scale-110 transition-transform duration-300" />{" "}
                  Live Data Sync
                </h3>
                <p className="text-[13px] leading-relaxed text-muted-foreground flex-1 font-medium">
                  Pulls directly from the official ASTD spreadsheet and refreshes every 5&nbsp;minutes automatically.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    safeOpenExternal(
                      "https://docs.google.com/spreadsheets/d/1Z20NUscF9Id2Sss-osT-Xq06gz9ooikt6Kjtianeg0I/edit?gid=163005933#gid=163005933"
                    )
                  }
                  className="game-skew game-sheen mt-4 bg-primary hover:brightness-110 text-primary-foreground px-4 py-2 text-[12px] font-black italic uppercase tracking-wider transition-[filter,transform] flex items-center justify-center gap-2 border-2 border-white/25 cursor-pointer active:scale-[0.98]"
                >
                  <span className="game-unskew flex items-center gap-2">
                    Open Official Spreadsheet <ExternalLink className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>

              <div className="group bg-card border-2 border-border game-chamfer p-5 flex flex-col h-full shadow-sm hover:border-primary/50 transition-colors duration-200">
                <h3 className="flex items-center gap-2 text-[14px] font-black italic uppercase tracking-wider text-foreground mb-2.5">
                  <GiChatBubble className="w-4 h-4 text-primary group-hover:scale-110 transition-transform duration-300" />{" "}
                  Community & Feedback
                </h3>
                <p className="text-[13px] leading-relaxed text-muted-foreground flex-1 font-medium">
                  Spotted a bad value or scam? Join the Discord and talk to the team directly, or submit a report.
                </p>
                <div className="flex flex-col gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() =>
                      safeOpenExternal("https://discord.gg/Q7JTvPUEM")
                    }
                    className="game-skew game-sheen bg-[#5865F2] hover:brightness-110 text-white border-2 border-white/25 px-4 py-2 text-[12px] font-black italic uppercase tracking-wider transition-[filter,transform] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                  >
                    <span className="game-unskew flex items-center gap-2">
                      Join Discord Server <ExternalLink className="w-3.5 h-3.5" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      safeOpenExternal(
                        "https://docs.google.com/forms/d/e/1FAIpQLSeUAAvBHod23it13WYD8XK61K2C-BFCWJ8tGwJxA7c0sCCVvA/viewform"
                      )
                    }
                    className="game-skew bg-popover/80 hover:bg-muted hover:border-primary/50 text-foreground border-2 border-border px-4 py-2 text-[12px] font-black italic uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                  >
                    <span className="game-unskew flex items-center gap-2">
                      Submit Feedback Form <ExternalLink className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section id="section-updates" className="flex flex-col gap-5 pt-1">
            <div className="flex items-center gap-2.5 border-b-2 border-border pb-2.5">
              <GiClockwork className="w-5 h-5 text-primary" />
              <h2 className="text-[18px] font-black italic uppercase tracking-wider text-foreground">
                Patch Notes
              </h2>
            </div>

            {showChangelogSkeleton ? (
              <div className="flex flex-col gap-4 animate-pulse">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="bg-card border-2 border-border game-chamfer-sm overflow-hidden shadow-sm"
                  >
                    <div className="bg-muted px-4 py-3 border-b-2 border-border h-11" />
                    <div className="p-4 flex flex-col gap-2.5">
                      <div className="h-4 bg-muted w-3/4" />
                      <div className="h-4 bg-muted w-2/3" />
                      <div className="h-4 bg-muted w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : parsedChangelog.length === 0 ? (
              <EmptyState
                title="No Patch Notes Logged"
                description="No recent changelog entries were returned from the spreadsheet."
                action={{
                  label: "Refresh Sync",
                  onClick: () => {
                    void refetch();
                  },
                }}
                secondaryAction={{
                  label: "Open Spreadsheet",
                  onClick: () =>
                    safeOpenExternal(
                      "https://docs.google.com/spreadsheets/d/1Z20NUscF9Id2Sss-osT-Xq06gz9ooikt6Kjtianeg0I/edit?gid=163005933#gid=163005933"
                    ),
                }}
              />
            ) : (
              <div className="flex flex-col gap-4">
                {parsedChangelog.map((block, idx) => (
                  <div
                    key={idx}
                    className="bg-card border-2 border-border game-chamfer-sm overflow-hidden shadow-sm"
                  >
                    <div className="bg-popover/70 px-4 py-2.5 border-b-2 border-border flex items-center gap-2">
                      {block.title.toLowerCase().includes("fix") ? (
                        <GiSpanner className="w-4 h-4 text-primary" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-primary" />
                      )}
                      <h3 className="font-black italic uppercase tracking-wide text-foreground text-[13.5px]">
                        {block.title}
                      </h3>
                    </div>
                    <div className="p-4">
                      <ul className="flex flex-col gap-2">
                        {block.lines.map((line, lIdx) => (
                          <li
                            key={lIdx}
                            className="flex gap-3 items-start text-[13px]"
                          >
                            <span className="text-primary font-black">•</span>
                            <span className="text-muted-foreground leading-relaxed font-medium">
                              {line.replace(/^-*\s*/, "")}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section id="section-credits" className="flex flex-col gap-5 pt-1">
            <div className="flex items-center gap-2.5 border-b-2 border-border pb-2.5">
              <GiTrophyCup className="w-5 h-5 text-primary" />
              <h2 className="text-[18px] font-black italic uppercase tracking-wider text-foreground">
                Credits & Contributors
              </h2>
            </div>

            <div className={`bg-card border-2 game-chamfer flex flex-col sm:flex-row items-center sm:items-start p-5 md:p-6 gap-5 shadow-sm transition-colors ${guideState?.type === "developer" ? "border-primary" : "border-border"}`}>
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 game-chamfer-sm border-2 border-border overflow-hidden shrink-0 bg-muted">
                <img src={getUnitAssetUrl("reiyven") || ""} alt="Reiyven" draggable={false} className="w-full h-full object-cover" />
              </div>
              <div className="flex flex-col items-center sm:items-start text-center sm:text-left flex-1">
                <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2.5 mb-1.5">
                  <h4 className="text-[20px] font-black italic uppercase text-foreground tracking-tight">Reiyven</h4>
                  <span className="game-skew game-sheen bg-[#5865F2] text-white text-[10.5px] font-black italic uppercase tracking-wider px-2.5 py-0.5 border-2 border-white/25 flex items-center gap-1.5 shadow-xs">
                    <span className="game-unskew flex items-center gap-1.5 game-text-outline">
                      <GiSpellBook className="w-3.5 h-3.5" /> Lead Web Developer
                    </span>
                  </span>
                </div>
                <p className="text-[11.5px] font-bold text-muted-foreground mb-3 uppercase tracking-wide">Raven • 3rd Year BSCS @ PHILIPPINES</p>
                <p className="text-[13px] text-muted-foreground font-medium leading-relaxed max-w-2xl bg-popover/60 p-3 game-chamfer-sm border-2 border-border">
                  Lead developer of the ASTD Value List web platform. Built the layout, parsing engine, and trading tools for the community.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-card border-2 border-border game-chamfer p-5 shadow-sm">
                <h3 className="text-[12px] font-black italic text-muted-foreground uppercase tracking-wider mb-3">List Founded By</h3>
                <div className="flex flex-wrap gap-2">
                  {foundedBy.map((n) => (
                    <CreditBadge key={n} name={n} color="#ededed" />
                  ))}
                </div>
              </div>
              <div className="bg-card border-2 border-border game-chamfer p-5 shadow-sm">
                <h3 className="text-[12px] font-black italic text-muted-foreground uppercase tracking-wider mb-3">Value List Team</h3>
                <div className="flex flex-wrap gap-2">
                  {valueListTeam.map((n) => (
                    <CreditBadge key={n} name={n} color="#ededed" />
                  ))}
                </div>
              </div>
            </div>

            {qualityAssurance.length > 0 && (
              <div className="bg-card border-2 border-border game-chamfer p-5 shadow-sm">
                <h3 className="text-[12px] font-black italic text-muted-foreground uppercase tracking-wider mb-3">Quality Assurance</h3>
                <div className="flex flex-wrap gap-2">
                  {qualityAssurance.map((n) => (
                    <CreditBadge key={n} name={n} color="#22c55e" />
                  ))}
                </div>
              </div>
            )}

            <div className="bg-card border-2 border-border game-chamfer p-5 shadow-sm">
              <h3 className="flex items-center gap-2 text-[12px] font-black italic text-muted-foreground uppercase tracking-wider mb-3">
                <GiMeepleGroup className="w-4 h-4" /> Ex-Staff Contributors
              </h3>
              <div className="flex flex-wrap gap-2 opacity-85 hover:opacity-100 transition-opacity">
                {exStaffList.map((n) => (
                  <CreditBadge key={n} name={n} color="#52525b" />
                ))}
              </div>
            </div>

            {!globalCompactMode && (
              <div className="mt-2 game-chamfer border-2 border-border bg-card overflow-hidden shadow-sm">
                <img
                  src={creditsBottomImage}
                  alt="ASTD Value List"
                  draggable={false}
                  width={800}
                  height={400}
                  className="w-full h-auto aspect-[2/1] object-contain block opacity-90 hover:opacity-100 transition-opacity"
                  loading="lazy"
                />
              </div>
            )}
          </section>

        </div>
      </div>
    </div>
  );
}


