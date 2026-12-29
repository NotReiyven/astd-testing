import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ExternalLink,
  Megaphone,
  Menu,
  Monitor,
  Moon,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import {
  DEFAULT_CREDITS,
  useUnitSync,
  useUnits,
} from "../../../context/UnitContext";
import {
  getProxyImage,
  getTier,
  GRID_STATUS_CFG,
  handleImageError,
  TIER_CONFIG,
} from "../../../data";
import {
  MOTION_EASING_ARRAY,
  MOTION_SPRING,
  usePrefersReducedMotion,
} from "../../../lib/motionTokens";
import { useLayoutStore, type ThemeMode } from "../../../store/useLayoutStore";
import type { MasterUnit, UnitStatus } from "../../../types";
import { BrandLogo } from "../shared/BrandLogo";
import "./landing.css";

const DISCORD_INVITE = "https://discord.gg/aS6RH9nav";

type UnitSearchFilter =
  | "all"
  | "new"
  | "rising"
  | "dropping"
  | "unobtainable"
  | "owner";

const SEARCH_FILTERS: { id: UnitSearchFilter; label: string; tilt: string }[] = [
  { id: "all", label: "All Units", tilt: "md:-rotate-[0.9deg]" },
  { id: "new", label: "New", tilt: "md:rotate-[0.8deg]" },
  { id: "rising", label: "Rising", tilt: "md:-rotate-[0.7deg]" },
  { id: "dropping", label: "Dropping", tilt: "md:rotate-[1deg]" },
  { id: "unobtainable", label: "Unobtainable", tilt: "md:-rotate-[0.6deg]" },
  { id: "owner", label: "Owner's Choice", tilt: "md:rotate-[0.7deg]" },
];

const RESULT_TILTS = [
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.45deg]",
  "md:rotate-[0.3deg]",
  "md:-rotate-[0.35deg]",
];

const TEAM_TILTS = [
  "md:-rotate-[1.1deg]",
  "md:rotate-[0.9deg]",
  "md:-rotate-[0.6deg]",
  "md:rotate-[1.2deg]",
  "md:-rotate-[0.9deg]",
  "md:rotate-[0.7deg]",
];

type ToolModule = {
  number: string;
  title: string;
  shortTitle: string;
  tagline: string;
  description: string;
  image: string;
  path: string;
  action: string;
  highlights: string[];
  tilt: string;
};

const TOOL_MODULES: ToolModule[] = [
  {
    number: "01",
    title: "Value List",
    shortTitle: "VALUE LIST",
    tagline: "LIVE UNIT VALUES",
    description:
      "Look up unit values, tiers, demand, liquidity, rarity, and obtainability straight from the community sheet.",
    image: "feature-value-list.webp",
    path: "/value-list",
    action: "Open Value List",
    highlights: ["Updates Every 5 Min", "Price History Charts", "Tier & Tag Filters"],
    tilt: "md:-rotate-[0.9deg]",
  },
  {
    number: "02",
    title: "Trade Analyzer",
    shortTitle: "TRADE ANALYZER",
    tagline: "COMPARE TRADES",
    description:
      "Put both sides of a trade together, change quantities, check liquidity, and spot lopsided offers before you accept.",
    image: "feature-trade-analyzer.webp",
    path: "/value-list",
    action: "Open Analyzer",
    highlights: ["ST / LT Outlook", "Saved Loadouts", "Value Difference Check"],
    tilt: "md:rotate-[0.75deg]",
  },
  {
    number: "03",
    title: "Trading Ads",
    shortTitle: "TRADING ADS",
    tagline: "PLAYER OFFERS",
    description:
      "Post your own trade ads, browse offers from other players, reply in threads to negotiate, and load any listing straight into the Analyzer.",
    image: "feature-trading-ads.webp",
    path: "/trading-ads",
    action: "Browse Trading Ads",
    highlights: ["Trade Comments", "Load in Analyzer", "24h Active Listings"],
    tilt: "md:-rotate-[0.65deg]",
  },
  {
    number: "04",
    title: "Vault & Wishlist",
    shortTitle: "VAULT & WISHLIST",
    tagline: "YOUR COLLECTION",
    description:
      "Keep track of the units you own, see your total inventory value, check tier breakdowns, and share your wishlist on your profile.",
    image: "feature-inventory.webp",
    path: "/inventory",
    action: "Open Vault",
    highlights: ["Total Value Breakdown", "Mass Import", "Public Profile View"],
    tilt: "md:rotate-[0.85deg]",
  },
  {
    number: "05",
    title: "Trading Academy",
    shortTitle: "TRADING ACADEMY",
    tagline: "MOCK TRADE BATTLES",
    description:
      "Practice spotting good deals and scams in endless mock trade runs, read the market guides, and learn trading slang.",
    image: "feature-academy.webp",
    path: "/tutorial",
    action: "Open Academy",
    highlights: ["Mock Trade Battles", "Market Guides", "Custom Slang List"],
    tilt: "md:-rotate-[0.8deg]",
  },
];

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
}

function isOwnerChoiceUnit(unit: MasterUnit): boolean {
  const normalized = unit.valueDisplay?.trim().toLowerCase();
  return (
    unit.value === "owner" ||
    normalized === "owner's choice" ||
    normalized === "o/c"
  );
}

function formatUnitValue(unit: MasterUnit): string {
  if (isOwnerChoiceUnit(unit)) return "Owner's Choice";
  if (unit.valueDisplay?.trim()) return unit.valueDisplay;
  if (unit.value === "range") return "Value Range";
  if (typeof unit.value === "number") return formatNumber(unit.value);
  return "Unlisted";
}

