import React, { useState, useMemo, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  Info,
  Megaphone,
  Pin,
  Search,
  X,
} from "lucide-react";
import { useUnits } from "../../context/UnitContext";
import { useToastStore } from "../../store/useToastStore";
import { getUnitAssetUrl, triggerHaptic } from "../../data/helpers";
import {
  MOTION_EASING_ARRAY,
  MOTION_SPRING,
  usePrefersReducedMotion,
} from "../../lib/motionTokens";
import { BrandLogo } from "./shared/BrandLogo";

const FIRE_ZIO_AVATAR = getUnitAssetUrl("firezio") || "";
const PINNED_STORAGE_KEY = "astd_pinned_notices_v1";

type NoticeCategory = "warning" | "info" | "general";
type NoticeFilter = "all" | "warning" | "info" | "pinned";

const NOTICE_TILTS = [
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.45deg]",
  "md:-rotate-[0.3deg]",
  "md:rotate-[0.5deg]",
];

const NAV_BLADE_TILTS: Record<NoticeFilter, string> = {
  all: "md:-rotate-[0.9deg]",
  warning: "md:rotate-[0.75deg]",
  info: "md:-rotate-[0.65deg]",
  pinned: "md:rotate-[0.85deg]",
};

function classifyNotice(title: string): NoticeCategory {
  const lower = title.toLowerCase();
  if (/(manipulat|cult|leak|scam|warn|drop|unstable|fake|trap)/.test(lower)) {
    return "warning";
  }
  if (/(demand|og|shiny|value|guide|info|convert|update|rule)/.test(lower)) {
    return "info";
  }
  return "general";
}

