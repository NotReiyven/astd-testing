import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { Search, Calculator, X } from "lucide-react";
import {
  GiCastle,
  GiScrollUnfurled,
  GiTrade,
  GiBackpack,
  GiCharacter,
  GiRingingBell,
  GiOpenBook,
  GiWaxSeal,
  GiGraduateCap,
  GiTreasureMap,
  GiSettingsKnobs,
} from "react-icons/gi";
import { useLayoutStore } from "../../../store/useLayoutStore";
import { useAuthStore } from "../../../store/useAuthStore";
import { useToastStore } from "../../../store/useToastStore";
import { useTradeStore } from "../../../store/useTradeStore";
import { useHistoryModalStore } from "../../../store/useHistoryModalStore";
import { useUnits } from "../../../context/UnitContext";
import { getTier, triggerHaptic } from "../../../data/helpers";
import { MasterUnit } from "../../../types";
import { UnitAvatar } from "../shared/UnitAvatar";
import { UnitStatusBadge } from "../shared/UnitStatusBadge";

type CommandDef = {
  id: string;
  label: string;
  icon: React.ElementType;
  action: string;
  type: "navigate" | "action" | "academy";
  desc: string;
};

type PaletteItem =
  | { kind: "unit"; unit: MasterUnit }
  | { kind: "command"; cmd: CommandDef };

const COMMANDS: CommandDef[] = [
  {
    id: "nav-vl",
    label: "Value List",
    icon: GiScrollUnfurled,
    action: "value-list",
    type: "navigate",
    desc: "Browse live unit values, demand tags, and tiers",
  },
  {
    id: "nav-ads",
    label: "Trading Ads",
    icon: GiTrade,
    action: "trading-ads",
    type: "navigate",
    desc: "View community trade listings and offers",
  },
  {
    id: "nav-inv",
    label: "My Vault",
    icon: GiBackpack,
    action: "inventory",
    type: "navigate",
    desc: "Manage your personal collection and wishlist",
  },
  {
    id: "nav-home",
    label: "Home",
    icon: GiCastle,
    action: "home",
    type: "navigate",
    desc: "Market announcements and value updates",
  },
  {
    id: "nav-profile",
    label: "Trader Profile",
    icon: GiCharacter,
    action: "profile",
    type: "navigate",
    desc: "Identity, active listings, and settings",
  },
  {
    id: "nav-notif",
    label: "Notifications",
    icon: GiRingingBell,
    action: "notifications",
    type: "navigate",
    desc: "Trade replies, value alerts, and notices",
  },
  {
    id: "nav-notices",
    label: "Extra Notices",
    icon: GiWaxSeal,
    action: "extra-notices",
    type: "navigate",
    desc: "Trading rules, exceptions, and advisories",
  },
  {
    id: "tool-calc",
    label: "Toggle Trade Analyzer",
    icon: Calculator,
    action: "toggle-analyzer",
    type: "action",
    desc: "Show or hide the trade calculator dock (⌘J)",
  },
  {
    id: "acad-sandbox",
    label: "Academy: Checklist",
    icon: GiGraduateCap,
    action: "sandbox",
    type: "academy",
    desc: "View your certification progress",
  },
  {
    id: "acad-mock",
    label: "Academy: Mock Trades",
    icon: GiTreasureMap,
    action: "simulator",
    type: "academy",
    desc: "Practice evaluating real trade scenarios",
  },
  {
    id: "acad-theory",
    label: "Academy: Market Theory",
    icon: GiOpenBook,
    action: "theory",
    type: "academy",
    desc: "Learn rarity, liquidity, and market signals",
  },
  {
    id: "acad-dict",
    label: "Academy: Dictionary",
    icon: GiSettingsKnobs,
    action: "dictionary",
    type: "academy",
    desc: "Inspect smart parser aliases and terms",
  },
];

const TIER_DOT_COLORS: Record<string, string> = {
  New: "#eab308",
  S: "#dd7e6b",
  A: "#a855f7",
  B: "#3b82f6",
  C: "#22c55e",
  Pure: "#9ca3af",
  Oddities: "#8b5cf6",
  Untiered: "#71717a",
};

function getNumericUnitValue(unit: MasterUnit): number {
  if (typeof unit.value === "number") return unit.value;
  if (typeof unit.valueMin === "number" && unit.valueMin > 0) {
    return unit.valueMin;
  }
  return 0;
}