function normalizeSearchValue(value: string): string {
  return value
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function scoreUnitMatch(unit: MasterUnit, query: string): number {
  const normalizedQuery = normalizeSearchValue(query);
  if (!normalizedQuery) return 0;

  const name = normalizeSearchValue(unit.name);
  const id = normalizeSearchValue(unit.id);
  const aliases = (unit.aliases || []).map(normalizeSearchValue);

  if (name === normalizedQuery || id === normalizedQuery) return 0;
  if (aliases.includes(normalizedQuery)) return 1;
  if (name.startsWith(normalizedQuery)) return 2;
  if (id.startsWith(normalizedQuery)) return 3;
  if (aliases.some((alias) => alias.startsWith(normalizedQuery))) return 4;
  if (name.includes(normalizedQuery)) return 5;
  if (id.includes(normalizedQuery)) return 6;
  if (aliases.some((alias) => alias.includes(normalizedQuery))) return 7;

  return Number.POSITIVE_INFINITY;
}

function matchesUnitFilter(unit: MasterUnit, filter: UnitSearchFilter): boolean {
  switch (filter) {
    case "new":
      return Boolean(unit.isNew);
    case "rising":
      return unit.status === "rising";
    case "dropping":
      return unit.status === "dropping";
    case "unobtainable":
      return unit.obtainability === "UNOB";
    case "owner":
      return isOwnerChoiceUnit(unit);
    default:
      return true;
  }
}

function parseRecentChangelog(changelog: string[]) {
  const blocks: { title: string; lines: string[] }[] = [];
  let currentBlock = {
    title: "Recent Updates",
    lines: [] as string[],
  };

  for (let index = 0; index < changelog.length; index += 1) {
    const clean = changelog[index]?.trim() || "";
    if (!clean || /^[-_]{3,}$/.test(clean)) continue;

    const nextLine = changelog[index + 1]?.trim() || "";
    const isHeader = /^[-_]{3,}$/.test(nextLine);

    if (isHeader) {
      if (currentBlock.lines.length > 0) blocks.push(currentBlock);
      currentBlock = { title: clean, lines: [] };
    } else {
      currentBlock.lines.push(clean);
    }
  }

  if (currentBlock.lines.length > 0) blocks.push(currentBlock);
  return blocks.slice(0, 2);
}

function LandingArtwork({
  name,
  alt,
  className = "",
  eager = false,
}: {
  name: string;
  alt: string;
  className?: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = `${import.meta.env.BASE_URL}images/landing/${name}`;

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 p-6 bg-card p-halftone text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <BrandLogo className="w-12 h-12 text-foreground/25" />
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function LandingStatusTag({ unit }: { unit: MasterUnit }) {
  if (unit.isNew) {
    return (
      <span
        className="game-skew game-sheen inline-flex items-center px-2 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[9px] select-none shrink-0"
        style={{
          background: "#dc2626",
          border: "1px solid rgba(255,255,255,0.28)",
          color: "#ffffff",
        }}
      >
        <span className="game-unskew leading-none game-text-outline">NEW</span>
      </span>
    );
  }

  const cfg = unit.status
    ? GRID_STATUS_CFG[unit.status as UnitStatus]
    : undefined;
  if (!cfg) return null;

  return (
    <span
      className="game-skew game-sheen inline-flex items-center px-2 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[9px] select-none shrink-0"
      style={{
        background: cfg.bg,
        border: `1px solid ${cfg.border}`,
        color: "#ffffff",
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.24), 0 2px 6px color-mix(in srgb, ${cfg.bg} 32%, transparent)`,
      }}
    >
      <span className="game-unskew leading-none game-text-outline">
        {cfg.label}
      </span>
    </span>
  );
}

function LandingValueText({
  unit,
  isLight,
  className = "",
}: {
  unit: MasterUnit;
  isLight: boolean;
  className?: string;
}) {
  if (isOwnerChoiceUnit(unit)) {
    return (
      <span
        className={`font-black italic tracking-tight bg-gradient-to-r bg-clip-text text-transparent ${
          isLight
            ? "from-[#7e22ce] via-[#be185d] to-[#b45309]"
            : "from-[#c084fc] via-[#f472b6] to-[#fbbf24]"
        } ${className}`}
      >
        Owner's Choice
      </span>
    );
  }

  return (
    <span className={`font-mono font-bold text-foreground ${className}`}>
      {formatUnitValue(unit)}
    </span>
  );
}

function UnitThumb({
  unit,
  sizeClass = "w-11 h-11",
}: {
  unit: MasterUnit;
  sizeClass?: string;
}) {
  const [hidden, setHidden] = useState(false);
  const imgSrc = getProxyImage(unit.id, unit.imageUrl) || unit.imageUrl || "";

  return (
    <span
      className={`relative shrink-0 overflow-hidden border-2 border-foreground/75 bg-card-elevated flex items-center justify-center ${sizeClass}`}
    >
      {imgSrc && !hidden ? (
        <img
          src={imgSrc}
          alt=""
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
          onError={(e) => {
            const retrying = handleImageError(e, unit.id, unit.imageUrl);
            if (!retrying) setHidden(true);
          }}
        />
      ) : (
        <span className="font-black italic text-sm text-muted-foreground">
          {unit.name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}

function SectionHeader({
  num,
  kicker,
  title,
  copy,
  rightSlot,
}: {
  num: string;
  kicker: string;
  title: string;
  copy?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="relative mb-8 sm:mb-10">
      <span
        aria-hidden="true"
        className="p-ghost-num pointer-events-none select-none font-black italic text-[74px] sm:text-[108px] leading-none absolute -top-7 sm:-top-11 -left-2 sm:-left-4 z-0"
      >
        {num}
      </span>

      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 mb-2.5">
            <span className="p-skew bg-foreground text-background px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
              <span className="p-unskew inline-block">
                {num} · {kicker}
              </span>
            </span>
          </div>
          <h2 className="font-black italic uppercase tracking-[-0.035em] text-3xl sm:text-4xl lg:text-[44px] leading-[0.98] text-foreground">
            {title}
          </h2>
          {copy && (
            <p className="mt-2.5 text-sm sm:text-[15px] text-muted-foreground leading-relaxed max-w-xl">
              {copy}
            </p>
          )}
        </div>

        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
}

function ThemeToggleButton() {
  const theme = useLayoutStore((s) => s.theme);
  const setTheme = useLayoutStore((s) => s.setTheme);

  const cycleOrder: ThemeMode[] = ["dark", "light", "discord"];
  const nextTheme =
    cycleOrder[(cycleOrder.indexOf(theme) + 1) % cycleOrder.length];

  const meta: Record<ThemeMode, { label: string; icon: React.ReactNode }> = {
    dark: { label: "Dark", icon: <Moon className="w-3.5 h-3.5" /> },
    light: { label: "Light", icon: <Sun className="w-3.5 h-3.5" /> },
    discord: { label: "Discord", icon: <Monitor className="w-3.5 h-3.5" /> },
  };

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      aria-label={`Switch theme (current: ${meta[theme].label})`}
      title={`Theme: ${meta[theme].label} (click to cycle)`}
      className="p-skew border border-border-strong bg-card hover:border-foreground hover:bg-foreground hover:text-background text-muted-foreground px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer"
    >
      <span className="p-unskew inline-flex items-center gap-1.5">
        {meta[theme].icon}
        <span className="hidden sm:inline">{meta[theme].label}</span>
      </span>
    </button>
  );
}

function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  const navItems = [
    { href: "#unit-search", num: "01", label: "Search", tilt: "hover:-rotate-[1deg]" },
    { href: "#features", num: "02", label: "Tools", tilt: "hover:rotate-[1deg]" },
    { href: "#market", num: "03", label: "Market", tilt: "hover:-rotate-[0.8deg]" },
    { href: "#community", num: "04", label: "Crew", tilt: "hover:rotate-[0.8deg]" },
  ];

  return (
    <header className="sticky top-0 z-50 border-b-2 border-foreground/25 bg-background/92 backdrop-blur-md">
      <div className="p-halftone">
        <div className="landing-container flex items-center justify-between gap-3 h-16">
          <Link
            to="/"
            onClick={closeMenu}
            className="group inline-flex items-center gap-2.5 shrink-0"
          >
            <span className="p-skew bg-foreground text-background p-1.5 border border-foreground transition-transform duration-150 group-hover:rotate-0 -rotate-[4deg]">
              <BrandLogo className="p-unskew w-5 h-5" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-black italic uppercase tracking-[-0.03em] text-base sm:text-lg text-foreground">
                ASTD VALUE LIST
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                COMMUNITY VALUE LIST
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary landing navigation"
            className="hidden lg:flex items-center gap-1.5"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`p-skew px-3 py-1.5 border border-transparent hover:border-foreground hover:bg-foreground hover:text-background text-muted-foreground font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-all duration-150 ${item.tilt}`}
              >
                <span className="p-unskew inline-flex items-center gap-1.5">
                  <span className="opacity-55 text-[10px]">{item.num}</span>
                  <span>{item.label}</span>
                </span>
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggleButton />

            <a
              href={DISCORD_INVITE}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex p-skew border border-border-strong bg-card hover:border-foreground text-foreground px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-colors"
            >
              <span className="p-unskew inline-flex items-center gap-1.5">
                Discord <ExternalLink className="w-3 h-3" />
              </span>
            </a>

            <Link
              to="/home"
              className="hidden sm:inline-flex p-skew p-hard-press bg-foreground text-background border border-foreground px-4 py-1.5 font-black italic uppercase tracking-[0.06em] text-xs"
            >
              <span className="p-unskew inline-flex items-center gap-1.5">
                Enter App <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <button
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="landing-mobile-drawer"
              onClick={() => setMenuOpen((prev) => !prev)}
              className={`lg:hidden w-9 h-9 flex items-center justify-center border-2 transition-colors cursor-pointer ${
                menuOpen
                  ? "bg-[#b91c1c] border-[#dc2626] text-white"
                  : "bg-card border-border-strong text-foreground hover:border-foreground"
              }`}
            >
              {menuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            id="landing-mobile-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: MOTION_EASING_ARRAY.easeOut }}
            className="lg:hidden border-t-2 border-foreground bg-card p-halftone"
          >
            <div className="landing-container py-4 flex flex-col gap-2">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  className="flex items-center justify-between border border-border-strong bg-background px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.16em] text-foreground hover:bg-foreground hover:text-background transition-colors"
                >
                  <span>
                    <span className="opacity-50 mr-2">{item.num}</span>
                    {item.label}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </a>
              ))}

              <div className="grid grid-cols-2 gap-2 pt-2">
                <a
                  href={DISCORD_INVITE}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 border border-border-strong bg-background px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground"
                >
                  Discord <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <Link
                  to="/home"
                  onClick={closeMenu}
                  className="flex items-center justify-center gap-1.5 bg-foreground text-background border border-foreground px-3 py-2.5 font-black italic uppercase tracking-[0.06em] text-xs"
                >
                  Enter App <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

function LandingHero({ isLight }: { isLight: boolean }) {
  const { units, isLoading } = useUnits();
  const reducedMotion = usePrefersReducedMotion();

  const moverCount = useMemo(
    () =>
      units.filter(
        (u) => u.isNew || u.status === "rising" || u.status === "dropping"
      ).length,
    [units]
  );

  const featuredUnit = useMemo(() => {
    const priority =
      units.find((u) => u.isNew) ||
      units.find((u) => u.status === "rising") ||
      units.find((u) => getTier(u) === "S" && typeof u.value === "number") ||
      units[0];
    return priority || null;
  }, [units]);

  return (
    <section className="landing-hero-horizon relative pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
      {/* Subtle Oversized Star Brand Watermark */}
      <BrandLogo className="pointer-events-none select-none absolute -right-12 -top-10 w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] text-foreground/[0.045] -rotate-[14deg]" />
      <span
        aria-hidden="true"
        className="p-ghost-num pointer-events-none select-none font-black italic text-[110px] sm:text-[180px] leading-none absolute left-2 top-4 opacity-50"
      >
        ASTD
      </span>

      <div className="landing-container relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* LEFT: Persona Editorial Title + Tapered Command Blades */}
          <motion.div
            className="lg:col-span-6 flex flex-col items-start"
            initial={reducedMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.28, ease: MOTION_EASING_ARRAY.easeOut }}
          >
            <div className="inline-flex items-center gap-2 mb-5">
              <span className="p-skew bg-card border-2 border-foreground px-3 py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-foreground p-hard-shadow-sm">
                <span className="p-unskew inline-flex items-center gap-2">
                  <span className="w-2 h-2 bg-[#22c55e] rotate-45 inline-block" />
                  ALL STAR TOWER DEFENSE
                </span>
              </span>
            </div>

            <h1 className="font-black italic uppercase tracking-[-0.045em] leading-[0.9] text-foreground text-[44px] sm:text-[60px] xl:text-[68px]">
              <span className="block">ASTD VALUE LIST</span>
              <span className="relative inline-block mt-2.5 sm:mt-3 md:-rotate-[1.6deg]">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-[6px] translate-y-[6px] border-2 border-foreground/45 p-slash-bg"
                />
                <span className="relative block bg-foreground text-background px-3.5 sm:px-5 py-1.5 sm:py-2 text-[26px] sm:text-[36px] xl:text-[42px] tracking-[-0.03em]">
                  BECOME A GOATED TRADER.
                </span>
              </span>
            </h1>

            <p className="mt-6 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-lg">
              Look up unit values, compare both sides of a trade, browse player
              ads, track your collection, and practice with mock trade battles,
              all in one place.
            </p>

            {/* Persona Tapered Command Rail */}
            <div className="mt-7 w-full max-w-md flex flex-col gap-2.5">
              <Link
                to="/value-list"
                className="landing-blade-outer w-full md:-rotate-[0.9deg]"
              >
                <span className="landing-blade-inner bg-foreground text-background px-5 py-3">
                  <span className="flex items-center gap-3">
                    <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 bg-background text-foreground">
                      01
                    </span>
                    <span className="font-black italic uppercase tracking-[0.04em] text-sm sm:text-base">
                      Explore Value List
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </span>
              </Link>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:pl-3">
                <Link
                  to="/tutorial"
                  className="landing-blade-outer landing-blade-outer--crimson w-full md:rotate-[0.7deg]"
                >
                  <span className="landing-blade-inner bg-card hover:bg-[#b91c1c] text-foreground hover:text-white px-4 py-2.5">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-[#dc2626] text-white shrink-0">
                        02
                      </span>
                      <span className="font-black italic uppercase tracking-[0.04em] text-xs truncate">
                        Mock Battles
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </span>
                </Link>

                <Link
                  to="/home"
                  className="landing-blade-outer w-full md:-rotate-[0.6deg]"
                >
                  <span className="landing-blade-inner bg-card hover:bg-foreground text-foreground hover:text-background px-4 py-2.5">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 border border-current shrink-0">
                        03
                      </span>
                      <span className="font-black italic uppercase tracking-[0.04em] text-xs truncate">
                        Enter App
                      </span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  </span>
                </Link>
              </div>
            </div>

            {/* Live Stats Row */}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-border-strong pt-4 w-full max-w-md font-mono text-[11px] uppercase tracking-[0.14em]">
              <div>
                <span className="text-foreground font-bold text-sm mr-1.5">
                  {isLoading && units.length === 0
                    ? "..."
                    : formatNumber(units.length)}
                </span>
                <span className="text-muted-foreground text-[10px]">Units</span>
              </div>
              <span className="text-border-strong">/</span>
              <div>
                <span className="text-foreground font-bold text-sm mr-1.5">
                  {isLoading && units.length === 0 ? "..." : moverCount}
                </span>
                <span className="text-muted-foreground text-[10px]">Moving</span>
              </div>
              <span className="text-border-strong">/</span>
              <div>
                <span className="text-foreground font-bold text-sm mr-1.5">
                  5M
                </span>
                <span className="text-muted-foreground text-[10px]">Updates</span>
              </div>
            </div>
          </motion.div>

          {/* RIGHT: Angled Cutout Hero Poster + Live Featured Unit Cut-In */}
          <motion.div
            className="lg:col-span-6 relative"
            initial={reducedMotion ? false : { opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{
              duration: 0.32,
              delay: 0.06,
              ease: MOTION_EASING_ARRAY.easeOut,
            }}
          >
            <div className="landing-cutout-wrap md:rotate-[1.4deg] p-zine-hover">
              <div className="landing-cutout-backdrop" aria-hidden="true" />

              {/* Top-left overhanging zine stamp */}
              <div className="absolute -top-3.5 left-4 z-20 p-skew bg-foreground text-background border border-foreground px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] p-hard-shadow-sm">
                <span className="p-unskew inline-flex items-center gap-1.5">
                  <BrandLogo className="w-3.5 h-3.5" />
                  LIVE VALUES
                </span>
              </div>

              <div className="relative border-2 border-foreground bg-card overflow-hidden">
                <div className="aspect-[16/10] w-full bg-card-elevated overflow-hidden">
                  <LandingArtwork
                    name="hero-art.webp"
                    alt="All Star Tower Defense featured artwork"
                    eager
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Bottom Frame Strip */}
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t-2 border-foreground bg-card p-halftone">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    COMMUNITY TRADING RESOURCE
                  </span>
                  <span className="font-black italic uppercase tracking-[0.06em] text-xs text-foreground">
                    ASTD VALUE LIST
                  </span>
                </div>
              </div>
            </div>

            {/* Overlapping Live Unit Spotlight Cut-In */}
            {featuredUnit && (
              <Link
                to={`/unit/${encodeURIComponent(featuredUnit.id)}`}
                className="group relative mt-4 sm:mt-0 sm:absolute sm:-bottom-6 sm:left-3 lg:-left-5 z-20 flex items-center gap-3 border-2 border-foreground bg-card px-3.5 py-2.5 p-hard-shadow md:-rotate-[1.8deg] p-zine-hover max-w-full sm:max-w-[300px]"
              >
                <UnitThumb
                  key={featuredUnit.id}
                  unit={featuredUnit}
                  sizeClass="w-11 h-11"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                      FEATURED UNIT
                    </span>
                    <LandingStatusTag unit={featuredUnit} />
                  </div>
                  <div className="font-black italic uppercase tracking-tight text-sm text-foreground truncate">
                    {featuredUnit.name}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <LandingValueText
                      unit={featuredUnit}
                      isLight={isLight}
                      className="text-xs"
                    />
                    <span className="font-mono text-[10px] uppercase text-muted-foreground group-hover:text-foreground inline-flex items-center gap-0.5">
                      Inspect <ArrowUpRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </Link>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function PersonaIndexRibbon() {
  const { units } = useUnits();
  const items = [
    `${units.length > 0 ? formatNumber(units.length) : "LIVE"} UNITS LISTED`,
    "TRADE ANALYZER",
    "PLAYER TRADING ADS",
    "INVENTORY & WISHLIST",
    "MOCK TRADE BATTLES",
  ];

  return (
    <div className="relative z-20 -my-1 w-[102%] -ml-[1%] border-y-2 border-foreground bg-foreground text-background md:-rotate-[0.55deg]">
      <div className="landing-container py-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em]">
        {items.map((item) => (
          <span key={item} className="inline-flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-background rotate-45 inline-block shrink-0" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

function UnitSearchSection({ isLight }: { isLight: boolean }) {
  const { units, isLoading } = useUnits();
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<UnitSearchFilter>("all");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const normalizedQuery = normalizeSearchValue(query);

  const hasSearchOrFilter =
    normalizedQuery.length >= 1 || activeFilter !== "all";

  const results = useMemo(() => {
    if (!hasSearchOrFilter) {
      // Show a crisp live snapshot of notable units right away
      const prioritized = [...units].sort((a, b) => {
        const aScore =
          (a.isNew ? 3 : 0) +
          (a.status === "rising" || a.status === "dropping" ? 2 : 0) +
          (getTier(a) === "S" ? 1 : 0);
        const bScore =
          (b.isNew ? 3 : 0) +
          (b.status === "rising" || b.status === "dropping" ? 2 : 0) +
          (getTier(b) === "S" ? 1 : 0);
        if (bScore !== aScore) return bScore - aScore;
        const aVal = typeof a.value === "number" ? a.value : 0;
        const bVal = typeof b.value === "number" ? b.value : 0;
        return bVal - aVal;
      });
      return prioritized.slice(0, 6);
    }

    return units
      .filter((unit) => matchesUnitFilter(unit, activeFilter))
      .map((unit) => ({ unit, score: scoreUnitMatch(unit, normalizedQuery) }))
      .filter((entry) => Number.isFinite(entry.score))
      .sort(
        (a, b) =>
          a.score - b.score || a.unit.name.localeCompare(b.unit.name)
      )
      .slice(0, 8)
      .map((entry) => entry.unit);
  }, [units, normalizedQuery, activeFilter, hasSearchOrFilter]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target;
      const isEditable =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
          target.getAttribute("role") === "textbox");

      if (
        event.key === "/" &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !isEditable
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }

      if (
        event.key === "Escape" &&
        document.activeElement === inputRef.current
      ) {
        if (query) setQuery("");
        else inputRef.current?.blur();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [query]);

  return (
    <section
      id="unit-search"
      className="relative scroll-mt-20 py-16 sm:py-22 bg-canvas-dots"
    >
      <div className="landing-container relative z-10">
        <SectionHeader
          num="01"
          kicker="UNIT SEARCH"
          title="FIND ANY UNIT"
          copy="Search by unit name, nickname, or ID. Filter by demand tags or click a unit to see its value history."
          rightSlot={
            <Link
              to="/value-list"
              className="inline-flex p-skew p-hard-press border-2 border-foreground bg-card hover:bg-foreground hover:text-background text-foreground px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em]"
            >
              <span className="p-unskew inline-flex items-center gap-1.5">
                Browse Full List <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          }
        />

        <div className="landing-cutout-wrap">
          <div className="landing-cutout-backdrop" aria-hidden="true" />
          <div className="relative border-2 border-foreground bg-card p-4 sm:p-6">
            {/* Search Input Terminal */}
            <div className="flex items-center gap-3 border-2 border-border-strong focus-within:border-foreground bg-background px-3.5 py-2.5 p-cut-sm transition-colors">
              <Search
                className="w-4 h-4 text-muted-foreground shrink-0"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="landing-unit-search"
                type="search"
                aria-label="Search units by name, ID, or alias"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any unit, alias, or ID..."
                autoComplete="off"
                spellCheck={false}
                className="w-full bg-transparent text-sm sm:text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="p-1 border border-border-strong hover:border-foreground text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <kbd
                  aria-hidden="true"
                  className="hidden sm:inline-flex items-center justify-center px-2 py-0.5 border border-border-strong bg-card font-mono text-[11px] text-muted-foreground"
                >
                  /
                </kbd>
              )}
            </div>

            {/* Skewed Alternating-Tilt Filter Tabs with Sliding layoutId */}
            <div
              role="group"
              aria-label="Filter units"
              className="mt-4 flex flex-wrap items-center gap-2"
            >
              {SEARCH_FILTERS.map((filter) => {
                const active = activeFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveFilter(filter.id)}
                    className={`relative p-skew overflow-hidden border px-3.5 py-1.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer ${filter.tilt} ${
                      active
                        ? "border-foreground text-background"
                        : "border-border-strong bg-background text-muted-foreground hover:border-foreground hover:text-foreground"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="landing-search-filter"
                        transition={MOTION_SPRING.tabIndicator}
                        className="absolute inset-0 bg-foreground"
                      />
                    )}
                    <span className="relative z-10 p-unskew inline-block">
                      {filter.label}
                    </span>
                  </button>
                );
              })}

              <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground hidden sm:inline">
                {hasSearchOrFilter
                  ? `${results.length} RESULT${results.length === 1 ? "" : "S"}`
                  : `POPULAR UNITS · ${formatNumber(units.length)} TOTAL`}
              </span>
            </div>

            {/* Unit Results Grid */}
            <div className="mt-5" aria-live="polite">
              {isLoading && units.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="landing-static-bar h-[72px]" />
                  ))}
                </div>
              ) : results.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {results.map((unit, index) => {
                    const tier = getTier(unit);
                    const tierColor = TIER_CONFIG[tier]?.badgeColor || "#71717a";
                    return (
                      <Link
                        key={unit.id}
                        to={`/unit/${encodeURIComponent(unit.id)}`}
                        className={`group flex items-center gap-3 border border-border-strong bg-background px-3.5 py-2.5 p-zine-hover ${
                          RESULT_TILTS[index % RESULT_TILTS.length]
                        }`}
                      >
                        <UnitThumb unit={unit} sizeClass="w-12 h-12" />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black italic uppercase tracking-tight text-sm text-foreground truncate max-w-[190px] sm:max-w-[230px]">
                              {unit.name}
                            </span>
                            <span
                              className="p-skew px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white shrink-0"
                              style={{ backgroundColor: tierColor }}
                            >
                              <span className="p-unskew inline-block game-text-outline">
                                {tier}
                              </span>
                            </span>
                          </div>

                          <div className="mt-1 flex items-center gap-2 flex-wrap">
                            <LandingStatusTag unit={unit} />
                            {unit.rarity ? (
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                                R{unit.rarity}
                              </span>
                            ) : null}
                            {unit.obtainability === "UNOB" && (
                              <span className="font-mono text-[9px] uppercase tracking-[0.14em] px-1.5 py-0.5 border border-border-strong text-muted-foreground">
                                UNOB
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0 pl-2">
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                            VAL
                          </div>
                          <LandingValueText
                            unit={unit}
                            isLight={isLight}
                            className="text-sm sm:text-[15px] block leading-tight"
                          />
                        </div>

                        <ArrowUpRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="border border-dashed border-border-strong bg-background p-6 text-center">
                  <p className="font-black italic uppercase tracking-tight text-base text-foreground">
                    No Matching Units Found
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    Try another unit name, alias, or reset the active filter.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ToolsDossierSection() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const activeTool = TOOL_MODULES[selectedIndex];

  return (
    <section
      id="features"
      className="relative scroll-mt-20 py-16 sm:py-22 bg-background p-slash-bg overflow-hidden"
    >
      <BrandLogo className="pointer-events-none select-none absolute -left-20 bottom-6 w-[320px] h-[320px] text-foreground/[0.035] rotate-[16deg]" />

      <div className="landing-container relative z-10">
        <SectionHeader
          num="02"
          kicker="TOOLS"
          title="EVERYTHING YOU NEED TO TRADE"
          copy="Pick a tool below to preview it. You can browse values right away, or sign in with Discord to post ads, save your inventory, and keep a trade journal."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT: Persona Command Selector Stack */}
          <div
            role="tablist"
            aria-label="Workspace tools"
            className="lg:col-span-5 flex flex-col gap-2.5"
          >
            {TOOL_MODULES.map((tool, index) => {
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={tool.number}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedIndex(index)}
                  className={`landing-tool-blade-outer text-left cursor-pointer ${tool.tilt} ${
                    isSelected
                      ? "bg-foreground md:translate-x-2.5 drop-shadow-[5px_5px_0_color-mix(in_srgb,var(--foreground)_24%,transparent)]"
                      : "bg-border-strong hover:bg-foreground hover:translate-x-1"
                  }`}
                >
                  <span
                    className={`landing-tool-blade-inner px-4 py-3.5 pr-8 ${
                      isSelected
                        ? "bg-card text-background"
                        : "bg-card text-foreground"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="landing-tool-plate"
                        transition={MOTION_SPRING.tabIndicator}
                        className="absolute inset-0 bg-foreground"
                      />
                    )}

                    <span className="relative z-10 flex items-center justify-between gap-3">
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`font-mono text-xs font-bold px-2 py-0.5 border shrink-0 ${
                            isSelected
                              ? "border-background bg-background text-foreground"
                              : "border-border-strong bg-background text-muted-foreground"
                          }`}
                        >
                          {tool.number}
                        </span>
                        <span className="min-w-0 block">
                          <span className="block font-black italic uppercase tracking-[0.02em] text-base sm:text-lg leading-none truncate">
                            {tool.shortTitle}
                          </span>
                          <span
                            className={`block mt-1 font-mono text-[10px] uppercase tracking-[0.16em] truncate ${
                              isSelected
                                ? "text-background/75"
                                : "text-muted-foreground"
                            }`}
                          >
                            {tool.tagline}
                          </span>
                        </span>
                      </span>

                      <ChevronRight
                        className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                          isSelected ? "translate-x-1" : "opacity-50"
                        }`}
                      />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* RIGHT: Angled Cutout Screenshot Stage */}
          <div className="lg:col-span-7">
            <div className="landing-cutout-wrap md:rotate-[0.7deg]">
              <div className="landing-cutout-backdrop" aria-hidden="true" />
              <div className="relative border-2 border-foreground bg-card overflow-hidden">
                {/* Preview Header Bar */}
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b-2 border-foreground bg-background p-halftone">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-foreground">
                    <span className="w-2 h-2 bg-foreground rotate-45 inline-block" />
                    TOOL {activeTool.number} OF 05
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    {activeTool.path}
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTool.number}
                    initial={
                      reducedMotion ? false : { opacity: 0, x: 14 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, x: -12 }}
                    transition={{
                      duration: 0.18,
                      ease: MOTION_EASING_ARRAY.easeOut,
                    }}
                  >
                    <div className="aspect-[16/10] w-full bg-card-elevated border-b-2 border-foreground overflow-hidden">
                      <LandingArtwork
                        name={activeTool.image}
                        alt={`${activeTool.title} interface preview`}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>

                    <div className="p-5 sm:p-6">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                        <div className="max-w-lg">
                          <h3 className="font-black italic uppercase tracking-[-0.025em] text-2xl sm:text-3xl text-foreground leading-none">
                            {activeTool.title}
                          </h3>
                          <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">
                            {activeTool.description}
                          </p>
                        </div>

                        <Link
                          to={activeTool.path}
                          className="landing-blade-outer shrink-0 self-start"
                        >
                          <span className="landing-blade-inner bg-foreground text-background px-4 py-2.5 font-black italic uppercase tracking-[0.05em] text-xs">
                            <span>{activeTool.action}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </Link>
                      </div>

                      <div className="mt-5 pt-4 border-t border-border flex flex-wrap gap-2">
                        {activeTool.highlights.map((chip) => (
                          <span
                            key={chip}
                            className="p-skew border border-border-strong bg-background px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground"
                          >
                            <span className="p-unskew inline-block">{chip}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function MarketDispatchSection({ isLight }: { isLight: boolean }) {
  const { units, changelog, notices, lastUpdated, isLoading, isError } =
    useUnits();
  const { isSyncing, refetch } = useUnitSync();
  const [feedTab, setFeedTab] = useState<"updates" | "notices">("updates");

  useEffect(() => {
    const refreshWhenAvailable = () => {
      if (document.visibilityState !== "visible") return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      void refetch();
    };

    const intervalId = window.setInterval(refreshWhenAvailable, 30 * 60 * 1000);
    document.addEventListener("visibilitychange", refreshWhenAvailable);
    window.addEventListener("online", refreshWhenAvailable);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshWhenAvailable);
      window.removeEventListener("online", refreshWhenAvailable);
    };
  }, [refetch]);

  const recentChanges = useMemo(
    () => parseRecentChangelog(changelog || []),
    [changelog]
  );

  const visibleNotices = useMemo(() => (notices || []).slice(0, 4), [notices]);

  const marketMovers = useMemo(
    () =>
      units
        .filter(
          (unit) =>
            unit.isNew ||
            unit.status === "rising" ||
            unit.status === "dropping"
        )
        .slice(0, 6),
    [units]
  );

  const updatedLabel = useMemo(() => {
    if (isError) return "OFFLINE";
    if (isLoading) return "UPDATING...";

    const timestamp = Date.parse(lastUpdated);
    if (!Number.isFinite(timestamp)) return "UP TO DATE";

    return `UPDATED ${new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    })
      .format(timestamp)
      .toUpperCase()}`;
  }, [isError, isLoading, lastUpdated]);

  return (
    <section
      id="market"
      className="relative scroll-mt-20 py-16 sm:py-22 bg-canvas-dots"
    >
      <div className="landing-container relative z-10">
        <SectionHeader
          num="03"
          kicker="MARKET UPDATES"
          title="RECENT CHANGES"
          copy="Latest value updates, announcements, and units currently moving in price."
          rightSlot={
            <div className="inline-flex items-center gap-2.5 border-2 border-border-strong bg-card px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              <span
                className={`w-2 h-2 rotate-45 inline-block shrink-0 ${
                  isError ? "bg-[#dc2626]" : "bg-[#22c55e]"
                }`}
                aria-hidden="true"
              />
              <span className="truncate max-w-[210px] sm:max-w-none">
                {updatedLabel}
              </span>
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isLoading || isSyncing}
                aria-label="Refresh market data"
                title="Refresh market data"
                className="p-1 border border-border-strong hover:border-foreground text-foreground disabled:opacity-40 transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? "landing-spin" : ""}`}
                />
              </button>
            </div>
          }
        />

        {isError && (
          <div
            role="status"
            className="mb-6 border-2 border-[#dc2626] bg-card px-4 py-3 font-mono text-xs text-foreground flex items-center gap-2.5"
          >
            <span className="w-2 h-2 bg-[#dc2626] rotate-45 shrink-0" />
            <span>
              Could not refresh the latest values right now. Showing saved data
              instead.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT: Tabbed Updates & Notices Feed */}
          <div className="lg:col-span-7 landing-cutout-wrap md:-rotate-[0.45deg]">
            <div className="landing-cutout-backdrop" aria-hidden="true" />
            <div className="relative border-2 border-foreground bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border-strong">
                <div
                  role="tablist"
                  aria-label="Market update tabs"
                  className="flex items-center gap-2"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={feedTab === "updates"}
                    onClick={() => setFeedTab("updates")}
                    className={`relative p-skew overflow-hidden border px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                      feedTab === "updates"
                        ? "border-foreground text-background"
                        : "border-border-strong bg-background text-muted-foreground hover:border-foreground hover:text-foreground"
                    }`}
                  >
                    {feedTab === "updates" && (
                      <motion.span
                        layoutId="landing-dispatch-tab"
                        transition={MOTION_SPRING.tabIndicator}
                        className="absolute inset-0 bg-foreground"
                      />
                    )}
                    <span className="relative z-10 p-unskew inline-flex items-center gap-1.5">
                      Value Updates
                      <span className="opacity-70">{recentChanges.length}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={feedTab === "notices"}
                    onClick={() => setFeedTab("notices")}
                    className={`relative p-skew overflow-hidden border px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                      feedTab === "notices"
                        ? "border-foreground text-background"
                        : "border-border-strong bg-background text-muted-foreground hover:border-foreground hover:text-foreground"
                    }`}
                  >
                    {feedTab === "notices" && (
                      <motion.span
                        layoutId="landing-dispatch-tab"
                        transition={MOTION_SPRING.tabIndicator}
                        className="absolute inset-0 bg-foreground"
                      />
                    )}
                    <span className="relative z-10 p-unskew inline-flex items-center gap-1.5">
                      Notices
                      <span className="opacity-70">
                        {visibleNotices.length}
                      </span>
                    </span>
                  </button>
                </div>

                <Link
                  to="/home"
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                >
                  Full Log <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="mt-5">
                {isLoading ? (
                  <div className="flex flex-col gap-3">
                    <div className="landing-static-bar h-20" />
                    <div className="landing-static-bar h-20" />
                  </div>
                ) : feedTab === "updates" ? (
                  recentChanges.length > 0 ? (
                    <div className="flex flex-col gap-4">
                      {recentChanges.map((block, index) => (
                        <div
                          key={`${block.title}-${index}`}
                          className="border border-border-strong bg-background p-4"
                        >
                          <div className="inline-flex items-center gap-2 mb-2.5">
                            <span className="p-skew bg-foreground text-background px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
                              <span className="p-unskew inline-block">
                                {block.title}
                              </span>
                            </span>
                          </div>
                          <ul className="space-y-1.5 text-sm text-muted-foreground">
                            {block.lines.slice(0, 5).map((line, lineIndex) => (
                              <li
                                key={`${line}-${lineIndex}`}
                                className="flex items-start gap-2"
                              >
                                <span className="text-foreground font-mono text-xs mt-0.5 shrink-0">
                                  ▸
                                </span>
                                <span className="leading-snug">{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="font-mono text-xs text-muted-foreground py-6">
                      No recent value-list changes were returned.
                    </p>
                  )
                ) : visibleNotices.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {visibleNotices.map((notice, index) => (
                      <article
                        key={`${notice.title}-${notice.date || index}`}
                        className="border border-border-strong bg-background p-4 p-zine-hover"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                          <span className="text-foreground font-bold">
                            ◆ NOTICE
                          </span>
                          {notice.date && <span>{notice.date}</span>}
                        </div>
                        <h3 className="font-black italic uppercase tracking-tight text-base text-foreground">
                          {notice.title}
                        </h3>
                        <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                          {notice.content}
                        </p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="border border-dashed border-border-strong bg-background p-5 flex items-center gap-3">
                    <Megaphone
                      className="w-5 h-5 text-muted-foreground shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-black italic uppercase text-sm text-foreground">
                        {isError
                          ? "Notices Unavailable"
                          : "No Active Notices"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Announcements appear here whenever the live feed posts
                        an update.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: Units To Check (Active Movers) */}
          <div className="lg:col-span-5 landing-cutout-wrap md:rotate-[0.55deg]">
            <div className="landing-cutout-backdrop" aria-hidden="true" />
            <div className="relative border-2 border-foreground bg-card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-border-strong">
                <div>
                  <h3 className="font-black italic uppercase tracking-tight text-xl text-foreground leading-none">
                    Units To Check
                  </h3>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    NEW · RISING · DROPPING
                  </p>
                </div>
                <Link
                  to="/value-list"
                  aria-label="Open full value list"
                  className="p-skew border border-border-strong hover:border-foreground hover:bg-foreground hover:text-background text-foreground px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-colors"
                >
                  <span className="p-unskew inline-flex items-center gap-1">
                    All <ArrowUpRight className="w-3 h-3" />
                  </span>
                </Link>
              </div>

              <div className="mt-4 flex flex-col gap-2.5">
                {isLoading && units.length === 0 ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="landing-static-bar h-[58px]" />
                  ))
                ) : marketMovers.length > 0 ? (
                  marketMovers.map((unit, index) => (
                    <Link
                      key={unit.id}
                      to={`/unit/${encodeURIComponent(unit.id)}`}
                      className={`group flex items-center gap-3 border border-border-strong bg-background px-3 py-2 p-zine-hover ${
                        index % 2 === 0
                          ? "md:-rotate-[0.4deg]"
                          : "md:rotate-[0.4deg]"
                      }`}
                    >
                      <UnitThumb unit={unit} sizeClass="w-10 h-10" />
                      <div className="min-w-0 flex-1">
                        <div className="font-black italic uppercase tracking-tight text-sm text-foreground truncate">
                          {unit.name}
                        </div>
                        <LandingValueText
                          unit={unit}
                          isLight={isLight}
                          className="text-xs block"
                        />
                      </div>
                      <LandingStatusTag unit={unit} />
                    </Link>
                  ))
                ) : (
                  <p className="font-mono text-xs text-muted-foreground py-6">
                    No units are currently tagged as new, rising, or dropping.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CommunityCrewSection() {
  const { credits } = useUnits();

  const contributors = credits?.valueListTeam?.length
    ? credits.valueListTeam
    : DEFAULT_CREDITS.valueListTeam;
  const founders = credits?.foundedBy?.length
    ? credits.foundedBy
    : DEFAULT_CREDITS.foundedBy;

  const featuredFounders = Array.from(
    new Set(founders.map((name) => name.trim()).filter(Boolean))
  ).slice(0, 3);
  const featuredContributors = Array.from(
    new Set(contributors.map((name) => name.trim()).filter(Boolean))
  ).slice(0, 10);

  return (
    <section
      id="community"
      className="relative scroll-mt-20 py-16 sm:py-22 bg-background overflow-hidden"
    >
      <div className="landing-container relative z-10">
        <SectionHeader
          num="04"
          kicker="THE TEAM"
          title="BUILT BY TRADERS"
          copy="Run by the founders, value list team, and community players who keep prices up to date."
          rightSlot={
            <Link
              to="/home#section-credits"
              className="inline-flex p-skew p-hard-press border-2 border-foreground bg-card hover:bg-foreground hover:text-background text-foreground px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em]"
            >
              <span className="p-unskew inline-flex items-center gap-1.5">
                Full Credits <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: Tilted Cutout Developer Portrait */}
          <div className="lg:col-span-5">
            <div className="landing-cutout-wrap md:-rotate-[1.1deg] p-zine-hover">
              <div className="landing-cutout-backdrop" aria-hidden="true" />

              <div className="absolute -top-3.5 left-4 z-20 p-skew bg-foreground text-background border border-foreground px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
                <span className="p-unskew inline-block">WEB DEVELOPER</span>
              </div>

              <div className="relative border-2 border-foreground bg-card overflow-hidden">
                <div className="aspect-[4/3] w-full bg-card-elevated overflow-hidden border-b-2 border-foreground">
                  <LandingArtwork
                    name="community-feature.webp"
                    alt="Raven, Web Developer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-black italic uppercase tracking-tight text-2xl text-foreground">
                      Raven
                    </h3>
                    <span className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
                      @Reiyven
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    Builds and maintains the website, Trade Analyzer, Smart
                    Parser, and trading tools for the ASTD community.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Founders Plaques + Value List Team Sticker Wall */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-3">
                ◆ LIST FOUNDERS
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {featuredFounders.map((name, idx) => (
                  <div
                    key={`founder-${name}`}
                    className={`border-2 border-foreground bg-card px-4 py-3 p-hard-shadow-sm p-zine-hover ${
                      idx % 2 === 0
                        ? "md:-rotate-[0.7deg]"
                        : "md:rotate-[0.7deg]"
                    }`}
                  >
                    <span className="p-skew bg-foreground text-background px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.16em] inline-block">
                      <span className="p-unskew inline-block">Founder</span>
                    </span>
                    <div className="mt-2 font-black italic uppercase tracking-tight text-lg text-foreground">
                      {name}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-3">
                ◆ VALUE LIST TEAM
              </div>
              <div className="flex flex-wrap gap-2.5">
                {featuredContributors.map((name, idx) => (
                  <div
                    key={`team-${name}`}
                    className={`border border-border-strong bg-card px-3.5 py-2 p-zine-hover ${
                      TEAM_TILTS[idx % TEAM_TILTS.length]
                    }`}
                  >
                    <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                      Contributor
                    </div>
                    <div className="font-black italic uppercase tracking-tight text-sm text-foreground">
                      {name}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Community Estimate Notice + Discord Link */}
            <div className="border-2 border-border-strong bg-card p-halftone p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="w-5 h-5 text-foreground shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                  All values and market tags are community estimates, not
                  official Roblox or game developer prices.
                </p>
              </div>

              <a
                href={DISCORD_INVITE}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex p-skew p-hard-press bg-foreground text-background border border-foreground px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em]"
              >
                <span className="p-unskew inline-flex items-center gap-1.5">
                  Join Discord <ExternalLink className="w-3.5 h-3.5" />
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCutInCta() {
  return (
    <section className="landing-cutin-banner bg-card p-slash-bg py-14 sm:py-18">
      <BrandLogo className="pointer-events-none select-none absolute -right-10 -bottom-16 w-[280px] h-[280px] text-foreground/[0.05] -rotate-[12deg]" />

      <div className="landing-container relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div>
          <span className="p-skew bg-foreground text-background px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] inline-block mb-3">
            <span className="p-unskew inline-block">READY TO TRADE?</span>
          </span>
          <h2 className="font-black italic uppercase tracking-[-0.04em] text-3xl sm:text-5xl text-foreground leading-[0.95]">
            START TRADING SMARTER.
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-muted-foreground max-w-xl">
            Look up unit values, check offers in the Trade Analyzer, or browse
            active player ads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link to="/value-list" className="landing-blade-outer">
            <span className="landing-blade-inner bg-foreground text-background px-5 py-3 font-black italic uppercase tracking-[0.05em] text-sm">
              <span>Explore Value List</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <Link to="/trading-ads" className="landing-blade-outer">
            <span className="landing-blade-inner bg-background hover:bg-foreground text-foreground hover:text-background px-5 py-3 font-black italic uppercase tracking-[0.05em] text-sm">
              <span>Trading Ads</span>
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}

function LandingFooter() {
  const footerLinks = [
    { to: "/home", label: "Home" },
    { to: "/value-list", label: "Value List" },
    { to: "/trading-ads", label: "Trading Ads" },
    { to: "/inventory", label: "Vault" },
    { to: "/tutorial", label: "Academy" },
    { to: "/terms-of-service", label: "Terms" },
    { to: "/privacy-policy", label: "Privacy" },
  ];

  return (
    <footer className="bg-background py-10">
      <div className="landing-container flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="inline-flex items-center gap-2.5">
            <span className="p-skew bg-foreground text-background p-1">
              <BrandLogo className="p-unskew w-4 h-4" />
            </span>
            <span className="font-black italic uppercase tracking-[-0.02em] text-sm text-foreground">
              ASTD VALUE LIST
            </span>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-[0.14em]"
          >
            {footerLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <a
              href={DISCORD_INVITE}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
            >
              Discord <ExternalLink className="w-3 h-3" />
            </a>
          </nav>
        </div>

        <div className="border-t border-border pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          <span>© {new Date().getFullYear()} ASTD Value List</span>
          <span>
            Not affiliated with Roblox or the developers of All Star Tower
            Defense.
          </span>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  const theme = useLayoutStore((s) => s.theme);
  const isLight = theme === "light";

  return (
    <div className="landing-page">
      <LandingNavbar />

      <main>
        <LandingHero isLight={isLight} />
        <PersonaIndexRibbon />
        <UnitSearchSection isLight={isLight} />
        <div className="landing-slash-rule" aria-hidden="true" />
        <ToolsDossierSection />
        <div className="landing-slash-rule" aria-hidden="true" />
        <MarketDispatchSection isLight={isLight} />
        <div className="landing-slash-rule" aria-hidden="true" />
        <CommunityCrewSection />
        <FinalCutInCta />
      </main>

      <LandingFooter />
    </div>
  );
}
