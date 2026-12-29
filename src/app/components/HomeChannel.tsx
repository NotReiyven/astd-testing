// ================================================
// FILE: src/app/components/HomeChannel.tsx
// ================================================

import React, { useState, useMemo, useEffect } from "react";
import { ExternalLink, ChevronRight, Check, Copy, Search } from "lucide-react";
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

function getCreditInitials(name: string): string {
  const cleaned = name.replace(/^[^a-zA-Z0-9]+/, "").trim();
  if (!cleaned) return name.slice(0, 2).toUpperCase();
  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function useCopyCredit(name: string) {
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

  return { copied, handleCopy };
}

function CreditCard({
  name,
  monogramSolid = false,
  roleHint,
}: {
  name: string;
  monogramSolid?: boolean;
  roleHint?: string;
}) {
  const { copied, handleCopy } = useCopyCredit(name);

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copy ${name} to clipboard`}
      aria-label={`Copy ${name} to clipboard`}
      className={`group flex items-center gap-2.5 w-full px-3 py-2.5 rounded-[7px] border text-left transition-colors active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        copied
          ? "bg-foreground text-background border-foreground"
          : "bg-popover/50 border-border hover:bg-accent/70 hover:border-border-strong text-foreground"
      }`}
    >
      <span
        aria-hidden="true"
        className={`w-7 h-7 rounded-[5px] flex items-center justify-center font-mono text-[10px] font-bold tracking-tight shrink-0 transition-colors ${
          copied
            ? "bg-background text-foreground"
            : monogramSolid
            ? "bg-foreground text-background"
            : "bg-card border border-border text-muted-foreground group-hover:text-foreground group-hover:border-border-strong"
        }`}
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : getCreditInitials(name)}
      </span>
      <span className="flex flex-col min-w-0 flex-1">
        <span className="text-[12.5px] font-semibold tracking-tight truncate leading-tight">
          {name}
        </span>
        {roleHint && (
          <span
            className={`text-[10px] font-mono uppercase tracking-wider leading-tight mt-0.5 ${
              copied ? "text-background/70" : "text-muted-foreground"
            }`}
          >
            {roleHint}
          </span>
        )}
      </span>
      <Copy
        aria-hidden="true"
        className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
          copied
            ? "opacity-0"
            : "opacity-0 group-hover:opacity-60 text-muted-foreground"
        }`}
      />
    </button>
  );
}

function CreditChip({ name }: { name: string }) {
  const { copied, handleCopy } = useCopyCredit(name);

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copy ${name} to clipboard`}
      aria-label={`Copy ${name} to clipboard`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] border text-[12px] font-medium transition-colors active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        copied
          ? "bg-foreground text-background border-foreground"
          : "bg-popover/40 border-border text-foreground/90 hover:bg-accent hover:border-border-strong hover:text-foreground"
      }`}
    >
      {copied && <Check className="w-3 h-3 shrink-0" />}
      <span>{name}</span>
    </button>
  );
}

