// ================================================
// FILE: src/app/components/HomeChannel.tsx
// ================================================

import React, { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { ExternalLink, Check, Copy, Search, ChevronDown } from "lucide-react";
import { useUnits, useUnitSync, DEFAULT_CREDITS } from "../../context/UnitContext";
import { safeOpenExternal } from "../../store/useExternalLinkStore";
import { useLayoutStore } from "../../store/useLayoutStore";
import { useToastStore } from "../../store/useToastStore";
import { useHistoryModalStore } from "../../store/useHistoryModalStore";
import { useShowDelay } from "../../hooks/useShowDelay";
import {
  getUnitAssetUrl,
  copyTextWithFallback,
  triggerHaptic,
} from "../../data/helpers";
import { parseChangelogBlocks } from "../../lib/changelogParser";
import { StatusPill } from "./ui/StatusPill";
import { EmptyState } from "./ui/EmptyState";
import { BrandLogo } from "./shared/BrandLogo";
import { PatchNoteEntryRow } from "./shared/PatchNoteEntryRow";

const FIRE_ZIO_AVATAR = getUnitAssetUrl("firezio") || "";

const NAV_CHAOS = ["-rotate-[1.4deg]", "rotate-[1deg]", "-rotate-[0.8deg]"];
const PATCH_CHAOS = ["md:-rotate-[0.45deg]", "md:rotate-[0.4deg]", "md:-rotate-[0.25deg]"];
const CARD_CHAOS = [
  "md:-rotate-[0.8deg]",
  "md:rotate-[0.7deg]",
  "md:-rotate-[0.4deg]",
  "md:rotate-[0.9deg]",
];
const CHIP_CHAOS = [
  "-rotate-[1.5deg]",
  "rotate-[1.1deg]",
  "-rotate-[0.7deg]",
  "rotate-[1.4deg]",
  "-rotate-[1.1deg]",
];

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
        .addToast(`Copied "${name}" to clipboard.`, "success", {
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
  tiltClass = "",
}: {
  name: string;
  monogramSolid?: boolean;
  roleHint?: string;
  tiltClass?: string;
}) {
  const { copied, handleCopy } = useCopyCredit(name);

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copy ${name} to clipboard`}
      aria-label={`Copy ${name} to clipboard`}
      className={`group flex items-center gap-2.5 w-full px-3 py-2.5 p-cut-sm border text-left transition-[transform,background-color,border-color,color,box-shadow] duration-150 hover:rotate-0 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground ${tiltClass} ${
        copied
          ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
          : "bg-background border-border-strong hover:bg-popover hover:border-foreground hover:p-hard-shadow-sm text-foreground"
      }`}
    >
      <span
        aria-hidden="true"
        className={`p-skew w-7 h-7 flex items-center justify-center font-mono text-[10px] font-black tracking-tight shrink-0 transition-colors ${
          copied
            ? "bg-background text-foreground"
            : monogramSolid
            ? "bg-foreground text-background"
            : "bg-card border border-border-strong text-muted-foreground group-hover:text-foreground group-hover:border-foreground"
        }`}
      >
        <span className="p-unskew block leading-none">
          {copied ? <Check className="w-3.5 h-3.5" /> : getCreditInitials(name)}
        </span>
      </span>
      <span className="flex flex-col min-w-0 flex-1">
        <span className="text-[12.5px] font-black italic uppercase tracking-tight truncate leading-tight">
          {name}
        </span>
        {roleHint && (
          <span
            className={`text-[9.5px] font-mono font-bold uppercase tracking-[0.16em] leading-tight mt-0.5 ${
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
            : "opacity-0 group-hover:opacity-70 text-muted-foreground"
        }`}
      />
    </button>
  );
}

function CreditChip({
  name,
  tiltClass = "",
}: {
  name: string;
  tiltClass?: string;
}) {
  const { copied, handleCopy } = useCopyCredit(name);

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copy ${name} to clipboard`}
      aria-label={`Copy ${name} to clipboard`}
      className={`p-skew p-hard-press inline-flex items-center px-2.5 py-1 border text-[11px] font-black italic uppercase tracking-wider cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground hover:rotate-0 ${tiltClass} ${
        copied
          ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
          : "bg-background border-border-strong text-foreground/90 hover:bg-foreground hover:text-background hover:border-foreground"
      }`}
    >
      <span className="p-unskew flex items-center gap-1.5 leading-none">
        {copied && <Check className="w-3 h-3 shrink-0" />}
        <span>{name}</span>
      </span>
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
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] font-mono text-[11.5px] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground ${
        copied
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground hover:bg-popover"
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
  const { units, changelog, credits } = useUnits();
  const openHistoryModal = useHistoryModalStore((s) => s.openModal);
  const [expandedPatchIds, setExpandedPatchIds] = useState<Record<number, boolean>>({});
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
    triggerHaptic("light");
    setActiveSection(id);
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
        useToastStore.getState().addToast("Easter egg unlocked.", "info");
      }
    }
  };

  const parsedChangelog = useMemo(() => {
    return parseChangelogBlocks(changelog || [], units);
  }, [changelog, units]);

  const foundedBy = useMemo(() => {
    return credits?.foundedBy?.length
      ? credits.foundedBy
      : DEFAULT_CREDITS.foundedBy;
  }, [credits?.foundedBy]);

  const valueListTeam = useMemo(() => {
    return credits?.valueListTeam?.length
      ? credits.valueListTeam
      : DEFAULT_CREDITS.valueListTeam;
  }, [credits?.valueListTeam]);

  const qualityAssurance = useMemo(() => {
    return credits?.qualityAssurance?.length
      ? credits.qualityAssurance
      : DEFAULT_CREDITS.qualityAssurance;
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
      [
        "Reiyven",
        ...foundedBy,
        ...valueListTeam,
        ...qualityAssurance,
        ...exStaffList,
      ].map((n) => n.trim().toLowerCase())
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

  const NAV_ITEMS = [
    { id: "info", idx: "01", label: "General Info" },
    { id: "updates", idx: "02", label: "Patch Notes" },
    { id: "credits", idx: "03", label: "Credits" },
  ];

  return (
    <div className="flex-1 w-full h-full font-sans relative overflow-hidden flex flex-col bg-canvas-dots">
      {/* Giant subtle ASTD star watermark behind page canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-24 -bottom-24 opacity-[0.045] -rotate-12 text-foreground z-0"
      >
        <BrandLogo className="w-[460px] h-[460px] sm:w-[580px] sm:h-[580px]" />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row gap-4 lg:gap-7 p-3.5 sm:p-5 md:p-6 max-w-6xl mx-auto w-full h-full overflow-hidden">
        {/* Mobile/Tablet Quick Jump Strip */}
        <div className="lg:hidden flex gap-2 overflow-x-auto hide-scrollbar py-1 px-1.5 shrink-0">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(item.id)}
                className={`p-skew p-hard-press px-3 py-1.5 border text-[10.5px] font-black italic uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                    : "bg-card text-muted-foreground border-border-strong hover:text-foreground"
                }`}
              >
                <span className="p-unskew flex items-center gap-1.5 leading-none">
                  <span className="font-mono text-[9.5px] opacity-70">
                    {item.idx}
                  </span>
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Desktop Staggered Persona Command Rail */}
        <nav
          aria-label="Home sections"
          className="hidden lg:flex flex-col w-56 shrink-0 sticky top-0 self-start z-10 p-cut-sm border border-border-strong bg-card/95 p-halftone p-hard-shadow overflow-hidden"
        >
          <div className="relative px-4 py-3.5 bg-background border-b border-border-strong flex items-center justify-between gap-2 overflow-hidden">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute -right-1 -bottom-3 font-mono text-[44px] font-black italic leading-none p-ghost-num opacity-35"
            >
              00
            </span>
            <h2
              onClick={handleSecretClick}
              className="relative z-10 text-[11px] font-mono font-black uppercase tracking-[0.2em] cursor-pointer select-none flex items-center gap-2 text-foreground"
            >
              <span className="w-1.5 h-1.5 rotate-45 bg-foreground inline-block" />
              Welcome
            </h2>
          </div>

          <div className="flex flex-col gap-2.5 p-3.5 px-4">
            {NAV_ITEMS.map((item, idx) => {
              const active = activeSection === item.id;
              const tilt = NAV_CHAOS[idx % NAV_CHAOS.length];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className={`relative p-skew text-left px-3.5 py-2.5 border text-[11.5px] font-black italic uppercase tracking-wider focus-visible:outline-none flex items-center cursor-pointer transition-[transform,color,border-color] duration-150 origin-left ${
                    active
                      ? "text-background border-foreground -rotate-[1.4deg] translate-x-0.5 p-hard-shadow-sm"
                      : `${tilt} bg-card border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground hover:rotate-0 hover:translate-x-1`
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="home-section-plate"
                      transition={{
                        type: "spring",
                        stiffness: 520,
                        damping: 36,
                      }}
                      className="absolute inset-0 bg-foreground"
                    />
                  )}
                  <span className="p-unskew relative z-10 flex items-center justify-between gap-2 w-full leading-none">
                    <span className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[9.5px] not-italic ${
                          active ? "text-background/65" : "text-muted-foreground"
                        }`}
                      >
                        {item.idx}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="w-0 h-0 border-y-[4px] border-y-transparent border-l-[5.5px] border-l-background shrink-0"
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {secretUnlocked && (
            <div
              role="status"
              aria-live="polite"
              className="mx-3.5 mb-3.5 bg-background border border-foreground p-cut-sm p-3 text-[11px] font-mono p-hard-shadow-sm"
            >
              <div className="text-foreground font-black uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rotate-45 bg-foreground" />
                System Note
              </div>
              <div className="text-muted-foreground leading-snug">
                {secretQuotes[secretQuoteIndex]}
              </div>
              <button
                type="button"
                onClick={() => setSecretUnlocked(false)}
                className="mt-2 font-black uppercase text-[10px] text-foreground underline cursor-pointer"
              >
                Close
              </button>
            </div>
          )}
        </nav>

        {/* Main Scrolling Editorial Stage */}
        <div
          id="home-content"
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar pr-0.5 sm:pr-2 pb-16 flex flex-col gap-10 sm:gap-12 z-10 min-w-0"
        >
          {/* HERO MASTHEAD — Stacked Persona Title Card */}
          <div className="relative shrink-0 pr-0 sm:pr-2 pb-0 sm:pb-2">
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/14 border border-foreground/25 p-panel"
            />
            <div className="relative p-cut-sm sm:p-panel border border-border-strong bg-card overflow-hidden">
              <div aria-hidden="true" className="h-[2px] w-full bg-foreground" />
              <div className="relative overflow-hidden px-5 sm:px-7 py-5 sm:py-6 bg-background p-halftone border-b border-border-strong flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {/* Diagonal corner slash */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-1/2 p-slash-bg opacity-65"
                />
                {/* Sweeping BrandLogo watermark */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none hidden sm:block absolute -right-8 -top-10 opacity-[0.075] -rotate-12 text-foreground"
                >
                  <BrandLogo className="w-56 h-56" />
                </div>

                <div className="relative z-10 flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
                    <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                    <span>Home · Value Updates</span>
                  </div>
                  <h1
                    className={`${
                      globalCompactMode
                        ? "text-2xl sm:text-3xl"
                        : "text-3xl sm:text-[38px]"
                    } font-black italic uppercase tracking-tight text-foreground leading-[0.95]`}
                  >
                    ASTD Value List
                  </h1>
                </div>

                <div className="relative z-10 flex items-center gap-2 shrink-0 self-start sm:self-center flex-wrap">
                  <button
                    type="button"
                    onClick={() => scrollTo("updates")}
                    className="p-skew p-hard-press p-hard-shadow-sm px-3 py-1.5 bg-foreground text-background border border-foreground text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew block leading-none">
                      What Changed
                    </span>
                  </button>
                  <StatusPill
                    state={syncState}
                    lastUpdatedAt={lastUpdatedAt}
                    nextStepHint={"Updates every 5\u00A0min"}
                    onRetry={refetch}
                  />
                </div>
              </div>

              <div className="px-5 sm:px-7 py-3.5 bg-card flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-muted-foreground leading-relaxed font-medium max-w-2xl">
                  Community-maintained estimates from recent trades. Double-check unit tags before accepting offers.
                </p>
                <span className="font-mono text-[10px] font-black uppercase tracking-[0.18em] text-muted-foreground tabular-nums">
                  {totalContributors} Contributors
                </span>
              </div>
            </div>
          </div>

          {/* 01 GENERAL INFO */}
          <section id="section-info" className="flex flex-col gap-5">
            <div className="relative flex items-end justify-between gap-3 border-b border-border-strong pb-2.5 overflow-hidden">
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute -right-1 -bottom-5 text-[72px] sm:text-[84px] font-black italic leading-none p-ghost-num opacity-30"
              >
                01
              </span>
              <div className="relative z-10 flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-0 h-0 border-y-[5px] border-y-transparent border-l-[7px] border-l-foreground shrink-0"
                />
                <h2 className="text-[20px] sm:text-[24px] font-black italic uppercase tracking-tight text-foreground leading-none">
                  General Info
                </h2>
              </div>
              <span className="relative z-10 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Briefing
              </span>
            </div>

            {/* Fire Zio Callout — Cutout Avatar + Tilted Tag */}
            <div
              className={`relative bg-card border border-border-strong p-cut-sm overflow-hidden flex items-start p-hard-shadow-sm md:-rotate-[0.35deg] hover:rotate-0 transition-transform duration-150 ${
                globalCompactMode ? "p-3.5 gap-3.5" : "p-4 sm:p-5 gap-4 sm:gap-5"
              }`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none select-none hidden sm:block absolute -right-6 -bottom-8 opacity-[0.05] -rotate-12 text-foreground"
              >
                <BrandLogo className="w-36 h-36" />
              </div>

              <div className="relative shrink-0">
                <div
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[3px] translate-y-[3px] bg-foreground/18 p-cut-sm"
                />
                <img
                  src={FIRE_ZIO_AVATAR}
                  className={`relative ${
                    globalCompactMode ? "w-10 h-10" : "w-13 h-13 sm:w-14 sm:h-14"
                  } p-cut-sm object-cover shrink-0 border border-border-strong bg-muted`}
                  alt="Fire Zio"
                />
              </div>
              <div className="relative z-10 flex flex-col gap-1.5 min-w-0">
                <span className="p-skew self-start px-2 py-0.5 bg-foreground text-background font-mono text-[9.5px] font-black uppercase tracking-[0.18em]">
                  <span className="p-unskew block leading-none">Fire Zio</span>
                </span>
                <p className="text-foreground/85 text-[13.5px] leading-relaxed italic font-medium">
                  &ldquo;Read the info before asking stupid questions in chat. Yes,
                  values are estimates based on community trades. No, we aren&apos;t
                  psychic. Use your brain. Verify trades before wrongly assuming
                  a unit&apos;s status.&rdquo;
                </p>
              </div>
            </div>

            {/* Asymmetric Tilted Action Spread */}
            <div className="grid grid-cols-1 md:grid-cols-[1.08fr_0.92fr] gap-4 sm:gap-5 px-0.5">
              <div className="group relative bg-card border border-border-strong p-cut-sm p-5 sm:p-6 flex flex-col h-full p-hard-shadow-sm md:-rotate-[0.65deg] hover:rotate-0 hover:border-foreground transition-[transform,border-color] duration-150 overflow-hidden">
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -right-2 -top-4 text-[68px] font-black italic leading-none p-ghost-num opacity-25"
                >
                  05m
                </span>
                <div className="relative z-10 flex flex-col flex-1">
                  <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-1">
                    01 / Live Data
                  </span>
                  <h3 className="text-[17px] font-black italic uppercase tracking-tight text-foreground mb-2">
                    Spreadsheet Sync
                  </h3>
                  <p className="text-[13px] leading-relaxed text-muted-foreground flex-1 font-medium">
                    Pulls directly from the official ASTD spreadsheet and refreshes every 5&nbsp;minutes.
                  </p>
                  <div className="px-0.5 mt-5">
                    <button
                      type="button"
                      onClick={() =>
                        safeOpenExternal(
                          "https://docs.google.com/spreadsheets/d/1Z20NUscF9Id2Sss-osT-Xq06gz9ooikt6Kjtianeg0I/edit?gid=163005933#gid=163005933"
                        )
                      }
                      className="p-skew p-hard-press p-hard-shadow-sm w-full bg-foreground text-background px-4 py-2.5 text-[11px] font-black italic uppercase tracking-wider flex items-center justify-center border border-foreground cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-2 leading-none">
                        Open Official Spreadsheet <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="group relative bg-card border border-border-strong p-cut-sm p-5 sm:p-6 flex flex-col h-full p-hard-shadow-sm md:rotate-[0.75deg] hover:rotate-0 hover:border-foreground transition-[transform,border-color] duration-150 overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -right-8 -bottom-10 opacity-[0.05] -rotate-12 text-foreground"
                >
                  <BrandLogo className="w-40 h-40" />
                </div>
                <div className="relative z-10 flex flex-col flex-1">
                  <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-1">
                    02 / Channels
                  </span>
                  <h3 className="text-[17px] font-black italic uppercase tracking-tight text-foreground mb-2">
                    Community & Feedback
                  </h3>
                  <p className="text-[13px] leading-relaxed text-muted-foreground flex-1 font-medium">
                    Spotted a bad value or scam? Join the Discord or submit a report directly.
                  </p>
                  <div className="flex flex-col gap-2 mt-5 px-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        safeOpenExternal("https://discord.gg/Q7JTvPUEM")
                      }
                      className="p-skew p-hard-press p-hard-shadow-sm bg-foreground text-background border border-foreground px-4 py-2 text-[11px] font-black italic uppercase tracking-wider flex items-center justify-center cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-2 leading-none">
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
                      className="p-skew p-hard-press bg-background hover:bg-popover hover:border-foreground text-foreground border border-border-strong px-4 py-2 text-[11px] font-black italic uppercase tracking-wider flex items-center justify-center cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-2 leading-none">
                        Submit Feedback Form <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 02 PATCH NOTES */}
          <section id="section-updates" className="flex flex-col gap-5">
            <div className="relative flex items-end justify-between gap-3 border-b border-border-strong pb-2.5 overflow-hidden">
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute -right-1 -bottom-5 text-[72px] sm:text-[84px] font-black italic leading-none p-ghost-num opacity-30"
              >
                02
              </span>
              <div className="relative z-10 flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-0 h-0 border-y-[5px] border-y-transparent border-l-[7px] border-l-foreground shrink-0"
                />
                <h2 className="text-[20px] sm:text-[24px] font-black italic uppercase tracking-tight text-foreground leading-none">
                  Patch Notes
                </h2>
              </div>
              <span className="relative z-10 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground tabular-nums">
                {parsedChangelog.length} Logged
              </span>
            </div>

            {showChangelogSkeleton ? (
              <div className="flex flex-col gap-4">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="bg-card border border-border-strong p-cut-sm overflow-hidden"
                  >
                    <div className="bg-background p-halftone px-4 py-3 border-b border-border-strong h-10" />
                    <div className="p-4 flex flex-col gap-2.5">
                      <div className="h-3.5 bg-popover w-3/4" />
                      <div className="h-3.5 bg-popover w-2/3" />
                      <div className="h-3.5 bg-popover w-1/2" />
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
              <div className="flex flex-col gap-4 px-0.5">
                {parsedChangelog.map((block, idx) => {
                  const isLatest = idx === 0;
                  const isExpanded = isLatest
                    ? expandedPatchIds[idx] !== false
                    : Boolean(expandedPatchIds[idx]);
                  const tilt = PATCH_CHAOS[idx % PATCH_CHAOS.length];
                  const unitCount = block.entries.filter((e) => e.matchedUnit).length;

                  return (
                    <div
                      key={`${block.title}-${idx}`}
                      className={`relative bg-card border overflow-hidden p-cut-sm p-hard-shadow-sm transition-[transform,border-color] duration-150 hover:rotate-0 hover:border-foreground ${tilt} ${
                        isLatest ? "border-foreground/75" : "border-border-strong"
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => {
                          triggerHaptic("light");
                          setExpandedPatchIds((prev) => ({
                            ...prev,
                            [idx]: !isExpanded,
                          }));
                        }}
                        className="relative w-full text-left bg-background p-halftone px-4 sm:px-5 py-3 border-b border-border-strong flex items-center justify-between gap-3 overflow-hidden cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none select-none absolute right-2 -bottom-4 font-mono text-[46px] font-black italic leading-none p-ghost-num opacity-30"
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                          <span
                            className={`p-skew px-2 py-0.5 font-mono text-[10px] font-black shrink-0 ${
                              isLatest
                                ? "bg-foreground text-background"
                                : "bg-card border border-border-strong text-muted-foreground"
                            }`}
                          >
                            <span className="p-unskew block leading-none">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-black italic uppercase tracking-tight text-foreground text-[14px] sm:text-[15px] truncate">
                              {block.title}
                            </h3>
                            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground mt-0.5">
                              {block.dateLabel && <span>{block.dateLabel}</span>}
                              {block.dateLabel && <span>·</span>}
                              <span>
                                {unitCount > 0
                                  ? `${unitCount} unit${unitCount === 1 ? "" : "s"}`
                                  : `${block.entries.length} note${block.entries.length === 1 ? "" : "s"}`}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="relative z-10 flex items-center gap-2 shrink-0">
                          {isLatest && (
                            <span className="p-skew px-2 py-0.5 bg-card border border-border-strong font-mono text-[9px] font-black uppercase tracking-widest text-foreground">
                              <span className="p-unskew block leading-none">
                                Latest
                              </span>
                            </span>
                          )}
                          <ChevronDown
                            className={`w-4 h-4 text-muted-foreground transition-transform duration-150 ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="p-3.5 sm:p-4 flex flex-col gap-2">
                          {block.entries.map((entry, eIdx) => (
                            <PatchNoteEntryRow
                              key={`${entry.heading}-${eIdx}`}
                              entry={entry}
                              onInspectUnit={(id) => openHistoryModal(id, "value")}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 03 CREDITS — Persona Production Roster */}
          <section id="section-credits" className="flex flex-col gap-5">
            <div className="relative flex items-end justify-between gap-3 border-b border-border-strong pb-2.5 overflow-hidden">
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute -right-1 -bottom-5 text-[72px] sm:text-[84px] font-black italic leading-none p-ghost-num opacity-30"
              >
                03
              </span>
              <div className="relative z-10 flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-0 h-0 border-y-[5px] border-y-transparent border-l-[7px] border-l-foreground shrink-0"
                />
                <h2 className="text-[20px] sm:text-[24px] font-black italic uppercase tracking-tight text-foreground leading-none">
                  Credits
                </h2>
              </div>
              <span className="relative z-10 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground tabular-nums">
                {totalContributors} total / click to copy
              </span>
            </div>

            {/* Featured Developer Dossier Card */}
            <div className="relative pr-0 sm:pr-2 pb-0 sm:pb-2">
              <div
                aria-hidden="true"
                className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/14 border border-foreground/25 p-panel"
              />
              <div
                className={`group/dev relative bg-card border p-cut-sm sm:p-panel overflow-hidden transition-colors md:-rotate-[0.35deg] hover:rotate-0 duration-150 ${
                  guideState?.type === "developer"
                    ? "border-foreground"
                    : "border-border-strong hover:border-foreground"
                }`}
              >
                {/* Clean angled portrait stage on left */}
                <div
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute inset-y-0 left-0 w-[142px] -skew-x-12 -translate-x-5 bg-background border-r border-border-strong"
                />
                {/* Sweeping ASTD star watermark */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -right-10 -bottom-12 opacity-[0.065] -rotate-12 text-foreground"
                >
                  <BrandLogo className="w-56 h-56" />
                </div>
                <span
                  aria-hidden="true"
                  className="hidden md:block pointer-events-none select-none absolute right-6 top-1 text-[64px] font-black italic leading-none p-ghost-num opacity-25"
                >
                  DEV
                </span>

                <div className="relative z-10 flex flex-col sm:flex-row items-center p-5 sm:p-6 gap-5 sm:gap-7">
                  <div className="relative shrink-0">
                    <div
                      aria-hidden="true"
                      className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[4px] translate-y-[4px] bg-foreground/20 p-cut-sm"
                    />
                    <div className="relative w-20 h-20 sm:w-24 sm:h-24 p-cut-sm border border-border-strong overflow-hidden bg-muted">
                      <img
                        src={getUnitAssetUrl("reiyven") || ""}
                        alt="Reiyven"
                        draggable={false}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover/dev:scale-105"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col items-center sm:items-start text-center sm:text-left flex-1 min-w-0 gap-1.5">
                    <div className="flex flex-wrap justify-center sm:justify-start items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                      <span>Lead Web Developer</span>
                      <span className="opacity-45">/</span>
                      <span>Philippines</span>
                    </div>

                    <div className="flex flex-wrap justify-center sm:justify-start items-center gap-3">
                      <h4 className="text-[26px] sm:text-[30px] font-black italic uppercase text-foreground tracking-tight leading-none">
                        Reiyven
                      </h4>
                      <button
                        type="button"
                        onClick={() => void copyReiyven()}
                        title="Copy Reiyven to clipboard"
                        className={`p-skew p-hard-press px-2.5 py-1 border font-mono text-[10px] font-black uppercase cursor-pointer ${
                          reiyvenCopied
                            ? "bg-foreground text-background border-foreground"
                            : "bg-background border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground"
                        }`}
                      >
                        <span className="p-unskew flex items-center gap-1.5 leading-none">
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
                        </span>
                      </button>
                    </div>

                    <p className="text-[13px] text-muted-foreground font-medium leading-relaxed max-w-xl mt-0.5">
                      Built the ASTD Value List website, spreadsheet parser, trade analyzer, and community board.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Asymmetric Coordinated-Chaos Credits Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 px-0.5">
              {/* 01 List Founders */}
              <div className="md:col-span-5 relative bg-card border border-border-strong p-cut-sm p-5 flex flex-col gap-3.5 p-hard-shadow-sm md:-rotate-[0.7deg] hover:rotate-0 transition-transform duration-150 overflow-hidden">
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -right-1 -top-3 text-[52px] font-black italic leading-none p-ghost-num opacity-30"
                >
                  01
                </span>
                <div className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b border-border-strong">
                  <h3 className="text-[12px] font-black italic uppercase tracking-[0.14em] text-foreground">
                    List Founders
                  </h3>
                  <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                    {String(foundedBy.length).padStart(2, "0")}
                  </span>
                </div>
                <div className="relative z-10 flex flex-col gap-2.5">
                  {foundedBy.map((n, i) => (
                    <CreditCard
                      key={n}
                      name={n}
                      monogramSolid
                      roleHint="Founder"
                      tiltClass={CARD_CHAOS[i % CARD_CHAOS.length]}
                    />
                  ))}
                </div>
              </div>

              {/* 02 Value List Team */}
              <div className="md:col-span-7 relative bg-card border border-border-strong p-cut-sm p-5 flex flex-col gap-3.5 p-hard-shadow-sm md:rotate-[0.55deg] hover:rotate-0 transition-transform duration-150 overflow-hidden">
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -right-1 -top-3 text-[52px] font-black italic leading-none p-ghost-num opacity-30"
                >
                  02
                </span>
                <div className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b border-border-strong">
                  <h3 className="text-[12px] font-black italic uppercase tracking-[0.14em] text-foreground">
                    Value List Team
                  </h3>
                  <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                    {String(valueListTeam.length).padStart(2, "0")}
                  </span>
                </div>
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {valueListTeam.map((n, i) => (
                    <CreditCard
                      key={n}
                      name={n}
                      tiltClass={CARD_CHAOS[i % CARD_CHAOS.length]}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* 03 Quality Assurance Sticker Wall */}
            {qualityAssurance.length > 0 && (
              <div className="relative bg-card border border-border-strong p-cut-sm p-5 flex flex-col gap-3.5 p-hard-shadow-sm overflow-hidden">
                <div className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b border-border-strong">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-black text-muted-foreground">
                      03
                    </span>
                    <h3 className="text-[12px] font-black italic uppercase tracking-[0.14em] text-foreground">
                      Quality Assurance
                    </h3>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                    {String(qualityAssurance.length).padStart(2, "0")}
                  </span>
                </div>
                <div className="relative z-10 flex flex-wrap gap-2.5 px-1 py-0.5">
                  {qualityAssurance.map((n, i) => (
                    <CreditChip
                      key={n}
                      name={n}
                      tiltClass={CHIP_CHAOS[i % CHIP_CHAOS.length]}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 04 Former Staff Archive */}
            <div className="relative bg-background/85 p-halftone border border-border-strong p-cut-sm p-5 flex flex-col gap-3.5 p-hard-shadow-sm overflow-hidden">
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-border-strong">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-black text-muted-foreground">
                    04
                  </span>
                  <h3 className="text-[12px] font-black italic uppercase tracking-[0.14em] text-foreground">
                    Former Staff
                  </h3>
                  <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                    ({exStaffList.length})
                  </span>
                </div>

                {exStaffList.length > 10 && (
                  <div className="relative w-full sm:w-48">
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
                      className="w-full h-8 bg-card border border-border-strong rounded-[2px] pl-7 pr-2.5 font-mono text-[11px] text-foreground placeholder:text-muted-foreground outline-none focus:border-foreground transition-colors"
                    />
                  </div>
                )}
              </div>

              {filteredAlumni.length === 0 ? (
                <p className="relative z-10 text-[12px] font-mono text-muted-foreground py-2">
                  No former staff match &ldquo;{alumniQuery}&rdquo;.
                </p>
              ) : (
                <div className="relative z-10 flex flex-wrap items-center gap-x-1.5 gap-y-1 leading-relaxed">
                  {filteredAlumni.map((n, idx) => (
                    <React.Fragment key={`${n}-${idx}`}>
                      <AlumniCredit name={n} />
                      {idx < filteredAlumni.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="w-1 h-1 rotate-45 bg-border-strong inline-block shrink-0"
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {!globalCompactMode && creditsBottomImage && (
              <div className="mt-1 p-cut-sm sm:p-panel border border-border-strong bg-card p-halftone overflow-hidden p-hard-shadow-sm">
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
