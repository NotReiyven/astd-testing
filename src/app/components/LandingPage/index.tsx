import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
  normalizeSearchText as normalizeSearchValue,
  scoreUnitSearch,
} from "../../../lib/unitSearch";
import { parseChangelogBlocks } from "../../../lib/changelogParser";
import {
  getProxyImage,
  getTier,
  GRID_STATUS_CFG,
  handleImageError,
  TIER_CONFIG,
} from "../../../data";
import { useLayoutStore, type ThemeMode } from "../../../store/useLayoutStore";
import type { MasterUnit, UnitStatus } from "../../../types";
import { BrandLogo } from "../shared/BrandLogo";
import { PatchNoteEntryRow } from "../shared/PatchNoteEntryRow";
import "./landing.css";

const DISCORD_INVITE = "https://discord.gg/aS6RH9nav";

const SHIFTING_STATUSES = new Set<string>([
  "rising",
  "dropping",
  "unstable",
  "lowballed",
  "hyped",
]);

function isNewUnit(unit: MasterUnit): boolean {
  return Boolean(unit.isNew) || getTier(unit) === "New";
}

function isShiftingUnit(unit: MasterUnit): boolean {
  return SHIFTING_STATUSES.has(unit.status || "");
}

type UnitSearchFilter =
  | "all"
  | "new"
  | "s-tier"
  | "shifting"
  | "unobtainable"
  | "owner";

const SEARCH_FILTERS: { id: UnitSearchFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "new", label: "New Units" },
  { id: "s-tier", label: "S Tier" },
  { id: "shifting", label: "Rising / Dropping / Unstable" },
  { id: "unobtainable", label: "Unobtainable" },
  { id: "owner", label: "Owner's Choice" },
];

type ToolModule = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  path: string;
  action: string;
  points: string[];
};