function AlumniCredit({ name }: { name: string }) {
  const { copied, handleCopy } = useCopyCredit(name);

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copy ${name} to clipboard`}
      aria-label={`Copy ${name} to clipboard`}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] text-[12.5px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        copied
          ? "bg-foreground text-background font-semibold"
          : "text-muted-foreground hover:text-foreground hover:bg-accent/70"
      }`}
    >
      {copied && <Check className="w-3 h-3 shrink-0" />}
      <span>{name}</span>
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
  const [alumniQuery, setAlumniQuery] = useState("");
  const { copied: reiyvenCopied, handleCopy: copyReiyven } =
    useCopyCredit("Reiyven");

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
          .addToast("Easter egg unlocked.", "info");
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

  const filteredAlumni = useMemo(() => {
    const q = alumniQuery.trim().toLowerCase();
    if (!q) return exStaffList;
    return exStaffList.filter((name) => name.toLowerCase().includes(q));
  }, [exStaffList, alumniQuery]);

  const totalContributors = useMemo(() => {
    const unique = new Set<string>(
      ["Reiyven", ...foundedBy, ...valueListTeam, ...qualityAssurance, ...exStaffList].map(
        (n) => n.trim().toLowerCase()
      )
    );
    return unique.size;
  }, [foundedBy, valueListTeam, qualityAssurance, exStaffList]);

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
    <div className="flex-1 w-full h-full font-sans relative overflow-hidden flex flex-col bg-canvas-grid">
      <div className="flex flex-col lg:flex-row gap-6 p-4 md:p-6 max-w-6xl mx-auto w-full h-full overflow-hidden">
        {/* Inner Nav now hides on lg (1024px) screens to make room for calculator overlay */}
        <nav
          aria-label="Home sections"
          className="hidden lg:flex flex-col w-56 shrink-0 sticky top-0 self-start z-10 game-chamfer border-2 border-border bg-card p-4 shadow-sm"
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-border text-foreground">
            <h2
              onClick={handleSecretClick}
              className="text-[13px] font-bold uppercase tracking-wider cursor-pointer select-none"
            >
              Welcome
            </h2>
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
                Community-maintained estimates from recent trades. Double-check unit tags before accepting offers.
              </p>
            </div>
          </div>

          <section id="section-info" className="flex flex-col gap-5 pt-1">
            <div className="flex items-center gap-2.5 border-b border-border pb-2.5">
              <h2 className="text-[17px] font-black italic uppercase tracking-wider text-foreground">
                General Info
              </h2>
            </div>

            <div
              className={`bg-card border border-border rounded-[8px] flex items-start shadow-sm ${
                globalCompactMode ? "p-3 gap-3" : "p-4 md:p-5 gap-4"
              }`}
            >
              <img
                src={FIRE_ZIO_AVATAR}
                className={`${
                  globalCompactMode ? "w-8 h-8" : "w-11 h-11"
                } rounded-[6px] object-cover shrink-0 border border-border`}
                alt="Fire Zio"
              />
              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-bold text-foreground uppercase tracking-wider">
                  Fire Zio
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
              <div className="group bg-card border border-border rounded-[8px] p-5 flex flex-col h-full shadow-sm hover:border-border-strong transition-colors duration-200">
                <h3 className="text-[14px] font-black italic uppercase tracking-wider text-foreground mb-2.5">
                  Spreadsheet Sync
                </h3>
                <p className="text-[13px] leading-relaxed text-muted-foreground flex-1 font-medium">
                  Pulls directly from the official ASTD spreadsheet and refreshes every 5&nbsp;minutes.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    safeOpenExternal(
                      "https://docs.google.com/spreadsheets/d/1Z20NUscF9Id2Sss-osT-Xq06gz9ooikt6Kjtianeg0I/edit?gid=163005933#gid=163005933"
                    )
                  }
                  className="game-skew game-sheen mt-4 bg-primary hover:brightness-110 text-primary-foreground px-4 py-2 text-[12px] font-black italic uppercase tracking-wider transition-[filter,transform] flex items-center justify-center gap-2 border border-primary cursor-pointer active:scale-[0.98]"
                >
                  <span className="game-unskew flex items-center gap-2">
                    Open Official Spreadsheet <ExternalLink className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>

              <div className="group bg-card border border-border rounded-[8px] p-5 flex flex-col h-full shadow-sm hover:border-border-strong transition-colors duration-200">
                <h3 className="text-[14px] font-black italic uppercase tracking-wider text-foreground mb-2.5">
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
            <div className="flex items-center gap-2.5 border-b border-border pb-2.5">
              <h2 className="text-[17px] font-black italic uppercase tracking-wider text-foreground">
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
                    <div className="bg-popover/70 px-4 py-2.5 border-b border-border flex items-center gap-2">
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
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
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2.5">
              <h2 className="text-[17px] font-black italic uppercase tracking-wider text-foreground">
                Credits
              </h2>
              <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                {totalContributors} contributors · click any name to copy
              </span>
            </div>

            {/* Featured Developer Masthead */}
            <div
              className={`group/dev relative bg-card border rounded-[10px] overflow-hidden shadow-sm transition-colors ${
                guideState?.type === "developer"
                  ? "border-primary"
                  : "border-border hover:border-border-strong"
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 w-3.5 h-3.5 border-t border-r border-border-strong rounded-tr-[10px] z-20"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 w-3.5 h-3.5 border-b border-l border-border-strong rounded-bl-[10px] z-20"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none opacity-[0.22]"
                style={{
                  backgroundImage:
                    "radial-gradient(var(--border-strong) 1px, transparent 1px)",
                  backgroundSize: "12px 12px",
                  maskImage:
                    "radial-gradient(circle at 90% 10%, rgba(0,0,0,0.9) 0%, transparent 55%)",
                  WebkitMaskImage:
                    "radial-gradient(circle at 90% 10%, rgba(0,0,0,0.9) 0%, transparent 55%)",
                }}
              />

              <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-center p-5 md:p-6 gap-5">
                <div className="relative w-20 h-20 sm:w-[88px] sm:h-[88px] rounded-[8px] border border-border-strong overflow-hidden shrink-0 bg-muted">
                  <img
                    src={getUnitAssetUrl("reiyven") || ""}
                    alt="Reiyven"
                    draggable={false}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover/dev:scale-105"
                  />
                </div>

                <div className="flex flex-col items-center sm:items-start text-center sm:text-left flex-1 min-w-0 gap-1.5">
                  <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.08em] text-muted-foreground">
                    <span>Lead Web Developer</span>
                    <span className="text-border-strong" aria-hidden="true">
                      /
                    </span>
                    <span>Philippines</span>
                  </div>

                  <div className="flex flex-wrap justify-center sm:justify-start items-center gap-3">
                    <h4 className="text-[22px] font-black italic uppercase text-foreground tracking-tight leading-none">
                      Reiyven
                    </h4>
                    <button
                      type="button"
                      onClick={() => void copyReiyven()}
                      title="Copy Reiyven to clipboard"
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] border font-mono text-[10.5px] transition-colors cursor-pointer ${
                        reiyvenCopied
                          ? "bg-foreground text-background border-foreground"
                          : "bg-popover/70 border-border text-muted-foreground hover:text-foreground hover:border-border-strong"
                      }`}
                    >
                      {reiyvenCopied ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Raven · BSCS</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-[13px] text-muted-foreground font-normal leading-relaxed max-w-xl mt-0.5">
                    Built the ASTD Value List website, spreadsheet parser, trade analyzer, and community board.
                  </p>
                </div>
              </div>
            </div>

            {/* Unified Editorial Roster Matrix */}
            <div className="bg-card border border-border rounded-[10px] overflow-hidden shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border">
                <div className="md:col-span-5 p-5 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/70">
                    <div className="flex items-center gap-2">
                      <span className="text-[10.5px] font-mono text-muted-foreground/70 tabular-nums">
                        01
                      </span>
                      <h3 className="text-[11.5px] font-bold text-foreground uppercase tracking-[0.08em]">
                        List Founders
                      </h3>
                    </div>
                    <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                      {foundedBy.length}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {foundedBy.map((n) => (
                      <CreditCard
                        key={n}
                        name={n}
                        monogramSolid
                        roleHint="Founder"
                      />
                    ))}
                  </div>
                </div>

                <div className="md:col-span-7 p-5 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/70">
                    <div className="flex items-center gap-2">
                      <span className="text-[10.5px] font-mono text-muted-foreground/70 tabular-nums">
                        02
                      </span>
                      <h3 className="text-[11.5px] font-bold text-foreground uppercase tracking-[0.08em]">
                        Value List Team
                      </h3>
                    </div>
                    <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                      {valueListTeam.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {valueListTeam.map((n) => (
                      <CreditCard key={n} name={n} />
                    ))}
                  </div>
                </div>
              </div>

              {qualityAssurance.length > 0 && (
                <div className="border-t border-border p-5 flex flex-col gap-3.5 bg-popover/20">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/70">
                    <div className="flex items-center gap-2">
                      <span className="text-[10.5px] font-mono text-muted-foreground/70 tabular-nums">
                        03
                      </span>
                      <h3 className="text-[11.5px] font-bold text-foreground uppercase tracking-[0.08em]">
                        Quality Assurance
                      </h3>
                    </div>
                    <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                      {qualityAssurance.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {qualityAssurance.map((n) => (
                      <CreditChip key={n} name={n} />
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-border p-5 flex flex-col gap-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-border/70">
                  <div className="flex items-center gap-2">
                    <span className="text-[10.5px] font-mono text-muted-foreground/70 tabular-nums">
                      04
                    </span>
                    <h3 className="text-[11.5px] font-bold text-foreground uppercase tracking-[0.08em]">
                      Former Staff
                    </h3>
                    <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                      ({exStaffList.length})
                    </span>
                  </div>

                  {exStaffList.length > 10 && (
                    <div className="relative w-full sm:w-44">
                      <Search
                        aria-hidden="true"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none"
                      />
                      <input
                        type="text"
                        value={alumniQuery}
                        onChange={(e) => setAlumniQuery(e.target.value)}
                        placeholder="Find a name..."
                        aria-label="Filter former staff contributors"
                        className="w-full h-7 bg-input border border-border rounded-[5px] pl-7 pr-2.5 text-[11.5px] text-foreground placeholder:text-muted-foreground outline-none focus:border-border-strong transition-colors"
                      />
                    </div>
                  )}
                </div>

                {filteredAlumni.length === 0 ? (
                  <p className="text-[12.5px] text-muted-foreground py-2">
                    No former staff match &ldquo;{alumniQuery}&rdquo;.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-baseline gap-x-1 gap-y-1 leading-relaxed">
                    {filteredAlumni.map((n, idx) => (
                      <React.Fragment key={`${n}-${idx}`}>
                        <AlumniCredit name={n} />
                        {idx < filteredAlumni.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="text-border-strong text-[11px] select-none"
                          >
                            ·
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {!globalCompactMode && (
              <div className="mt-1 rounded-[10px] border border-border bg-card overflow-hidden shadow-sm">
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