function formatUnitValue(unit: MasterUnit): string {
  if (unit.value === "owner") return "O/C";
  if (unit.value === "range") {
    return unit.valueDisplay || `${(unit.valueMin ?? 0).toLocaleString()}+`;
  }
  return unit.value.toLocaleString();
}

export function CommandPalette() {
  const commandPaletteOpen = useLayoutStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useLayoutStore((s) => s.setCommandPaletteOpen);
  const profile = useAuthStore((s) => s.profile);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const addToast = useToastStore((s) => s.addToast);
  const addCard = useTradeStore((s) => s.addCard);
  const openHistoryModal = useHistoryModalStore((s) => s.openModal);
  const { units } = useUnits();

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const trimmedQuery = query.trim().toLowerCase();

  const matchedUnits = useMemo(() => {
    if (!trimmedQuery) return [];
    const scored: { unit: MasterUnit; rank: number; value: number }[] = [];

    for (const unit of units) {
      const name = unit.name.toLowerCase();
      const subtitle = (unit.subtitle || "").toLowerCase();
      const id = unit.id.toLowerCase();
      const aliases = (unit.aliases || []).map((a) => a.toLowerCase());

      let rank = 99;
      if (name === trimmedQuery) rank = 0;
      else if (name.startsWith(trimmedQuery)) rank = 1;
      else if (aliases.some((a) => a === trimmedQuery)) rank = 2;
      else if (name.includes(trimmedQuery)) rank = 3;
      else if (aliases.some((a) => a.includes(trimmedQuery))) rank = 4;
      else if (subtitle.includes(trimmedQuery) || id.includes(trimmedQuery)) {
        rank = 5;
      }

      if (rank < 99) {
        scored.push({ unit, rank, value: getNumericUnitValue(unit) });
      }
    }

    scored.sort((a, b) => a.rank - b.rank || b.value - a.value);
    return scored.slice(0, 8).map((s) => s.unit);
  }, [units, trimmedQuery]);

  const matchedCommands = useMemo(() => {
    if (!trimmedQuery) return COMMANDS;
    return COMMANDS.filter(
      (c) =>
        c.label.toLowerCase().includes(trimmedQuery) ||
        c.desc.toLowerCase().includes(trimmedQuery)
    );
  }, [trimmedQuery]);

  const items: PaletteItem[] = useMemo(() => {
    const out: PaletteItem[] = [];
    for (const unit of matchedUnits) out.push({ kind: "unit", unit });
    for (const cmd of matchedCommands) out.push({ kind: "command", cmd });
    return out;
  }, [matchedUnits, matchedCommands]);

  useEffect(() => {
    if (!commandPaletteOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    setQuery("");
    setSelectedIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);

    return () => {
      window.clearTimeout(timer);
      previousFocusRef.current?.focus();
    };
  }, [commandPaletteOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [trimmedQuery]);

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-palette-index="${selectedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const executeCommand = useCallback(
    (cmd: CommandDef) => {
      setCommandPaletteOpen(false);
      triggerHaptic("light");
      if (cmd.type === "navigate") {
        if (cmd.action === "inventory" && !profile) {
          addToast(
            "Browsing My Vault in Guest mode. Sign in with Discord to sync your collection.",
            "info",
            {
              action: {
                label: "Sign in",
                onClick: () => {
                  void loginWithDiscord();
                },
              },
            }
          );
        }
        window.document.dispatchEvent(
          new CustomEvent("navigate", { detail: cmd.action })
        );
      } else if (cmd.type === "action") {
        window.dispatchEvent(new Event(cmd.action));
      } else if (cmd.type === "academy") {
        window.document.dispatchEvent(
          new CustomEvent("navigate", { detail: "tutorial" })
        );
        setTimeout(
          () =>
            window.dispatchEvent(
              new CustomEvent("set-tutorial-tab", { detail: cmd.action })
            ),
          50
        );
      }
    },
    [setCommandPaletteOpen, profile, addToast, loginWithDiscord]
  );

  const handleInspectUnit = useCallback(
    (unit: MasterUnit) => {
      setCommandPaletteOpen(false);
      triggerHaptic("light");
      openHistoryModal(unit.id);
    },
    [setCommandPaletteOpen, openHistoryModal]
  );

  const handleAddUnitToTrade = useCallback(
    (unit: MasterUnit, side: "give" | "get") => {
      const value = getNumericUnitValue(unit);
      addCard(side, {
        id: unit.id,
        name: unit.name,
        subtitle: unit.subtitle,
        value,
        qty: 1,
      });
      window.dispatchEvent(
        new CustomEvent("trade-added", {
          detail: { name: unit.name, type: side },
        })
      );
      setCommandPaletteOpen(false);
    },
    [addCard, setCommandPaletteOpen]
  );

  useEffect(() => {
    if (!commandPaletteOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        if (items.length === 0) return;
        e.preventDefault();
        setSelectedIndex((p) => (p + 1) % items.length);
      } else if (e.key === "ArrowUp") {
        if (items.length === 0) return;
        e.preventDefault();
        setSelectedIndex((p) => (p - 1 + items.length) % items.length);
      } else if (e.key === "Enter" && items[selectedIndex]) {
        e.preventDefault();
        const item = items[selectedIndex];
        if (item.kind === "unit") {
          if (e.shiftKey) {
            handleAddUnitToTrade(item.unit, "get");
          } else {
            handleInspectUnit(item.unit);
          }
        } else {
          executeCommand(item.cmd);
        }
      } else if (
        e.altKey &&
        items[selectedIndex]?.kind === "unit" &&
        (e.key.toLowerCase() === "g" || e.key.toLowerCase() === "t")
      ) {
        e.preventDefault();
        const unit = items[selectedIndex].unit;
        handleAddUnitToTrade(unit, e.key.toLowerCase() === "g" ? "give" : "get");
      } else if (e.key === "Escape") {
        e.preventDefault();
        setCommandPaletteOpen(false);
      } else if (e.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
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

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [
    items,
    selectedIndex,
    commandPaletteOpen,
    executeCommand,
    handleInspectUnit,
    handleAddUnitToTrade,
    setCommandPaletteOpen,
  ]);

  if (!commandPaletteOpen) return null;

  const activeItem = items[selectedIndex];
  const activeDescendantId = activeItem
    ? activeItem.kind === "unit"
      ? `unit-${activeItem.unit.id}`
      : `cmd-${activeItem.cmd.id}`
    : undefined;

  return createPortal(
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[100010] flex justify-center items-start pt-[11vh] px-4 animate-fade-in font-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={() => setCommandPaletteOpen(false)}
        aria-hidden="true"
      />

      <div className="bg-card w-full max-w-[600px] rounded-[12px] border border-border-strong shadow-2xl flex flex-col relative z-10 overflow-hidden animate-popover-in">
        {/* Search Input */}
        <div className="flex items-center px-4 h-[52px] border-b border-border gap-3 bg-card">
          <Search
            className="w-4 h-4 text-muted-foreground shrink-0"
            aria-hidden="true"
          />
          <input
            id="command-palette-input"
            name="command_query"
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search units, pages, or commands…"
            className="flex-1 bg-transparent border-none outline-none text-[14.5px] text-foreground placeholder:text-muted-foreground min-w-0"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-options"
            aria-activedescendant={activeDescendantId}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-1 rounded-[5px] text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <kbd
            translate="no"
            className="text-[10.5px] font-mono text-muted-foreground bg-popover px-1.5 py-0.5 rounded-[4px] border border-border pointer-events-none shrink-0"
          >
            Esc
          </kbd>
        </div>

        {/* Results */}
        <div
          id="command-options"
          ref={listRef}
          role="listbox"
          className="max-h-[390px] overflow-y-auto custom-scrollbar p-2 flex flex-col gap-1"
        >
          {items.length === 0 ? (
            <div
              className="py-10 px-6 text-center flex flex-col items-center gap-3 text-muted-foreground text-[13px]"
              role="option"
              aria-selected="false"
            >
              <span>No units or commands matched &ldquo;{query}&rdquo;.</span>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                className="px-3 py-1.5 rounded-[6px] bg-secondary hover:bg-accent text-foreground border border-border text-[12px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Clear search
              </button>
            </div>
          ) : (
            <>
              {/* Units Section */}
              {matchedUnits.length > 0 && (
                <div className="flex flex-col gap-0.5">
                  <div className="px-2.5 pt-1.5 pb-1 flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Units
                    </span>
                    <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                      {matchedUnits.length} found
                    </span>
                  </div>
                  {matchedUnits.map((unit, idx) => {
                    const isSelected = idx === selectedIndex;
                    const tier = getTier(unit);
                    const dotColor = TIER_DOT_COLORS[tier] || "#71717a";
                    return (
                      <div
                        key={`unit-${unit.id}`}
                        id={`unit-${unit.id}`}
                        data-palette-index={idx}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleInspectUnit(unit)}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-[8px] transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-accent text-foreground ring-1 ring-inset ring-primary/35"
                            : "text-foreground hover:bg-accent/60"
                        }`}
                      >
                        <div className="relative w-8 h-8 rounded-[6px] overflow-hidden border border-border bg-muted shrink-0">
                          <UnitAvatar
                            unitId={unit.id}
                            unitName={unit.name}
                            imageUrl={unit.imageUrl}
                            fallbackClassName="absolute inset-0 flex items-center justify-center text-white text-[10px] font-bold z-0"
                          />
                        </div>

                        <div className="flex flex-col min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[13.5px] font-semibold text-foreground truncate">
                              {unit.name}
                            </span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-popover border border-border text-[10px] font-mono font-semibold text-muted-foreground shrink-0 leading-none">
                              <span
                                aria-hidden="true"
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: dotColor }}
                              />
                              {tier}
                            </span>
                            {unit.status && (
                              <span className="hidden sm:inline-flex shrink-0">
                                <UnitStatusBadge
                                  status={unit.status}
                                  size="sm"
                                  showIcon={false}
                                  showDot
                                  showTooltip={false}
                                />
                              </span>
                            )}
                          </div>
                          {unit.subtitle && (
                            <span className="text-[11.5px] text-muted-foreground truncate">
                              {unit.subtitle}
                            </span>
                          )}
                        </div>

                        <span className="font-mono text-[12.5px] font-semibold text-foreground tabular-nums shrink-0">
                          {formatUnitValue(unit)}
                        </span>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddUnitToTrade(unit, "give");
                            }}
                            title="Add to You Give (Alt+G)"
                            className="h-6 px-2 rounded-[5px] bg-popover hover:bg-give/15 border border-border hover:border-give/50 text-[11px] font-semibold text-muted-foreground hover:text-give transition-colors cursor-pointer"
                          >
                            + Give
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddUnitToTrade(unit, "get");
                            }}
                            title="Add to You Get (Shift+Enter or Alt+T)"
                            className="h-6 px-2 rounded-[5px] bg-popover hover:bg-primary/15 border border-border hover:border-primary/50 text-[11px] font-semibold text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                          >
                            + Get
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Commands & Pages Section */}
              {matchedCommands.length > 0 && (
                <div className="flex flex-col gap-0.5 mt-1">
                  <div className="px-2.5 pt-1.5 pb-1">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Pages & Actions
                    </span>
                  </div>
                  {matchedCommands.map((cmd, cIdx) => {
                    const idx = matchedUnits.length + cIdx;
                    const isSelected = idx === selectedIndex;
                    const showGuestHint = cmd.id === "nav-inv" && !profile;
                    const Icon = cmd.icon;

                    return (
                      <button
                        type="button"
                        key={cmd.id}
                        id={`cmd-${cmd.id}`}
                        data-palette-index={idx}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => executeCommand(cmd)}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-[8px] transition-colors text-left focus-visible:outline-none cursor-pointer ${
                          isSelected
                            ? "bg-accent text-foreground ring-1 ring-inset ring-primary/35"
                            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? "bg-primary/15 border-primary/30 text-primary"
                              : "bg-popover border-border text-muted-foreground"
                          }`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-medium text-foreground">
                              {cmd.label}
                            </span>
                            {showGuestHint && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[4px] border border-border bg-popover text-muted-foreground leading-none">
                                Guest
                              </span>
                            )}
                          </div>
                          <span className="text-[11.5px] text-muted-foreground truncate">
                            {cmd.desc}
                          </span>
                        </div>
                        {isSelected && (
                          <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                            ↵ Open
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 border-t border-border bg-popover/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground font-mono">
          <span>↑↓ Navigate · ↵ Open / History</span>
          <span className="hidden sm:inline">
            Alt+G Give · ⇧↵ Get · Esc Close
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