function loadPinnedNotices(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PINNED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function ExtraNoticesChannel() {
  const { notices } = useUnits();
  const addToast = useToastStore((s) => s.addToast);
  const reducedMotion = usePrefersReducedMotion();

  const [searchQuery, setSearchQuery] = useState("");
  const [pinnedTitles, setPinnedTitles] = useState<Record<string, boolean>>(
    () => loadPinnedNotices()
  );
  const [activeFilter, setActiveFilter] = useState<NoticeFilter>("all");
  const [copiedTitle, setCopiedTitle] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PINNED_STORAGE_KEY,
        JSON.stringify(pinnedTitles)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [pinnedTitles]);

  const togglePin = (title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic("light");
    setPinnedTitles((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const handleCopyNotice = async (
    title: string,
    content: string,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    const payload = `[${title}]\n${content}`;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedTitle(title);
      addToast("Notice copied to clipboard.", "success");
      window.setTimeout(() => {
        setCopiedTitle((prev) => (prev === title ? null : prev));
      }, 1800);
    } catch {
      addToast("Could not copy notice.", "error");
    }
  };

  const counts = useMemo(() => {
    const list = notices || [];
    return {
      all: list.length,
      warning: list.filter((n) => classifyNotice(n.title) === "warning").length,
      info: list.filter((n) => classifyNotice(n.title) === "info").length,
      pinned: list.filter((n) => Boolean(pinnedTitles[n.title])).length,
    };
  }, [notices, pinnedTitles]);

  const processedNotices = useMemo(() => {
    if (!notices) return [];

    const q = searchQuery.trim().toLowerCase();
    let filtered = notices
      .map((notice, origIdx) => ({
        notice,
        stableKey: `${notice.title}__${notice.date || origIdx}`,
      }))
      .filter(
        ({ notice }) =>
          !q ||
          notice.title.toLowerCase().includes(q) ||
          notice.content.toLowerCase().includes(q)
      );

    if (activeFilter === "pinned") {
      filtered = filtered.filter(({ notice }) =>
        Boolean(pinnedTitles[notice.title])
      );
    } else if (activeFilter === "warning" || activeFilter === "info") {
      filtered = filtered.filter(
        ({ notice }) => classifyNotice(notice.title) === activeFilter
      );
    }

    return [...filtered].sort((a, b) => {
      const aPinned = pinnedTitles[a.notice.title] ? 1 : 0;
      const bPinned = pinnedTitles[b.notice.title] ? 1 : 0;
      return bPinned - aPinned;
    });
  }, [notices, searchQuery, pinnedTitles, activeFilter]);

  const filterItems: { id: NoticeFilter; num: string; label: string }[] = [
    { id: "all", num: "01", label: "All Notices" },
    { id: "warning", num: "02", label: "Warnings" },
    { id: "info", num: "03", label: "Market Info" },
    { id: "pinned", num: "04", label: "Pinned" },
  ];

  const getCategoryMeta = (category: NoticeCategory) => {
    if (category === "warning") {
      return {
        label: "Warning",
        icon: AlertTriangle,
        dotClass: "bg-[#dc2626]",
        borderClass: "border-[#dc2626]/70",
        iconColorClass: "text-[#dc2626]",
      };
    }
    if (category === "info") {
      return {
        label: "Market Info",
        icon: Info,
        dotClass: "bg-foreground",
        borderClass: "border-border-strong",
        iconColorClass: "text-foreground",
      };
    }
    return {
      label: "Bulletin",
      icon: BookOpen,
      dotClass: "bg-muted-foreground",
      borderClass: "border-border-strong",
      iconColorClass: "text-muted-foreground",
    };
  };

  return (
    <div className="flex-1 w-full h-full font-sans relative overflow-hidden flex flex-col bg-canvas-dots text-foreground">
      {/* Subtle Ambient Brand Star Watermarks */}
      <BrandLogo className="pointer-events-none select-none absolute -right-12 -bottom-10 w-[300px] h-[300px] text-foreground/[0.032] -rotate-[14deg] z-0" />
      <BrandLogo className="pointer-events-none select-none absolute left-4 top-6 w-[180px] h-[180px] text-foreground/[0.025] rotate-[16deg] z-0 hidden lg:block" />

      <div className="relative z-10 flex flex-col lg:flex-row gap-6 max-w-6xl mx-auto w-full h-full p-3 sm:p-5 md:p-6 overflow-hidden">
        {/* LEFT RAIL (Desktop): Tilted Persona Command Stack + Fire Zio Portrait */}
        <aside className="hidden lg:flex flex-col gap-5 w-72 shrink-0 sticky top-0 self-start z-10">
          <div className="relative isolate md:-rotate-[0.65deg]">
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-[6px] translate-y-[6px] border border-border-strong bg-foreground/[0.035] p-slash-bg -z-10 pointer-events-none"
            />

            <div className="relative border-2 border-foreground bg-card p-4 overflow-hidden">
              <span
                aria-hidden="true"
                className="p-ghost-num pointer-events-none select-none font-black italic text-[58px] leading-none absolute right-2 -top-2 opacity-60"
              >
                {String(counts.all).padStart(2, "0")}
              </span>

              <div className="relative z-10 flex items-center gap-2.5 mb-4 pb-3 border-b-2 border-foreground">
                <span className="p-skew w-8 h-8 bg-foreground text-background flex items-center justify-center shrink-0 p-hard-shadow-sm">
                  <Megaphone className="w-4 h-4 p-unskew" />
                </span>
                <div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                    FILTER
                  </div>
                  <h2 className="text-sm font-black italic uppercase tracking-[0.06em] text-foreground leading-none mt-0.5">
                    Notices
                  </h2>
                </div>
              </div>

              {/* Search Input */}
              <div className="relative p-cut-sm border border-border-strong focus-within:border-foreground bg-input flex items-center mb-4 transition-colors">
                <Search className="w-3.5 h-3.5 text-muted-foreground ml-2.5 shrink-0" />
                <input
                  id="notices-search-input"
                  name="notices_search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notices..."
                  aria-label="Search notices"
                  className="w-full bg-transparent px-2 py-2 text-[12.5px] text-foreground outline-none placeholder:text-muted-foreground"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="p-1 mr-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* 2-Layer Clipped Persona Chevron Command Blades */}
              <div
                role="tablist"
                aria-label="Filter extra notices"
                className="flex flex-col gap-2"
              >
                {filterItems.map((item) => {
                  const active = activeFilter === item.id;
                  const count = counts[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        triggerHaptic("light");
                        setActiveFilter(item.id);
                      }}
                      style={{
                        clipPath:
                          "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)",
                      }}
                      className={`relative p-[2px] w-full text-left cursor-pointer transition-transform duration-150 ${
                        NAV_BLADE_TILTS[item.id]
                      } ${
                        active
                          ? "bg-foreground translate-x-1.5"
                          : "bg-border-strong hover:bg-foreground hover:translate-x-0.5"
                      }`}
                    >
                      <span
                        style={{
                          clipPath:
                            "polygon(0 0, calc(100% - 11px) 0, 100% 50%, calc(100% - 11px) 100%, 0 100%)",
                        }}
                        className={`relative block overflow-hidden px-3 py-2 pr-5 ${
                          active
                            ? "bg-card text-background"
                            : "bg-background text-foreground"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="notices-filter-plate"
                            transition={MOTION_SPRING.tabIndicator}
                            className="absolute inset-0 bg-foreground"
                          />
                        )}
                        <span className="relative z-10 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={`font-mono text-[10px] font-bold px-1 border ${
                                active
                                  ? "border-background bg-background text-foreground"
                                  : "border-border-strong text-muted-foreground"
                              }`}
                            >
                              {item.num}
                            </span>
                            <span className="text-[11px] font-black italic uppercase tracking-wider truncate">
                              {item.label}
                            </span>
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.2 font-mono font-bold tabular-nums shrink-0 ${
                              active
                                ? "bg-background/20 text-background"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {count}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Persona Cut-In Confidant Box: Fire Zio */}
          <div className="relative isolate md:rotate-[0.9deg] p-zine-hover">
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-[5px] translate-y-[5px] border border-border-strong bg-foreground/[0.03] p-slash-bg -z-10 pointer-events-none"
            />
            <div className="relative border-2 border-foreground bg-card p-4">
              <div className="absolute -top-3 left-3 p-skew bg-foreground text-background px-2.5 py-0.5 font-mono text-[9.5px] font-black uppercase tracking-[0.16em]">
                <span className="p-unskew inline-block">FIRE ZIO</span>
              </div>

              <div className="flex items-start gap-3 mt-2">
                <img
                  src={FIRE_ZIO_AVATAR}
                  className="w-12 h-12 rounded-[2px] object-cover shrink-0 border-2 border-foreground p-hard-shadow-sm"
                  alt="Fire Zio"
                />
                <p className="text-muted-foreground text-[12px] leading-relaxed italic">
                  "Read these notices before you open your mouth in the trading
                  channels. If your question is already answered here, don't
                  expect me to be nice about it."
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT MAIN FEED */}
        <div className="flex-1 overflow-y-auto overflow-x-clip custom-scrollbar pr-1 md:pr-2 pb-16 flex flex-col gap-5 z-10 min-w-0">
          {/* Editorial Header Banner */}
          <div className="relative isolate md:rotate-[0.3deg] shrink-0">
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-[6px] translate-y-[6px] border border-border-strong bg-foreground/[0.035] p-slash-bg -z-10 pointer-events-none"
            />

            <div className="relative border-2 border-foreground bg-card overflow-hidden">
              <div className="relative overflow-hidden px-4 sm:px-6 py-4 bg-background p-halftone border-b-2 border-foreground flex items-center justify-between gap-3">
                <span
                  aria-hidden="true"
                  className="p-ghost-num pointer-events-none select-none font-black italic text-[72px] leading-none absolute right-14 -bottom-4 opacity-55 hidden sm:block"
                >
                  {String(processedNotices.length).padStart(2, "0")}
                </span>

                <div className="relative z-10 flex items-center gap-3 min-w-0">
                  <span className="p-skew w-9 h-9 bg-foreground text-background flex items-center justify-center shrink-0 p-hard-shadow-sm -rotate-[3deg]">
                    <Megaphone className="w-4 h-4 p-unskew" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      STAFF NOTES
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black italic uppercase tracking-[-0.025em] leading-none text-foreground truncate mt-0.5">
                      Extra Notices
                    </h1>
                  </div>
                </div>

                <span className="relative z-10 p-skew px-2.5 py-1 bg-foreground text-background text-[10px] font-mono font-black uppercase tabular-nums shrink-0">
                  <span className="p-unskew block">
                    {processedNotices.length} Shown
                  </span>
                </span>
              </div>

              <div className="px-4 sm:px-6 py-3.5 bg-card flex flex-col gap-3">
                <p className="text-[13px] text-muted-foreground leading-relaxed font-medium">
                  Official market updates, manipulation warnings, and trading
                  rules straight from the value list team.
                </p>

                {/* Mobile / Tablet Search + Sliding Filter Pills */}
                <div className="flex lg:hidden flex-col gap-2.5">
                  <div className="relative p-cut-sm border border-border-strong focus-within:border-foreground bg-input flex items-center">
                    <Search className="w-3.5 h-3.5 text-muted-foreground ml-2.5 shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search notices..."
                      aria-label="Search notices"
                      className="w-full bg-transparent px-2 py-1.5 text-[13px] text-foreground outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="p-1 mr-1 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 py-0.5 px-0.5">
                    {filterItems.map((item) => {
                      const active = activeFilter === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic("light");
                            setActiveFilter(item.id);
                          }}
                          className={`relative p-skew overflow-hidden px-2.5 py-1.5 border text-[10px] font-black italic uppercase tracking-wider cursor-pointer transition-colors ${
                            active
                              ? "border-foreground text-background"
                              : "bg-background border-border-strong text-muted-foreground"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="notices-mobile-filter-plate"
                              transition={MOTION_SPRING.tabIndicator}
                              className="absolute inset-0 bg-foreground"
                            />
                          )}
                          <span className="relative z-10 p-unskew flex items-center justify-center gap-1 truncate">
                            <span className="truncate">{item.label}</span>
                            <span className="font-mono opacity-75 shrink-0">
                              ({counts[item.id]})
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile / Tablet Fire Zio Cut-In Card */}
          <div className="lg:hidden border-2 border-foreground bg-card p-4 flex items-start gap-3.5 p-hard-shadow-sm shrink-0">
            <img
              src={FIRE_ZIO_AVATAR}
              className="w-11 h-11 rounded-[2px] object-cover shrink-0 border-2 border-foreground"
              alt="Fire Zio"
            />
            <div className="flex flex-col gap-1 min-w-0">
              <span className="p-skew self-start bg-foreground text-background px-2 py-0.5 font-mono text-[9.5px] font-black uppercase tracking-wider">
                <span className="p-unskew block">Fire Zio</span>
              </span>
              <p className="text-muted-foreground text-[12.5px] leading-relaxed italic">
                "Read these notices before you open your mouth in the trading
                channels. If your question is already answered here, don't
                expect me to be nice about it."
              </p>
            </div>
          </div>

          {/* Notices Feed */}
          {processedNotices.length === 0 ? (
            <div className="relative isolate md:-rotate-[0.4deg]">
              <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-[6px] translate-y-[6px] border border-border-strong bg-foreground/[0.03] p-slash-bg -z-10 pointer-events-none"
              />
              <div className="relative overflow-hidden flex flex-col items-center justify-center py-12 px-5 border-2 border-foreground bg-card p-halftone text-center">
                <BrandLogo className="pointer-events-none select-none absolute -right-8 -bottom-10 w-40 h-40 text-foreground/[0.045] -rotate-[12deg]" />
                <div className="relative z-10 flex flex-col items-center">
                  <div className="w-12 h-12 p-skew bg-background border-2 border-foreground flex items-center justify-center mb-3 p-hard-shadow-sm">
                    <Megaphone className="w-5 h-5 text-foreground p-unskew" />
                  </div>
                  <p className="text-foreground text-lg font-black italic uppercase tracking-tight">
                    {notices.length === 0
                      ? "No Active Notices"
                      : "No Matching Bulletins"}
                  </p>
                  <p className="text-muted-foreground text-[13px] mt-1.5 max-w-sm">
                    {notices.length === 0
                      ? "Check back later for official market updates and trading rules."
                      : "Try clearing your search terms or switching back to all bulletins."}
                  </p>
                  {notices.length > 0 &&
                    (searchQuery || activeFilter !== "all") && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setActiveFilter("all");
                        }}
                        className="mt-5 p-skew p-hard-press p-hard-shadow-sm game-sheen px-4 py-1.5 bg-foreground text-background text-[11px] font-black italic uppercase tracking-wider border border-foreground cursor-pointer"
                      >
                        <span className="p-unskew block">Reset Filters</span>
                      </button>
                    )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <AnimatePresence initial={false}>
                {processedNotices.map(({ notice, stableKey }, idx) => {
                  const category = classifyNotice(notice.title);
                  const meta = getCategoryMeta(category);
                  const CategoryIcon = meta.icon;
                  const isPinned = Boolean(pinnedTitles[notice.title]);
                  const isCopied = copiedTitle === notice.title;
                  const indexLabel = String(idx + 1).padStart(2, "0");

                  return (
                    <motion.article
                      key={stableKey}
                      layout={!reducedMotion}
                      initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{
                        duration: 0.18,
                        ease: MOTION_EASING_ARRAY.easeOut,
                      }}
                      className={`relative isolate ${
                        NOTICE_TILTS[idx % NOTICE_TILTS.length]
                      }`}
                    >
                      {isPinned && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 translate-x-[5px] translate-y-[5px] border border-border-strong bg-foreground/[0.04] p-slash-bg -z-10 pointer-events-none"
                        />
                      )}

                      <div
                        className={`group relative bg-card p-cut-sm overflow-hidden p-zine-hover ${
                          isPinned
                            ? "border-2 border-foreground p-hard-shadow-sm"
                            : "border border-border-strong"
                        }`}
                      >
                        {/* Ghost Index Watermark */}
                        <span
                          aria-hidden="true"
                          className="p-ghost-num pointer-events-none select-none font-black italic text-[54px] leading-none absolute right-4 -bottom-2 opacity-35"
                        >
                          {indexLabel}
                        </span>

                        <div className="relative z-10 p-4 md:p-5 flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-3 border-b border-border-strong pb-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 border-2 bg-background flex items-center justify-center shrink-0 mt-0.5 ${meta.borderClass}`}
                              >
                                <CategoryIcon
                                  className={`w-4 h-4 ${meta.iconColorClass}`}
                                />
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                  {isPinned && (
                                    <span className="p-skew px-2 py-0.5 bg-foreground text-background font-mono font-black text-[9px] uppercase tracking-wider">
                                      <span className="p-unskew block">
                                        Pinned
                                      </span>
                                    </span>
                                  )}
                                  <span
                                    className={`p-skew px-2 py-0.5 bg-background text-foreground border font-mono font-bold text-[9px] uppercase tracking-wider ${meta.borderClass}`}
                                  >
                                    <span className="p-unskew inline-flex items-center gap-1">
                                      <span
                                        className={`w-1.5 h-1.5 rotate-45 inline-block ${meta.dotClass}`}
                                      />
                                      {meta.label}
                                    </span>
                                  </span>
                                  {notice.date && (
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.14em] font-mono">
                                      · {notice.date}
                                    </span>
                                  )}
                                </div>

                                <h3 className="text-[15px] sm:text-base font-black italic uppercase tracking-tight text-foreground break-words leading-snug">
                                  {notice.title}
                                </h3>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) =>
                                  void handleCopyNotice(
                                    notice.title,
                                    notice.content,
                                    e
                                  )
                                }
                                title="Copy notice text"
                                aria-label="Copy notice text"
                                className={`p-skew p-hard-press w-8 h-8 flex items-center justify-center cursor-pointer border ${
                                  isCopied
                                    ? "bg-foreground text-background border-foreground"
                                    : "bg-background border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground"
                                }`}
                              >
                                {isCopied ? (
                                  <Check className="w-3.5 h-3.5 p-unskew" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 p-unskew" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={(e) => togglePin(notice.title, e)}
                                title={isPinned ? "Unpin notice" : "Pin notice"}
                                aria-label={
                                  isPinned ? "Unpin notice" : "Pin notice"
                                }
                                className={`p-skew p-hard-press w-8 h-8 flex items-center justify-center cursor-pointer border ${
                                  isPinned
                                    ? "bg-foreground text-background border-foreground"
                                    : "bg-background border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground"
                                }`}
                              >
                                <Pin
                                  className={`w-3.5 h-3.5 p-unskew ${
                                    isPinned ? "fill-current" : ""
                                  }`}
                                />
                              </button>
                            </div>
                          </div>

                          <div className="text-[13.5px] text-muted-foreground leading-relaxed whitespace-pre-wrap font-medium pr-6">
                            {notice.content}
                          </div>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