const TOOL_MODULES: ToolModule[] = [
  {
    id: "value-list",
    title: "Value List",
    subtitle: "Live sheet values & history",
    description:
      "Look up current values, tiers, demand, rarity, and obtainability straight from the team's spreadsheet, plus full price history charts for every unit.",
    image: "feature-value-list.webp",
    path: "/value-list",
    action: "Open Value List",
    points: ["Live Sheet Values", "Price History Charts", "Anime & Alias Search"],
  },
  {
    id: "trade-analyzer",
    title: "Trade Analyzer",
    subtitle: "Check deals before accepting",
    description:
      "Drop both sides of a trade in, tweak quantities, check demand and rarity side by side, and catch bad offers before you click accept.",
    image: "feature-trade-analyzer.webp",
    path: "/value-list",
    action: "Open Analyzer",
    points: ["Win / Fair / Loss Check", "Paste Trade Text", "Trade Journal Log"],
  },
  {
    id: "vault",
    title: "Vault & Trade Finder",
    subtitle: "Track units & build offers",
    description:
      "Track everything you own, see your total Vault value, and use the Trade Finder to generate realistic offers for what you're trading or units you want.",
    image: "feature-inventory.webp",
    path: "/inventory",
    action: "Open Vault",
    points: ["2-Way Trade Finder", "Net Worth Breakdown", "Wishlist Tracking"],
  },
  {
    id: "trading-ads",
    title: "Trading Ads",
    subtitle: "Live player listings",
    description:
      "Post specific trades or Looking For Offers listings, reply in threads to negotiate, and match other players' listings directly against your own Vault.",
    image: "feature-trading-ads.webp",
    path: "/trading-ads",
    action: "Browse Ads",
    points: ["Match Against Your Vault", "Thread Replies", "1-Click Discord DM"],
  },
  {
    id: "academy",
    title: "Trading Academy",
    subtitle: "Practice & guides",
    description:
      "Sharpen your instincts with Mock Trades, read up on how market tags actually work, and check common trading slang.",
    image: "feature-academy.webp",
    path: "/tutorial",
    action: "Open Academy",
    points: ["Mock Trade Battles", "Tag & Demand Guides", "Trading Slang"],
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
  if (typeof unit.value === "number" && unit.value > 0) {
    return formatNumber(unit.value);
  }
  return "Unlisted";
}

function matchesUnitFilter(unit: MasterUnit, filter: UnitSearchFilter): boolean {
  switch (filter) {
    case "new":
      return isNewUnit(unit);
    case "s-tier":
      return getTier(unit) === "S";
    case "shifting":
      return isShiftingUnit(unit);
    case "unobtainable":
      return unit.obtainability === "UNOB";
    case "owner":
      return isOwnerChoiceUnit(unit);
    default:
      return true;
  }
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
        className={`flex flex-col items-center justify-center gap-2 p-6 bg-card text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <BrandLogo className="w-12 h-12 text-foreground/25" />
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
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
  const cfg = unit.status
    ? GRID_STATUS_CFG[unit.status as UnitStatus]
    : undefined;

  if (cfg) {
    return (
      <span
        className="game-skew inline-flex items-center px-2 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[9px] select-none shrink-0"
        style={{
          background: cfg.bg,
          border: `1px solid ${cfg.border}`,
          color: "#ffffff",
        }}
      >
        <span className="game-unskew leading-none game-text-outline">
          {cfg.label}
        </span>
      </span>
    );
  }

  if (isNewUnit(unit)) {
    return (
      <span
        className="game-skew inline-flex items-center px-2 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[9px] select-none shrink-0"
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

  return null;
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
        Owner&apos;s Choice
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
      className={`relative shrink-0 overflow-hidden border border-border-strong bg-card-elevated flex items-center justify-center ${sizeClass}`}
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
      title={`Theme: ${meta[theme].label} (click to switch)`}
      className="p-skew border border-border-strong bg-card hover:border-foreground hover:bg-foreground hover:text-background text-muted-foreground px-2.5 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-colors duration-100 cursor-pointer"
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
    { href: "#unit-search", label: "Search" },
    { href: "#features", label: "Tools" },
    { href: "#market", label: "Updates" },
    { href: "#community", label: "Team" },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border-strong bg-background/95">
      <div className="landing-container flex items-center justify-between gap-3 h-15">
        <Link
          to="/"
          onClick={closeMenu}
          className="group inline-flex items-center gap-2.5 shrink-0"
        >
          <span className="p-skew bg-foreground text-background p-1.5 border border-foreground">
            <BrandLogo className="p-unskew w-5 h-5" />
          </span>
          <span className="font-black italic uppercase tracking-[-0.03em] text-base sm:text-lg text-foreground leading-none">
            ASTD VALUE LIST
          </span>
        </Link>

        <nav
          aria-label="Primary landing navigation"
          className="hidden lg:flex items-center gap-1"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="p-skew px-3.5 py-1.5 border border-transparent hover:border-foreground hover:bg-foreground hover:text-background text-muted-foreground font-mono text-[11px] font-bold uppercase tracking-wider transition-colors duration-100"
            >
              <span className="p-unskew inline-block">{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggleButton />

          <a
            href={DISCORD_INVITE}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex p-skew border border-border-strong bg-card hover:border-foreground text-foreground px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-colors duration-100"
          >
            <span className="p-unskew inline-flex items-center gap-1.5">
              Discord <ExternalLink className="w-3 h-3" />
            </span>
          </a>

          <Link
            to="/value-list"
            className="hidden sm:inline-flex p-skew bg-foreground hover:opacity-90 text-background border border-foreground px-4 py-1.5 font-black italic uppercase tracking-wide text-xs transition-opacity duration-100"
          >
            <span className="p-unskew inline-flex items-center gap-1.5">
              Open App <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-drawer"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`lg:hidden w-9 h-9 flex items-center justify-center border transition-colors cursor-pointer ${
              menuOpen
                ? "bg-[#b91c1c] border-[#dc2626] text-white"
                : "bg-card border-border-strong text-foreground hover:border-foreground"
            }`}
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="landing-mobile-drawer"
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-border-strong bg-card"
        >
          <div className="landing-container py-4 flex flex-col gap-2">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={closeMenu}
                className="flex items-center justify-between border border-border-strong bg-background px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-foreground hover:bg-foreground hover:text-background transition-colors"
              >
                <span>{item.label}</span>
                <ChevronRight className="w-4 h-4" />
              </a>
            ))}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <a
                href={DISCORD_INVITE}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 border border-border-strong bg-background px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-foreground"
              >
                Discord <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <Link
                to="/value-list"
                onClick={closeMenu}
                className="flex items-center justify-center gap-1.5 bg-foreground text-background border border-foreground px-3 py-2.5 font-black italic uppercase tracking-wide text-xs"
              >
                Open App <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

function LandingHero({ isLight }: { isLight: boolean }) {
  const { units, changelog, isLoading } = useUnits();

  const { newCount, shiftingCount } = useMemo(() => {
    let n = 0;
    let s = 0;
    for (const u of units) {
      if (isNewUnit(u)) n += 1;
      if (isShiftingUnit(u)) s += 1;
    }
    return { newCount: n, shiftingCount: s };
  }, [units]);

  const latestPatchDate = useMemo(() => {
    const blocks = parseChangelogBlocks(changelog || [], units);
    return blocks[0]?.dateLabel || null;
  }, [changelog, units]);

  const featuredUnit = useMemo(() => {
    return (
      units.find(
        (u) => isNewUnit(u) && typeof u.value === "number" && u.value > 0
      ) ||
      units.find((u) => isShiftingUnit(u)) ||
      units.find((u) => getTier(u) === "S" && typeof u.value === "number") ||
      units[0] ||
      null
    );
  }, [units]);

  return (
    <section className="landing-hero-stage relative pt-10 pb-14 sm:pt-14 sm:pb-18 lg:pt-16 lg:pb-22 border-b border-border-strong">
      <BrandLogo className="pointer-events-none select-none absolute -right-14 -top-10 w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] text-foreground/[0.04] -rotate-[12deg]" />

      <div className="landing-container relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-9 items-center">
          {/* LEFT: Direct Title, Human Copy, Clear Actions */}
          <div className="lg:col-span-6 flex flex-col items-start">
            <h1 className="font-black italic uppercase tracking-[-0.04em] leading-[0.92] text-foreground text-[42px] sm:text-[58px] xl:text-[64px]">
              <span className="block">ASTD VALUE LIST</span>
              <span className="relative inline-block mt-2.5 sm:mt-3 md:-rotate-[1.1deg]">
                <span
                  aria-hidden="true"
                  className="hidden sm:block absolute inset-0 translate-x-[5px] translate-y-[5px] border border-foreground/35 bg-foreground/10"
                />
                <span className="relative block bg-foreground text-background px-3.5 sm:px-5 py-1.5 sm:py-2 text-[25px] sm:text-[34px] xl:text-[40px] tracking-[-0.025em]">
                  BECOME A GOATED TRADER.
                </span>
              </span>
            </h1>

            <p className="mt-5 text-[15px] sm:text-base text-muted-foreground leading-relaxed max-w-lg">
              Check real unit values, compare trades before you accept, match
              player offers straight from your Vault, and practice spotting bad
              deals in mock trade battles.
            </p>

            {/* Clean Primary & Secondary Actions */}
            <div className="mt-7 w-full max-w-md flex flex-col gap-2.5">
              <Link
                to="/value-list"
                className="landing-cta w-full bg-foreground text-background border-2 border-foreground px-5 py-3 shadow-[4px_4px_0_rgba(0,0,0,0.35)]"
              >
                <span className="flex items-center justify-between w-full">
                  <span className="font-black italic uppercase tracking-[0.04em] text-sm sm:text-base">
                    Open Value List
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </span>
              </Link>

              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/trading-ads"
                  className="landing-cta w-full bg-card hover:bg-foreground text-foreground hover:text-background border-2 border-border-strong hover:border-foreground px-4 py-2.5"
                >
                  <span className="flex items-center justify-between w-full gap-1.5">
                    <span className="font-black italic uppercase tracking-[0.04em] text-xs truncate">
                      Trading Ads
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  </span>
                </Link>

                <Link
                  to="/tutorial"
                  className="landing-cta w-full bg-card hover:bg-[#b91c1c] text-foreground hover:text-white border-2 border-[#dc2626]/70 hover:border-[#dc2626] px-4 py-2.5"
                >
                  <span className="flex items-center justify-between w-full gap-1.5">
                    <span className="font-black italic uppercase tracking-[0.04em] text-xs truncate">
                      Mock Battles
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </span>
                </Link>
              </div>
            </div>

            {/* Grounded, Human-Readable Live Snapshot */}
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border-strong pt-4 w-full max-w-lg text-[12.5px] text-muted-foreground">
              <span>
                <strong className="font-mono font-bold text-foreground tabular-nums">
                  {isLoading && units.length === 0
                    ? "..."
                    : formatNumber(units.length)}
                </strong>{" "}
                units listed
              </span>
              <span className="text-border-strong">·</span>
              <span>
                <strong className="font-mono font-bold text-foreground tabular-nums">
                  {isLoading && units.length === 0 ? "..." : shiftingCount}
                </strong>{" "}
                unstable or shifting
              </span>
              {newCount > 0 && (
                <>
                  <span className="text-border-strong">·</span>
                  <span>
                    <strong className="font-mono font-bold text-foreground tabular-nums">
                      {newCount}
                    </strong>{" "}
                    new
                  </span>
                </>
              )}
              {latestPatchDate && (
                <>
                  <span className="text-border-strong hidden sm:inline">·</span>
                  <span className="hidden sm:inline text-muted-foreground">
                    Updated {latestPatchDate}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* RIGHT: Clean Hero Art + Live Unit Card */}
          <div className="lg:col-span-6 relative">
            <div className="relative">
              <div
                aria-hidden="true"
                className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[7px] translate-y-[7px] border border-foreground/30 bg-foreground/10"
              />

              <div className="relative border-2 border-foreground bg-card overflow-hidden">
                <div className="relative aspect-[16/9] w-full bg-card-elevated overflow-hidden">
                  <LandingArtwork
                    name="hero-art.webp"
                    alt="All Star Tower Defense artwork"
                    eager
                    className="block w-full h-full object-cover object-center"
                  />
                </div>
              </div>
            </div>

            {featuredUnit && (
              <Link
                to={`/unit/${encodeURIComponent(featuredUnit.id)}`}
                className="group relative mt-4 sm:mt-0 sm:absolute sm:-bottom-5 sm:left-4 z-20 flex items-center gap-3 border-2 border-foreground bg-card hover:bg-popover px-3.5 py-2.5 shadow-[4px_4px_0_rgba(0,0,0,0.4)] transition-colors duration-100 max-w-full sm:max-w-[320px]"
              >
                <UnitThumb
                  key={featuredUnit.id}
                  unit={featuredUnit}
                  sizeClass="w-11 h-11"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">
                      {isNewUnit(featuredUnit) ? "New Unit" : "In The Market"}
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
                      View <ArrowUpRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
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
      const prioritized = [...units].sort((a, b) => {
        const aScore =
          (isNewUnit(a) ? 3 : 0) +
          (isShiftingUnit(a) ? 2 : 0) +
          (getTier(a) === "S" ? 1 : 0);
        const bScore =
          (isNewUnit(b) ? 3 : 0) +
          (isShiftingUnit(b) ? 2 : 0) +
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
      .map((unit) => ({
        unit,
        score: scoreUnitSearch(unit, normalizedQuery),
      }))
      .filter((entry) => Number.isFinite(entry.score))
      .sort(
        (a, b) => a.score - b.score || a.unit.name.localeCompare(b.unit.name)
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
      className="relative scroll-mt-16 py-14 sm:py-18 border-b border-border"
    >
      <div className="landing-container">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-black italic uppercase tracking-[-0.03em] text-2xl sm:text-4xl text-foreground leading-none">
              Look Up Any Unit
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] text-muted-foreground max-w-xl">
              Search by unit name, anime name, or nickname. Click a unit to open
              its full chart and value history.
            </p>
          </div>

          <Link
            to="/value-list"
            className="inline-flex self-start sm:self-auto p-skew border-2 border-foreground bg-card hover:bg-foreground hover:text-background text-foreground px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors duration-100"
          >
            <span className="p-unskew inline-flex items-center gap-1.5">
              Full Value List <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>

        <div className="border-2 border-foreground bg-card p-4 sm:p-5">
          {/* Search Input */}
          <div className="flex items-center gap-3 border-2 border-border-strong focus-within:border-foreground bg-background px-3.5 py-2.5 transition-colors">
            <Search
              className="w-4 h-4 text-muted-foreground shrink-0"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="landing-unit-search"
              type="search"
              aria-label="Search units by name, anime, or nickname"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by unit name, anime character, or nickname..."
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

          {/* Filter Pills */}
          <div
            role="group"
            aria-label="Filter units"
            className="mt-3.5 flex flex-wrap items-center gap-2"
          >
            {SEARCH_FILTERS.map((filter) => {
              const active = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveFilter(filter.id)}
                  className={`p-skew border px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-colors duration-100 cursor-pointer ${
                    active
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border-strong hover:border-foreground hover:text-foreground"
                  }`}
                >
                  <span className="p-unskew inline-block">{filter.label}</span>
                </button>
              );
            })}

            <span className="ml-auto font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground hidden sm:inline">
              {hasSearchOrFilter
                ? `${results.length} shown`
                : `${formatNumber(units.length)} total units`}
            </span>
          </div>

          {/* Unit Results Grid */}
          <div className="mt-4" aria-live="polite">
            {isLoading && units.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="landing-static-bar h-[68px]" />
                ))}
              </div>
            ) : results.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {results.map((unit) => {
                  const tier = getTier(unit);
                  const tierColor = TIER_CONFIG[tier]?.badgeColor || "#71717a";
                  return (
                    <Link
                      key={unit.id}
                      to={`/unit/${encodeURIComponent(unit.id)}`}
                      className="group flex items-center gap-3 border border-border-strong hover:border-foreground bg-background px-3 py-2.5 transition-colors duration-100"
                    >
                      <UnitThumb unit={unit} sizeClass="w-11 h-11" />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black italic uppercase tracking-tight text-sm text-foreground truncate">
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
                            <span className="font-mono text-[10.5px] text-muted-foreground">
                              Rarity {unit.rarity}
                            </span>
                          ) : null}
                          {unit.obtainability === "UNOB" && (
                            <span className="font-mono text-[9.5px] uppercase px-1.5 py-0.5 border border-border-strong text-muted-foreground">
                              UNOB
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-2">
                        <LandingValueText
                          unit={unit}
                          isLight={isLight}
                          className="text-sm block leading-tight"
                        />
                        {unit.liquidity && (
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {unit.liquidity}
                          </span>
                        )}
                      </div>

                      <ArrowUpRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="border border-dashed border-border-strong bg-background p-6 text-center">
                <p className="font-black italic uppercase tracking-tight text-base text-foreground">
                  No Units Matched
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try another unit name, anime name, or switch back to All.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ToolsSection() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const activeTool = TOOL_MODULES[selectedIndex];

  return (
    <section
      id="features"
      className="relative scroll-mt-16 py-14 sm:py-18 bg-card/40 border-b border-border"
    >
      <div className="landing-container">
        <div className="mb-7 max-w-2xl">
          <h2 className="font-black italic uppercase tracking-[-0.03em] text-2xl sm:text-4xl text-foreground leading-none">
            Built For Trading
          </h2>
          <p className="mt-2 text-sm sm:text-[15px] text-muted-foreground">
            Browse values right away with no account needed, or sign in with
            Discord to save your Vault, post ads, and use the Trade Finder.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Clean Selector List */}
          <div
            role="tablist"
            aria-label="Site tools"
            className="lg:col-span-5 flex flex-col gap-2"
          >
            {TOOL_MODULES.map((tool, index) => {
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={tool.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedIndex(index)}
                  className={`w-full text-left border-2 px-4 py-3 transition-colors duration-100 cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? "bg-foreground text-background border-foreground"
                      : "bg-card text-foreground border-border-strong hover:border-foreground"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block font-black italic uppercase tracking-tight text-base leading-tight truncate">
                      {tool.title}
                    </span>
                    <span
                      className={`block mt-0.5 text-xs truncate ${
                        isSelected
                          ? "text-background/80"
                          : "text-muted-foreground"
                      }`}
                    >
                      {tool.subtitle}
                    </span>
                  </span>

                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? "opacity-100" : "opacity-45"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* RIGHT: Preview Card */}
          <div className="lg:col-span-7 border-2 border-foreground bg-card overflow-hidden">
            <div className="aspect-[16/10] w-full bg-card-elevated border-b-2 border-foreground overflow-hidden">
              <LandingArtwork
                key={activeTool.id}
                name={activeTool.image}
                alt={`${activeTool.title} preview`}
                className="w-full h-full object-cover object-top"
              />
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="max-w-lg">
                  <h3 className="font-black italic uppercase tracking-tight text-2xl text-foreground leading-none">
                    {activeTool.title}
                  </h3>
                  <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">
                    {activeTool.description}
                  </p>
                </div>

                <Link
                  to={activeTool.path}
                  className="landing-cta shrink-0 self-start bg-foreground text-background border-2 border-foreground px-4 py-2 text-xs font-black italic uppercase tracking-wide"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>{activeTool.action}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              </div>

              <div className="mt-5 pt-4 border-t border-border flex flex-wrap gap-2">
                {activeTool.points.map((point) => (
                  <span
                    key={point}
                    className="border border-border-strong bg-background px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-foreground"
                  >
                    {point}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function RecentUpdatesSection({ isLight }: { isLight: boolean }) {
  const navigate = useNavigate();
  const { units, changelog, notices, lastUpdated, isLoading, isError } =
    useUnits();
  const { isSyncing, refetch } = useUnitSync();
  const [feedTab, setFeedTab] = useState<"updates" | "notices">("updates");
  const [watchTab, setWatchTab] = useState<"shifting" | "new">("shifting");

  const parsedBlocks = useMemo(
    () => parseChangelogBlocks(changelog || [], units),
    [changelog, units]
  );

  const latestBlock = parsedBlocks[0] || null;
  const visibleNotices = useMemo(() => (notices || []).slice(0, 5), [notices]);

  const shiftingUnits = useMemo(
    () =>
      units
        .filter(isShiftingUnit)
        .sort((a, b) => {
          const av = typeof a.value === "number" ? a.value : 0;
          const bv = typeof b.value === "number" ? b.value : 0;
          return bv - av;
        }),
    [units]
  );

  const newUnits = useMemo(
    () =>
      units
        .filter(isNewUnit)
        .sort((a, b) => {
          const av = typeof a.value === "number" ? a.value : 0;
          const bv = typeof b.value === "number" ? b.value : 0;
          return bv - av;
        }),
    [units]
  );

  const activeWatchList = watchTab === "shifting" ? shiftingUnits : newUnits;

  const hasFeedData = parsedBlocks.length > 0 || visibleNotices.length > 0;
  const showFeedSkeleton = isLoading && !hasFeedData;

  const syncLabel = useMemo(() => {
    if (isError) return "Offline (saved copy)";
    if (isSyncing || showFeedSkeleton) return "Refreshing...";
    if (latestBlock?.dateLabel) return `Latest patch: ${latestBlock.dateLabel}`;
    const ts = Date.parse(lastUpdated);
    if (!Number.isFinite(ts)) return "Synced";
    return `Synced ${new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
    }).format(ts)}`;
  }, [isError, isSyncing, showFeedSkeleton, latestBlock, lastUpdated]);

  return (
    <section
      id="market"
      className="relative scroll-mt-16 py-14 sm:py-18 border-b border-border"
    >
      <div className="landing-container">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-black italic uppercase tracking-[-0.03em] text-2xl sm:text-4xl text-foreground leading-none">
              Recent Changes
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] text-muted-foreground max-w-xl">
              Live patch notes, team notices, newly added units, and units
              currently rising, dropping, or unstable.
            </p>
          </div>

          <div className="inline-flex items-center gap-2.5 border border-border-strong bg-card px-3 py-1.5 text-xs text-muted-foreground self-start sm:self-auto">
            <span
              className={`w-2 h-2 rotate-45 inline-block shrink-0 ${
                isError ? "bg-[#dc2626]" : "bg-[#22c55e]"
              }`}
              aria-hidden="true"
            />
            <span className="font-mono text-[11px]">{syncLabel}</span>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isLoading || isSyncing}
              aria-label="Refresh sheet data"
              title="Refresh sheet data"
              className="p-1 border border-border-strong hover:border-foreground text-foreground disabled:opacity-40 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? "landing-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {isError && (
          <div
            role="status"
            className="mb-5 border border-[#dc2626] bg-card px-4 py-2.5 text-xs text-foreground flex items-center gap-2.5"
          >
            <span className="w-2 h-2 bg-[#dc2626] rotate-45 shrink-0" />
            <span>
              Could not reach the spreadsheet right now. Showing your last saved
              copy.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Live Patch Notes & Notices */}
          <div className="lg:col-span-7 border-2 border-foreground bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border-strong">
              <div
                role="tablist"
                aria-label="Patch notes and notices"
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={feedTab === "updates"}
                  onClick={() => setFeedTab("updates")}
                  className={`p-skew border px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors duration-100 cursor-pointer ${
                    feedTab === "updates"
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border-strong hover:border-foreground hover:text-foreground"
                  }`}
                >
                  <span className="p-unskew inline-flex items-center gap-1.5">
                    Patch Notes
                    <span className="opacity-70">
                      {latestBlock ? latestBlock.entries.length : 0}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={feedTab === "notices"}
                  onClick={() => setFeedTab("notices")}
                  className={`p-skew border px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors duration-100 cursor-pointer ${
                    feedTab === "notices"
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border-strong hover:border-foreground hover:text-foreground"
                  }`}
                >
                  <span className="p-unskew inline-flex items-center gap-1.5">
                    Notices
                    <span className="opacity-70">{visibleNotices.length}</span>
                  </span>
                </button>
              </div>

              <Link
                to="/home#section-updates"
                className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              >
                Full Patch Notes <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="mt-4">
              {showFeedSkeleton ? (
                <div className="flex flex-col gap-2.5">
                  <div className="landing-static-bar h-18" />
                  <div className="landing-static-bar h-18" />
                  <div className="landing-static-bar h-18" />
                </div>
              ) : feedTab === "updates" ? (
                latestBlock && latestBlock.entries.length > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <span className="font-black italic uppercase tracking-tight text-sm text-foreground">
                        {latestBlock.title}
                      </span>
                      {latestBlock.dateLabel && (
                        <span className="font-mono text-[10.5px] text-muted-foreground">
                          {latestBlock.dateLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
                      {latestBlock.entries.slice(0, 8).map((entry, idx) => (
                        <PatchNoteEntryRow
                          key={`${entry.heading}-${idx}`}
                          entry={entry}
                          onInspectUnit={(id) =>
                            navigate(`/unit/${encodeURIComponent(id)}`)
                          }
                        />
                      ))}
                    </div>

                    {latestBlock.entries.length > 8 && (
                      <Link
                        to="/home#section-updates"
                        className="mt-1 inline-flex items-center justify-center gap-1.5 border border-border-strong hover:border-foreground bg-background py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-foreground transition-colors"
                      >
                        See all {latestBlock.entries.length} changes in this
                        update <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-6">
                    No patch notes loaded yet. Click the refresh button above to
                    sync from the sheet.
                  </p>
                )
              ) : visibleNotices.length > 0 ? (
                <div className="flex flex-col gap-2.5 max-h-[440px] overflow-y-auto custom-scrollbar pr-1">
                  {visibleNotices.map((notice, index) => (
                    <article
                      key={`${notice.title}-${notice.date || index}`}
                      className="border border-border-strong bg-background p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className="font-black italic uppercase tracking-tight text-sm text-foreground">
                          {notice.title}
                        </h3>
                        {notice.date && (
                          <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                            {notice.date}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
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
                      No Notices Right Now
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Team announcements from the spreadsheet show up here.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Rising / Dropping / Unstable & New Units */}
          <div className="lg:col-span-5 border-2 border-foreground bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-border-strong">
              <div
                role="tablist"
                aria-label="Shifting and new units"
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={watchTab === "shifting"}
                  onClick={() => setWatchTab("shifting")}
                  className={`p-skew border px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-colors duration-100 cursor-pointer ${
                    watchTab === "shifting"
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border-strong hover:border-foreground hover:text-foreground"
                  }`}
                >
                  <span className="p-unskew inline-flex items-center gap-1.5">
                    Price Shifts
                    <span className="opacity-70">{shiftingUnits.length}</span>
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={watchTab === "new"}
                  onClick={() => setWatchTab("new")}
                  className={`p-skew border px-3 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider transition-colors duration-100 cursor-pointer ${
                    watchTab === "new"
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background text-muted-foreground border-border-strong hover:border-foreground hover:text-foreground"
                  }`}
                >
                  <span className="p-unskew inline-flex items-center gap-1.5">
                    New Units
                    <span className="opacity-70">{newUnits.length}</span>
                  </span>
                </button>
              </div>

              <Link
                to="/value-list"
                className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              >
                All <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>

            <p className="mt-2.5 text-xs text-muted-foreground">
              {watchTab === "shifting"
                ? "Units tagged Rising, Dropping, Unstable, Lowballed, or Hyped."
                : "Recently added units in the New tier."}
            </p>

            <div className="mt-3 flex flex-col gap-2 max-h-[410px] overflow-y-auto custom-scrollbar pr-1">
              {isLoading && units.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="landing-static-bar h-[56px]" />
                ))
              ) : activeWatchList.length > 0 ? (
                activeWatchList.map((unit) => (
                  <Link
                    key={unit.id}
                    to={`/unit/${encodeURIComponent(unit.id)}`}
                    className="group flex items-center gap-3 border border-border-strong hover:border-foreground bg-background px-3 py-2 transition-colors duration-100"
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
                <p className="text-xs text-muted-foreground py-6">
                  {watchTab === "shifting"
                    ? "No units are tagged rising, dropping, or unstable right now."
                    : "No new units listed right now."}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function TeamSection() {
  const { credits } = useUnits();

  const founders = useMemo(() => {
    const src = credits?.foundedBy?.length
      ? credits.foundedBy
      : DEFAULT_CREDITS.foundedBy;
    return Array.from(new Set(src.map((n) => n.trim()).filter(Boolean)));
  }, [credits?.foundedBy]);

  const valueListTeam = useMemo(() => {
    const src = credits?.valueListTeam?.length
      ? credits.valueListTeam
      : DEFAULT_CREDITS.valueListTeam;
    return Array.from(new Set(src.map((n) => n.trim()).filter(Boolean)));
  }, [credits?.valueListTeam]);

  const qaTeam = useMemo(() => {
    const src = credits?.qualityAssurance?.length
      ? credits.qualityAssurance
      : DEFAULT_CREDITS.qualityAssurance;
    return Array.from(new Set(src.map((n) => n.trim()).filter(Boolean)));
  }, [credits?.qualityAssurance]);

  return (
    <section
      id="community"
      className="relative scroll-mt-16 py-14 sm:py-18 bg-card/40 border-b border-border"
    >
      <div className="landing-container">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="font-black italic uppercase tracking-[-0.03em] text-2xl sm:text-4xl text-foreground leading-none">
              The People Behind The List
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] text-muted-foreground max-w-xl">
              Synced straight from the Value List spreadsheet and maintained by
              community traders.
            </p>
          </div>

          <Link
            to="/home#section-credits"
            className="inline-flex self-start sm:self-auto p-skew border-2 border-foreground bg-card hover:bg-foreground hover:text-background text-foreground px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors duration-100"
          >
            <span className="p-unskew inline-flex items-center gap-1.5">
              Full Credits <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT: Developer Card */}
          <div className="lg:col-span-5 border-2 border-foreground bg-card overflow-hidden">
            <div className="aspect-[4/3] w-full bg-card-elevated overflow-hidden border-b-2 border-foreground">
              <LandingArtwork
                name="community-feature.webp"
                alt="Raven, Web Developer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Web Developer
              </span>
              <div className="flex items-baseline justify-between gap-2 mt-1">
                <h3 className="font-black italic uppercase tracking-tight text-2xl text-foreground">
                  Raven
                </h3>
                <span className="font-mono text-xs text-muted-foreground">
                  @Reiyven
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                Builds and maintains the website, Trade Analyzer, Vault Trade
                Finder, and community trading tools.
              </p>
            </div>
          </div>

          {/* RIGHT: Live Synced Spreadsheet Credits */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div>
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2.5">
                List Founders
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {founders.map((name) => (
                  <div
                    key={`founder-${name}`}
                    className="border-2 border-foreground bg-card px-4 py-3"
                  >
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Founder
                    </span>
                    <div className="mt-1 font-black italic uppercase tracking-tight text-lg text-foreground">
                      {name}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2.5">
                Value List Team ({valueListTeam.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {valueListTeam.map((name) => (
                  <span
                    key={`team-${name}`}
                    className="border border-border-strong bg-card px-3.5 py-2 font-black italic uppercase tracking-tight text-sm text-foreground"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>

            {qaTeam.length > 0 && (
              <div>
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2.5">
                  Quality Assurance ({qaTeam.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {qaTeam.map((name) => (
                    <span
                      key={`qa-${name}`}
                      className="border border-border bg-background px-2.5 py-1 font-mono text-xs text-muted-foreground"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="border border-border-strong bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="w-5 h-5 text-foreground shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                  Values and market tags are community estimates based on live
                  trades, not official Roblox or developer prices.
                </p>
              </div>

              <a
                href={DISCORD_INVITE}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex p-skew bg-foreground hover:opacity-90 text-background border border-foreground px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider transition-opacity duration-100"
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

function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-background py-14 sm:py-18 border-b-2 border-foreground">
      <BrandLogo className="pointer-events-none select-none absolute -right-10 -bottom-14 w-[240px] h-[240px] text-foreground/[0.04] -rotate-[12deg]" />

      <div className="landing-container relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-7">
        <div>
          <h2 className="font-black italic uppercase tracking-[-0.04em] text-3xl sm:text-5xl text-foreground leading-[0.95]">
            BECOME A GOATED TRADER.
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-muted-foreground max-w-xl">
            Check the latest values, test offers in the Analyzer, or match
            player ads straight from your Vault.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/value-list"
            className="landing-cta bg-foreground text-background border-2 border-foreground px-5 py-3 font-black italic uppercase tracking-wide text-sm shadow-[4px_4px_0_rgba(0,0,0,0.35)]"
          >
            <span className="inline-flex items-center gap-2">
              <span>Open Value List</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>

          <Link
            to="/trading-ads"
            className="landing-cta bg-card hover:bg-foreground text-foreground hover:text-background border-2 border-border-strong hover:border-foreground px-5 py-3 font-black italic uppercase tracking-wide text-sm"
          >
            <span className="inline-flex items-center gap-2">
              <span>Browse Trading Ads</span>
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
    <footer className="bg-background py-9">
      <div className="landing-container flex flex-col gap-5">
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
            className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-wider"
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

        <div className="border-t border-border pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-muted-foreground">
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
        <UnitSearchSection isLight={isLight} />
        <ToolsSection />
        <RecentUpdatesSection isLight={isLight} />
        <TeamSection />
        <FinalCta />
      </main>

      <LandingFooter />
    </div>
  );
}
