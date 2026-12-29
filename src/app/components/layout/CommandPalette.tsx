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
import { GRID_STATUS_CFG, TIER_CONFIG } from "../../../data";
import { getTier, triggerHaptic } from "../../../data/helpers";
import { MasterUnit } from "../../../types";
import { UnitAvatar } from "../shared/UnitAvatar";
import { BrandLogo } from "../shared/BrandLogo";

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
    desc: "Your profile, active ads, and settings",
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
    desc: "Show or hide the trade calculator dock (Ctrl+J)",
  },
  {
    id: "acad-sandbox",
    label: "Academy: Checklist",
    icon: GiGraduateCap,
    action: "sandbox",
    type: "academy",
    desc: "Track your trading checklist",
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

function getNumericUnitValue(unit: MasterUnit): number {
  if (typeof unit.value === "number") return unit.value;
  if (typeof unit.valueMin === "number" && unit.valueMin > 0) {
    return unit.valueMin;
  }
  return 0;
}

function isOwnerChoice(unit: MasterUnit): boolean {
  return (
    unit.value === "owner" ||
    unit.valueDisplay === "Owner's Choice" ||
    unit.valueDisplay === "O/C"
  );
}

function formatUnitValue(unit: MasterUnit): string {
  if (isOwnerChoice(unit)) return "O/C";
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
    const timer = window.setTimeout(() => inputRef.current?.focus(), 16);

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
        handleAddUnitToTrade(
          unit,
          e.key.toLowerCase() === "g" ? "give" : "get"
        );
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
      className="fixed inset-0 z-[100030] flex justify-center items-start pt-[9vh] sm:pt-[11vh] px-3 sm:px-4 font-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      {/* Fast zero-blur dark backdrop */}
      <div
        className="absolute inset-0 bg-black/78 animate-fade-in"
        onClick={() => setCommandPaletteOpen(false)}
        aria-hidden="true"
      />

      {/* Double-frame Persona Cutout Command Terminal */}
      <div className="relative z-10 w-full max-w-[620px] animate-popover-in">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[7px] translate-y-[7px] border border-foreground/30 bg-foreground/12 p-slash-bg pointer-events-none"
        />

        <div className="relative bg-card border-2 border-foreground p-cut-sm flex flex-col overflow-hidden">
          <BrandLogo className="pointer-events-none select-none absolute -right-10 -bottom-10 w-44 h-44 text-foreground/[0.035] -rotate-[14deg] z-0" />

          {/* Search Input Header */}
          <div className="relative z-10 flex items-center px-4 h-[56px] border-b-2 border-foreground gap-3 bg-background p-halftone">
            <span className="p-skew w-7 h-7 bg-foreground text-background flex items-center justify-center shrink-0">
              <Search className="w-3.5 h-3.5 p-unskew" aria-hidden="true" />
            </span>

            <input
              id="command-palette-input"
              name="command_query"
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search units, pages, or commands..."
              className="flex-1 bg-transparent border-none outline-none text-[14.5px] font-medium text-foreground placeholder:text-muted-foreground min-w-0"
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
                className="p-1.5 border border-border-strong hover:border-foreground text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(false)}
              aria-label="Close Command Palette"
              className="p-skew px-2 py-0.5 bg-card hover:bg-[#b91c1c] border border-border-strong hover:border-[#dc2626] text-[10px] font-mono font-bold uppercase text-muted-foreground hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <span className="p-unskew block leading-none">ESC</span>
            </button>
          </div>

          {/* Results */}
          <div
            id="command-options"
            ref={listRef}
            role="listbox"
            className="relative z-10 max-h-[min(410px,62vh)] overflow-y-auto custom-scrollbar p-2.5 flex flex-col gap-1"
          >
            {items.length === 0 ? (
              <div
                className="py-10 px-6 text-center flex flex-col items-center gap-3 text-muted-foreground text-[13px]"
                role="option"
                aria-selected="false"
              >
                <span className="font-mono text-xs uppercase tracking-wider">
                  No units or commands matched &ldquo;{query}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="p-skew p-hard-press px-3.5 py-1.5 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                >
                  <span className="p-unskew block">Clear Search</span>
                </button>
              </div>
            ) : (
              <>
                {/* Units Section */}
                {matchedUnits.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <div className="px-2 pt-1 pb-1 flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                        ◆ UNITS
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                        {matchedUnits.length} FOUND
                      </span>
                    </div>

                    {matchedUnits.map((unit, idx) => {
                      const isSelected = idx === selectedIndex;
                      const tier = getTier(unit);
                      const tierBg = TIER_CONFIG[tier]?.badgeColor || "#71717a";
                      const statusCfg = unit.status
                        ? GRID_STATUS_CFG[
                            unit.status as keyof typeof GRID_STATUS_CFG
                          ]
                        : null;
                      const oc = isOwnerChoice(unit);

                      return (
                        <div
                          key={`unit-${unit.id}`}
                          id={`unit-${unit.id}`}
                          data-palette-index={idx}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleInspectUnit(unit)}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          className={`w-full flex items-center gap-3 px-2.5 py-2 border transition-all duration-100 cursor-pointer ${
                            isSelected
                              ? "bg-foreground text-background border-foreground translate-x-[2px]"
                              : "bg-background/60 text-foreground border-transparent hover:border-border-strong"
                          }`}
                        >
                          <div className="relative w-9 h-9 rounded-[2px] overflow-hidden border border-border-strong bg-muted shrink-0">
                            <UnitAvatar
                              unitId={unit.id}
                              unitName={unit.name}
                              imageUrl={unit.imageUrl}
                              fallbackClassName="absolute inset-0 flex items-center justify-center text-white text-[10px] font-bold z-0"
                            />
                          </div>

                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[13px] font-black italic uppercase tracking-tight truncate">
                                {unit.name}
                              </span>
                              <span
                                className="p-skew px-1.5 py-[1px] text-[9px] font-mono font-bold uppercase text-white shrink-0"
                                style={{ backgroundColor: tierBg }}
                              >
                                <span className="p-unskew block game-text-outline leading-none">
                                  {tier}
                                </span>
                              </span>
                              {statusCfg && (
                                <span
                                  className="hidden sm:inline-flex game-skew px-1.5 py-[1px] rounded-[2px] font-mono font-bold uppercase text-[8.5px] shrink-0"
                                  style={{
                                    background: statusCfg.bg,
                                    border: `1px solid ${statusCfg.border}`,
                                    color: "#ffffff",
                                  }}
                                >
                                  <span className="game-unskew game-text-outline leading-none">
                                    {statusCfg.label}
                                  </span>
                                </span>
                              )}
                            </div>
                            {unit.subtitle && (
                              <span
                                className={`text-[11px] font-mono truncate ${
                                  isSelected
                                    ? "text-background/70"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {unit.subtitle}
                              </span>
                            )}
                          </div>

                          <span
                            className={`font-mono text-[12.5px] font-black tabular-nums shrink-0 ${
                              oc
                                ? "bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent italic"
                                : ""
                            }`}
                          >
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
                              className={`p-skew h-6 px-2 border text-[10px] font-mono font-black uppercase transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-background text-foreground border-background hover:bg-give hover:text-give-foreground hover:border-give"
                                  : "bg-card text-muted-foreground border-border-strong hover:border-foreground hover:text-foreground"
                              }`}
                            >
                              <span className="p-unskew block">+Give</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddUnitToTrade(unit, "get");
                              }}
                              title="Add to You Get (Shift+Enter or Alt+T)"
                              className={`p-skew h-6 px-2 border text-[10px] font-mono font-black uppercase transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-background text-foreground border-background hover:opacity-85"
                                  : "bg-card text-muted-foreground border-border-strong hover:border-foreground hover:text-foreground"
                              }`}
                            >
                              <span className="p-unskew block">+Get</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Commands & Pages Section */}
                {matchedCommands.length > 0 && (
                  <div className="flex flex-col gap-1 mt-1">
                    <div className="px-2 pt-1 pb-1">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                        ◆ PAGES & ACTIONS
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
                          className={`w-full flex items-center gap-3 px-2.5 py-2 border transition-all duration-100 text-left focus-visible:outline-none cursor-pointer ${
                            isSelected
                              ? "bg-foreground text-background border-foreground translate-x-[2px]"
                              : "bg-transparent text-muted-foreground border-transparent hover:border-border-strong hover:bg-background/60 hover:text-foreground"
                          }`}
                        >
                          <div
                            className={`p-skew w-7 h-7 border flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? "bg-background border-background text-foreground"
                                : "bg-background border-border-strong text-muted-foreground"
                            }`}
                          >
                            <Icon
                              className="w-3.5 h-3.5 p-unskew"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="flex flex-col flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[13px] font-black italic uppercase tracking-tight ${
                                  isSelected
                                    ? "text-background"
                                    : "text-foreground"
                                }`}
                              >
                                {cmd.label}
                              </span>
                              {showGuestHint && (
                                <span
                                  className={`p-skew text-[9px] font-mono font-bold uppercase px-1.5 py-[1px] border leading-none ${
                                    isSelected
                                      ? "border-background/50 text-background/85"
                                      : "border-border-strong bg-background text-muted-foreground"
                                  }`}
                                >
                                  <span className="p-unskew block">Guest</span>
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[11px] truncate ${
                                isSelected
                                  ? "text-background/75"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {cmd.desc}
                            </span>
                          </div>
                          {isSelected && (
                            <span className="p-skew px-1.5 py-0.5 bg-background text-foreground text-[9.5px] font-mono font-black uppercase shrink-0">
                              <span className="p-unskew block">↵ Open</span>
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

          {/* Atlus Keycap Footer */}
          <div className="relative z-10 px-4 py-2 border-t-2 border-foreground bg-background flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground font-mono uppercase tracking-wider">
            <div className="flex items-center gap-3">
              <span>
                <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-bold mr-1">
                  ↑↓
                </kbd>
                Move
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-bold mr-1">
                  ↵
                </kbd>
                Open / History
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-3">
              <span>
                <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-bold mr-1">
                  Alt+G
                </kbd>
                Give
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-bold mr-1">
                  ⇧↵
                </kbd>
                Get
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
