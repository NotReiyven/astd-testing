
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  Megaphone,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  DEFAULT_CREDITS,
  useUnitSync,
  useUnits,
} from "../../../context/UnitContext";
import type { MasterUnit } from "../../../types";
import "./landing.css";

const DISCORD_INVITE = "https://discord.gg/aS6RH9nav";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

type UnitSearchFilter =
  | "all"
  | "new"
  | "rising"
  | "dropping"
  | "unobtainable"
  | "owner";

const SEARCH_FILTERS: { id: UnitSearchFilter; label: string }[] = [
  { id: "all", label: "All units" },
  { id: "new", label: "New" },
  { id: "rising", label: "Rising" },
  { id: "dropping", label: "Dropping" },
  { id: "unobtainable", label: "Unobtainable" },
  { id: "owner", label: "Owner's Choice" },
];

function Reveal({ children, className = "", delay = 0 }: RevealProps) {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={elementRef}
      className={`landing-reveal ${isVisible ? "is-visible" : ""} ${className}`.trim()}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}

function ImagePlaceholder({
  name,
  description,
  className = "",
}: {
  name: string;
  description: string;
  className?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  const imagePath = `${import.meta.env.BASE_URL}images/landing/${name}`;
  const isHero = className.includes("landing-hero-art");

  return (
    <div
      className={`landing-image-placeholder ${
        imageFailed ? "is-fallback" : "has-image"
      } ${className}`.trim()}
      role="img"
      aria-label={description}
    >
      {!imageFailed ? (
        <img
          className="landing-image-placeholder__image"
          src={imagePath}
          alt=""
          loading={isHero ? "eager" : "lazy"}
          decoding="async"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <>
          <span className="landing-image-placeholder__label">
            Image unavailable
          </span>
          <span className="landing-image-placeholder__name">{name}</span>
          <span className="landing-image-placeholder__description">
            {description}
          </span>
        </>
      )}
    </div>
  );
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatUnitValue(unit: MasterUnit): string {
  if (unit.valueDisplay?.trim()) return unit.valueDisplay;
  if (unit.value === "owner") return "Owner's choice";
  if (unit.value === "range") return "Value range";
  if (typeof unit.value === "number") return formatNumber(unit.value);
  return "Not listed";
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
      return (
        unit.value === "owner" ||
        unit.valueDisplay?.trim().toLowerCase() === "owner's choice"
      );
    default:
      return true;
  }
}

function formatStatus(status?: string): string {
  if (!status) return "Unlisted";
  return status
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function UnitSearchSection() {
  const { units, isLoading } = useUnits();
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<UnitSearchFilter>("all");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const normalizedQuery = normalizeSearchValue(query);

  const results = useMemo(() => {
    if (normalizedQuery.length === 1) return [];

    return units
      .filter((unit) => matchesUnitFilter(unit, activeFilter))
      .map((unit) => ({ unit, score: scoreUnitMatch(unit, normalizedQuery) }))
      .filter((entry) => Number.isFinite(entry.score))
      .sort(
        (a, b) =>
          a.score - b.score || a.unit.name.localeCompare(b.unit.name)
      )
      .slice(0, 7)
      .map((entry) => entry.unit);
  }, [units, normalizedQuery, activeFilter]);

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

      if (event.key === "Escape" && document.activeElement === inputRef.current) {
        if (query) {
          setQuery("");
        } else {
          inputRef.current?.blur();
        }
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [query]);

  const hasSearchOrFilter = normalizedQuery.length >= 2 || activeFilter !== "all";

  return (
    <section className="landing-section" id="unit-search">
      <div className="landing-container">
        <Reveal>
          <div className="landing-section-heading landing-section-heading--split">
            <div>
              <p className="landing-section-kicker">UNIT DATABASE</p>
              <h2>Find the unit you're looking for</h2>
              <p className="landing-section-copy">
                Search by unit name, ID, or alias. Use the filters to narrow the
                list by the market labels already recorded for each unit.
              </p>
            </div>
            <Link className="landing-text-link" to="/value-list">
              Browse the full list <ArrowUpRight size={16} />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={35}>
          <div className="landing-search-panel">
            <div className="landing-search-box">
              <Search size={19} aria-hidden="true" />
              <input
                ref={inputRef}
                id="landing-unit-search"
                type="search"
                aria-label="Search units by name, ID, or alias"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search a unit, alias, or ID..."
                autoComplete="off"
                spellCheck={false}
                aria-describedby="landing-search-hint"
              />
              <kbd className="landing-search-shortcut" aria-hidden="true">
                /
              </kbd>
              {query && (
                <button
                  className="landing-icon-button"
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <span id="landing-search-hint" className="landing-sr-only">
              Search by unit name, unit ID, or alias. Press / to focus this field.
            </span>

            <div className="landing-search-filters" role="group" aria-label="Filter units">
              {SEARCH_FILTERS.map((filter) => (
                <button
                  className={`landing-filter-chip ${
                    activeFilter === filter.id ? "is-active" : ""
                  }`}
                  type="button"
                  key={filter.id}
                  aria-pressed={activeFilter === filter.id}
                  onClick={() => setActiveFilter(filter.id)}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="landing-search-results" aria-live="polite">
              {normalizedQuery.length === 1 ? (
                <p className="landing-search-hint">
                  Enter one more character to search.
                </p>
              ) : hasSearchOrFilter ? (
                results.length > 0 ? (
                  results.map((unit) => (
                    <Link
                      className="landing-unit-result"
                      key={unit.id}
                      to={`/unit/${encodeURIComponent(unit.id)}`}
                    >
                      <span className="landing-unit-result__image">
                        {unit.imageUrl ? (
                          <img src={unit.imageUrl} alt="" loading="lazy" />
                        ) : (
                          <span aria-hidden="true">{unit.name.slice(0, 1)}</span>
                        )}
                      </span>
                      <span className="landing-unit-result__identity">
                        <strong>{unit.name}</strong>
                        <small>
                          {unit.tier ? `${unit.tier} tier` : "Unit"}
                          {unit.rarity ? ` · ${unit.rarity}★` : ""}
                        </small>
                      </span>
                      {unit.status && (
                        <span
                          className={`landing-signal-tag landing-signal-tag--compact ${
                            unit.isNew ? "is-new" : `is-${unit.status}`
                          }`}
                        >
                          {unit.isNew ? "New" : formatStatus(unit.status)}
                        </span>
                      )}
                      <span className="landing-unit-result__value">
                        <small>Value</small>
                        <strong>{formatUnitValue(unit)}</strong>
                      </span>
                      <ArrowUpRight
                        className="landing-unit-result__arrow"
                        size={16}
                        aria-hidden="true"
                      />
                    </Link>
                  ))
                ) : isLoading ? (
                  <p className="landing-search-hint">Loading the unit list...</p>
                ) : (
                  <div className="landing-search-empty">
                    <strong>No units found.</strong>
                    <span>Try another name or choose a different filter.</span>
                  </div>
                )
              ) : (
                <p className="landing-search-hint">
                  {isLoading
                    ? "Loading the unit list..."
                    : "Type at least two characters, or choose a filter above. Press / to focus search."}
                </p>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function QuickAccessSection() {
  const quickLinks = [
    {
      title: "Value List",
      description: "Look up values, tiers, and unit details.",
      path: "/value-list",
      action: "Browse units",
    },
    {
      title: "Trade Analyzer",
      description: "Compare the value on both sides of a trade.",
      path: "/value-list",
      action: "Open analyzer",
    },
    {
      title: "Trading Ads",
      description: "See offers posted by other ASTD players.",
      path: "/trading-ads",
      action: "Browse ads",
    },
    {
      title: "Inventory",
      description: "Organize owned units and wishlist entries.",
      path: "/inventory",
      action: "Open inventory",
    },
  ];

  return (
    <section className="landing-quick-access" id="quick-access">
      <div className="landing-container">
        <div className="landing-quick-access__heading">
          <div>
            <p className="landing-section-kicker">QUICK ACCESS</p>
            <h2>Go straight to the tools</h2>
          </div>
          <p>Everything starts here. The rest is one step away.</p>
        </div>

        <div className="landing-quick-grid">
          {quickLinks.map((item, index) => (
            <Reveal key={item.title} delay={index * 25}>
              <Link className="landing-quick-link" to={item.path}>
                <span className="landing-quick-link__body">
                  <strong>{item.title}</strong>
                  <small>{item.description}</small>
                  <span className="landing-quick-link__action">
                    {item.action} <ArrowRight size={14} />
                  </span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function parseRecentChangelog(changelog: string[]) {
  const blocks: { title: string; lines: string[] }[] = [];
  let currentBlock = {
    title: "Recent Changes",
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

function MarketSpotlightSection() {
  const { units, changelog, lastUpdated, isLoading, isError } = useUnits();
  const { isSyncing, refetch } = useUnitSync();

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

  const marketSignals = useMemo(
    () =>
      units
        .filter(
          (unit) =>
            unit.isNew ||
            unit.status === "rising" ||
            unit.status === "dropping"
        )
        .slice(0, 4),
    [units]
  );

  const updatedLabel = useMemo(() => {
    if (isError) return "Update unavailable";
    if (isLoading) return "Loading value list...";

    const timestamp = Date.parse(lastUpdated);
    if (!Number.isFinite(timestamp)) return "Update time unavailable";

    return `List updated ${new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(timestamp)}`;
  }, [isError, isLoading, lastUpdated]);

  return (
    <section className="landing-section landing-section--alternate" id="market">
      <div className="landing-container">
        <Reveal>
          <div className="landing-section-heading landing-section-heading--split">
            <div>
              <p className="landing-section-kicker">MARKET UPDATES</p>
              <h2>Market spotlight</h2>
              <p className="landing-section-copy">
                Recent additions and adjustments from the value
                list.
              </p>
            </div>
            <div className="landing-market-update" aria-live="polite">
              <span
                className={`landing-status-dot ${isError ? "is-error" : ""}`}
                aria-hidden="true"
              />
              <span>{updatedLabel}</span>
              <button
                type="button"
                className="landing-icon-button"
                onClick={() => void refetch()}
                disabled={isLoading || isSyncing}
                aria-label="Refresh market data"
                title="Refresh market data"
              >
                <RefreshCw
                  size={15}
                  className={isSyncing ? "is-spinning" : ""}
                />
              </button>
            </div>
          </div>
        </Reveal>

        {isError && (
          <div className="landing-data-notice" role="status">
            The latest update could not be loaded. The list may be showing its
            saved or bundled data.
          </div>
        )}

        <div className="landing-market-grid">
          <Reveal className="landing-market-column" delay={30}>
            <div className="landing-column-heading">
              <div>
                <h3>Recent value-list updates</h3>
                <p>Additions and adjustments.</p>
              </div>
              <Link to="/home" aria-label="View all value-list updates">
                <ArrowUpRight size={16} />
              </Link>
            </div>

            {isLoading ? (
              <p className="landing-empty-copy">Loading updates...</p>
            ) : recentChanges.length > 0 ? (
              <div className="landing-change-groups">
                {recentChanges.map((block, index) => (
                  <div
                    className="landing-change-group"
                    key={`${block.title}-${index}`}
                  >
                    <h4>{block.title}</h4>
                    <ul>
                      {block.lines.slice(0, 4).map((line, lineIndex) => (
                        <li key={`${line}-${lineIndex}`}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="landing-empty-copy">
                No recent value-list changes were returned.
              </p>
            )}

            <Link className="landing-text-link" to="/home">
              View the full update log <ArrowRight size={14} />
            </Link>
          </Reveal>

          <Reveal className="landing-market-column" delay={65}>
            <div className="landing-column-heading">
              <div>
                <h3>Units to check</h3>
                <p>New, rising, or dropping in the current list.</p>
              </div>
              <Link to="/value-list" aria-label="Browse all units">
                <ArrowUpRight size={16} />
              </Link>
            </div>

            {isLoading ? (
              <p className="landing-empty-copy">Loading units...</p>
            ) : marketSignals.length > 0 ? (
              <div className="landing-signal-list">
                {marketSignals.map((unit) => (
                  <Link
                    className="landing-signal-item"
                    key={unit.id}
                    to={`/unit/${encodeURIComponent(unit.id)}`}
                  >
                    <span className="landing-signal-item__unit">
                      {unit.imageUrl ? (
                        <img src={unit.imageUrl} alt="" loading="lazy" />
                      ) : (
                        <span aria-hidden="true">{unit.name.slice(0, 1)}</span>
                      )}
                    </span>
                    <span className="landing-signal-item__details">
                      <strong>{unit.name}</strong>
                      <small>{formatUnitValue(unit)}</small>
                    </span>
                    <span
                      className={`landing-signal-tag ${
                        unit.isNew ? "is-new" : `is-${unit.status || "neutral"}`
                      }`}
                    >
                      {unit.isNew ? "New" : formatStatus(unit.status)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="landing-empty-copy">
                No units are currently tagged as new, rising, or dropping.
              </p>
            )}

            <p className="landing-market-footnote">
              These are current list labels. This feed does not provide a
              before-and-after value snapshot, so no numeric price change is
              implied.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function WhatsNewSection() {
  const { notices, isLoading, isError } = useUnits();
  const visibleNotices = (notices || []).slice(0, 3);

  return (
    <section className="landing-section" id="whats-new">
      <div className="landing-container">
        <Reveal>
          <div className="landing-section-heading landing-section-heading--split">
            <div>
              <p className="landing-section-kicker">LATEST NOTICES</p>
              <h2>What's new</h2>
              <p className="landing-section-copy">
                Recent notices and announcements supplied through the project's
                existing update feed.
              </p>
            </div>
            <Link className="landing-text-link" to="/home">
              Try It Out <ArrowUpRight size={16} />
            </Link>
          </div>
        </Reveal>

        {isLoading ? (
          <div className="landing-notice-list" aria-label="Loading notices">
            <div className="landing-notice-skeleton" />
            <div className="landing-notice-skeleton" />
          </div>
        ) : visibleNotices.length > 0 ? (
          <div className="landing-notice-list">
            {visibleNotices.map((notice, index) => (
              <Reveal key={`${notice.title}-${notice.date || index}`} delay={index * 30}>
                <article className="landing-notice-row">
                  <div className="landing-notice-row__meta">
                    <span>Notice</span>
                    {notice.date && <span>{notice.date}</span>}
                  </div>
                  <div className="landing-notice-row__content">
                    <h3>{notice.title}</h3>
                    <p>{notice.content}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="landing-notice-empty" role="status">
            <Megaphone size={19} aria-hidden="true" />
            <div>
              <strong>{isError ? "Notices are unavailable." : "No notices have been posted."}</strong>
              <p>
                {isError
                  ? "The latest update feed could not be refreshed."
                  : "New announcements will appear here when the update feed has entries."}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function CommunitySpotlightSection() {
  const { credits } = useUnits();

  const contributors = credits?.valueListTeam?.length
    ? credits.valueListTeam
    : DEFAULT_CREDITS.valueListTeam;
  const founders = credits?.foundedBy?.length
    ? credits.foundedBy
    : DEFAULT_CREDITS.foundedBy;

  const featuredContributors = Array.from(
    new Set(contributors.map((name) => name.trim()).filter(Boolean))
  ).slice(0, 8);
  const featuredFounders = Array.from(
    new Set(founders.map((name) => name.trim()).filter(Boolean))
  ).slice(0, 2);

  return (
    <section className="landing-section" id="community">
      <div className="landing-container">
        <Reveal>
          <div className="landing-section-heading landing-section-heading--split">
            <div>
              <p className="landing-section-kicker">THE PEOPLE BEHIND THE LIST</p>
              <h2>Community spotlight</h2>
              <p className="landing-section-copy">
                Built for ASTD traders and maintained by community contributors,
                economy researchers, and platform builders.
              </p>
            </div>
            <Link className="landing-text-link" to="/home#section-credits">
              Full credits <ArrowUpRight size={16} />
            </Link>
          </div>
        </Reveal>

        <div className="landing-community-layout">
          <div className="landing-community-stack">
            <Reveal delay={25}>
              <article className="landing-developer-card">
                <div className="landing-developer-card__header">
                  <span className="landing-community-badge landing-community-badge--dev">
                    Web Developer
                  </span>
                  <span className="landing-developer-card__handle">
                    @Reiyven
                  </span>
                </div>
                <h3>Raven</h3>
                <p className="landing-developer-card__bio">
                  Maintains the web platform, Trade Analyzer, smart parser, and
                  live value list tools for the ASTD trading community.
                </p>
              </article>
            </Reveal>

            <Reveal delay={55}>
              <div className="landing-community-list">
                {featuredFounders.map((name) => (
                  <div
                    className="landing-community-person landing-community-person--founder"
                    key={`founder-${name}`}
                  >
                    <span className="landing-community-role landing-community-role--founder">
                      Founder
                    </span>
                    <strong>{name}</strong>
                  </div>
                ))}
                {featuredContributors.map((name) => (
                  <div
                    className="landing-community-person"
                    key={`contributor-${name}`}
                  >
                    <span className="landing-community-role">
                      Value List Team
                    </span>
                    <strong>{name}</strong>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal className="landing-community-portrait-wrap" delay={75}>
            <div className="landing-community-portrait">
              <ImagePlaceholder
                name="community-feature.webp"
                description="Raven, Web Developer"
                className="landing-community-art"
              />
              <div className="landing-community-portrait__caption">
                <span className="landing-community-badge landing-community-badge--dev">
                  Web Developer
                </span>
                <strong>Raven</strong>
              </div>
            </div>
          </Reveal>
        </div>

        <Reveal delay={90}>
          <div className="landing-community-note">
            <ShieldCheck size={17} aria-hidden="true" />
            <p>
              Unit values and market tags are community estimates. They are not
              official Roblox or game developer prices.
            </p>
            <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">
              Join the Discord <ExternalLink size={14} />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const FEATURES = [
  {
    number: "01",
    title: "Value List",
    description:
      "Search unit values, tiers, demand, liquidity, and obtainability in one place.",
    image: "feature-value-list.webp",
    path: "/value-list",
    action: "Open Value List",
  },
  {
    number: "02",
    title: "Trade Analyzer",
    description:
      "Build both sides of a trade, adjust quantities, and compare the totals.",
    image: "feature-trade-analyzer.webp",
    path: "/value-list",
    action: "Open the Analyzer",
  },
  {
    number: "03",
    title: "Trading Ads",
    description:
      "Browse offers from other players and find people to trade with.",
    image: "feature-trading-ads.webp",
    path: "/trading-ads",
    action: "Browse Ads",
  },
  {
    number: "04",
    title: "Vault Showcase",
    description:
      "Keep track of the units you own and the units you want.",
    image: "feature-inventory.webp",
    path: "/inventory",
    action: "Open Inventory",
  },
  {
    number: "05",
    title: "Trading Academy",
    description:
      "Read the guides and learn how the trading tools work.",
    image: "feature-academy.webp",
    path: "/tutorial",
    action: "Open Academy",
  },
];

function FeatureShowcaseSection() {
  return (
    <section className="landing-section landing-section--alternate" id="features">
      <div className="landing-container">
        <Reveal>
          <div className="landing-section-heading">
            <p className="landing-section-kicker">WHAT YOU CAN DO</p>
            <h2>Tools for ASTD trading</h2>
            <p className="landing-section-copy">
              Start with public market information, then use the tools to
              organize and compare your trades. Some features require a Discord
              account.
            </p>
          </div>
        </Reveal>

        <div className="landing-feature-list">
          {FEATURES.map((feature, index) => (
            <Reveal key={feature.number} delay={index * 25}>
              <article className="landing-feature-row">
                <ImagePlaceholder
                  name={feature.image}
                  description={`${feature.title} screenshot`}
                  className="landing-feature-image"
                />
                <div className="landing-feature-copy">
                  <span className="landing-feature-number">{feature.number}</span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <Link className="landing-text-link" to={feature.path}>
                    {feature.action} <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="landing-navbar">
      <div className="landing-container landing-navbar__inner">
        <Link className="landing-brand" to="/" onClick={closeMenu}>
          ASTD Value List
        </Link>

        <nav className="landing-nav-links" aria-label="Main navigation">
          <a href="#unit-search">Find a unit</a>
          <a href="#market">Market</a>
          <a href="#whats-new">What's new</a>
          <a href="#features">Features</a>
          <a href="#community">Community</a>
        </nav>

        <div className="landing-navbar__actions">
          <a
            className="landing-nav-discord"
            href={DISCORD_INVITE}
            target="_blank"
            rel="noopener noreferrer"
          >
            Discord <ExternalLink size={14} />
          </a>
          <Link className="landing-button landing-button--small" to="/home">
            Try It Out <ArrowUpRight size={15} />
          </Link>
        </div>

        <button
          className="landing-mobile-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="landing-mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      {menuOpen && (
        <nav
          className="landing-mobile-menu"
          id="landing-mobile-menu"
          aria-label="Mobile navigation"
        >
          <a href="#unit-search" onClick={closeMenu}>Find a unit</a>
          <a href="#market" onClick={closeMenu}>Market</a>
          <a href="#whats-new" onClick={closeMenu}>What's new</a>
          <a href="#features" onClick={closeMenu}>Features</a>
          <a href="#community" onClick={closeMenu}>Community</a>
          <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">
            Discord <ExternalLink size={14} />
          </a>
          <Link to="/home" onClick={closeMenu}>Try It Out</Link>
        </nav>
      )}
    </header>
  );
}

function LandingHero() {
  const { units, isLoading } = useUnits();

  return (
    <section className="landing-hero">
      <div className="landing-hero__decor" aria-hidden="true">
        <span className="landing-hero__ring landing-hero__ring--outer" />
        <span className="landing-hero__ring landing-hero__ring--inner" />
        <span className="landing-hero__diamond" />
        <span className="landing-hero__beam" />
        <span className="landing-hero__crosshair landing-hero__crosshair--tl" />
        <span className="landing-hero__crosshair landing-hero__crosshair--br" />
      </div>
      <div className="landing-container landing-hero__grid">
        <div className="landing-hero__content">
          <p className="landing-hero__eyebrow landing-hero__eyebrow--pill">
            ALL STAR TOWER DEFENSE TRADING TOOLS
          </p>
          <h1>
            ASTD Value List
            <span>Become a GOATED Trader.</span>
          </h1>
          <p className="landing-hero__copy">
            Look up community-estimated unit values, compare both sides of a
            trade, and keep your collection organized. The tools you need for
            ASTD trading, together in one place. Thank us later.
          </p>
          <div className="landing-hero__actions">
            <Link className="landing-button" to="/value-list">
              Explore the Value List <ArrowRight size={16} />
            </Link>
            <Link className="landing-button landing-button--secondary" to="/home">
              Try It Out
            </Link>
          </div>

          <div className="landing-hero__stats" aria-label="Live platform overview">
            <div className="landing-hero__stat">
              <strong>{isLoading && units.length === 0 ? "—" : formatNumber(units.length)}</strong>
              <small>Tracked units</small>
            </div>
            <div className="landing-hero__stat">
              <strong>5 min</strong>
              <small>Sheet auto-sync</small>
            </div>
          </div>

          <p className="landing-hero__note">
            An independent community resource. Values are estimates, not
            official prices.
          </p>
        </div>

        <div className="landing-hero__visual">
          <div className="landing-hero__frame">
            <ImagePlaceholder
              name="hero-art.webp"
              description="Main ASTD character artwork. Recommended aspect ratio: 16:10."
              className="landing-hero-art"
            />
            <div className="landing-hero__caption-bar">
              <span className="landing-hero__caption-tag">Live Sheet Sync</span>
              <span className="landing-hero__image-caption">ASTD VALUE LIST</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FinalCtaSection() {
  return (
    <section className="landing-final-cta">
      <div className="landing-container landing-final-cta__inner">
        <div>
          <p className="landing-section-kicker">READY TO TRADE?</p>
          <h2>Jump straight into the live market.</h2>
          <p>
            Search verified values, test deals in the Trade Analyzer, or browse
            live community offers.
          </p>
        </div>
        <div className="landing-final-cta__actions">
          <Link className="landing-button" to="/value-list">
            Explore Value List <ArrowRight size={16} />
          </Link>
          <Link className="landing-button landing-button--secondary" to="/trading-ads">
            Browse Trading Ads
          </Link>
        </div>
      </div>
    </section>
  );
}

function LandingFooter() {
  return (
    <footer className="landing-footer">
      <div className="landing-container">

        <div className="landing-footer__links">
          <Link to="/home">Home</Link>
          <Link to="/value-list">Value List</Link>
          <Link to="/trading-ads">Trading Ads</Link>
          <Link to="/inventory">Inventory</Link>
          <Link to="/tutorial">Academy</Link>
          <Link to="/terms-of-service">Terms</Link>
          <Link to="/privacy-policy">Privacy</Link>
          <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">
            Discord <ExternalLink size={13} />
          </a>
        </div>

        <div className="landing-footer__bottom">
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
  return (
    <div className="landing-page">
      <div className="landing-page__frame">
        <div className="landing-ad-rail landing-ad-rail--left" />
        <div className="landing-page__center">
          <LandingNavbar />

          <main>
            <LandingHero />
            <QuickAccessSection />
            <UnitSearchSection />
            <MarketSpotlightSection />
            <WhatsNewSection />
            <FeatureShowcaseSection />
            <CommunitySpotlightSection />
            <FinalCtaSection />
          </main>

          <LandingFooter />
        </div>
        <div className="landing-ad-rail landing-ad-rail--right" />
      </div>
    </div>
  );
}
