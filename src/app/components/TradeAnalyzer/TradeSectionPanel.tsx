// ================================================
// FILE: src/app/components/TradeAnalyzer/TradeSectionPanel.tsx
// ================================================

import { useState, useRef, useEffect, memo, useMemo } from "react";
import { motion, useMotionValue, useTransform, useReducedMotion } from "framer-motion";
import { GiMagnifyingGlass } from "react-icons/gi";
import { TradeCard } from "../../../types";
import { useUnits } from "../../../context/UnitContext";
import { ActiveCardRow } from "./ActiveCardRow";
import { logger } from "../../../lib/logger";

interface TradeSectionPanelProps {
  label: string;
  type: "give" | "get";
  items: TradeCard[];
  isDraggingGlobal: boolean;
  onQtyChange: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onAdd: (card: TradeCard) => void;
  pinnedIds: Set<string>;
  onTogglePin: (id: string) => void;
  onInputFocus?: () => void;
  onInputBlur?: () => void;
  onReorder: (newOrder: TradeCard[]) => void;
  onMoveToOtherSide: (cardId: string) => void;
}

function MagneticCTA({ children, onClick, ariaLabel }: { children: React.ReactNode; onClick: () => void; ariaLabel: string }) {
  const prefersReducedMotion = useReducedMotion();
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const x = useTransform(mouseX, (val) => prefersReducedMotion ? 0 : val * 0.2);
  const y = useTransform(mouseY, (val) => prefersReducedMotion ? 0 : val * 0.2);

  return (
    <motion.button
      className="game-sheen text-[10px] font-mono font-black uppercase tracking-wider px-3 py-1 bg-background border border-border-strong hover:bg-destructive hover:text-destructive-foreground hover:border-destructive hover:shadow-[3px_3px_0_color-mix(in_srgb,var(--foreground)_20%,transparent)] text-muted-foreground cursor-pointer focus-visible:outline-none transition-[background-color,border-color,color,box-shadow]"
      onClick={onClick}
      aria-label={ariaLabel}
      onMouseMove={handleMouseMove as any}
      onMouseLeave={handleMouseLeave}
      style={{ x, y, skewX: -10 }}
      whileTap={!prefersReducedMotion ? { scale: 0.96 } : undefined}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
    >
      <span className="p-unskew block">{children}</span>
    </motion.button>
  );
}

export const TradeSectionPanel = memo(function TradeSectionPanel({
  label,
  type,
  items,
  isDraggingGlobal,
  onQtyChange,
  onRemove,
  onClear,
  onAdd,
  pinnedIds,
  onTogglePin,
  onInputFocus,
  onInputBlur,
  onReorder,
  onMoveToOtherSide,
}: TradeSectionPanelProps) {

  const { units: ALL_UNITS } = useUnits();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [draggedItem, setDraggedItem] = useState<{ id: string; type: string } | null>(null);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [query, open]);

  useEffect(() => {
    const handleFocusSearch = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail === type) {
        setOpen(true);
        setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 50);
      }
    };
    window.addEventListener("focus-trade-search", handleFocusSearch);
    return () =>
      window.removeEventListener("focus-trade-search", handleFocusSearch);
  }, [type]);

  const handleDragStart = (e: React.DragEvent, card: TradeCard, cardType: "give" | "get") => {
    const dataStr = JSON.stringify({ id: card.id, type: cardType });
    e.dataTransfer.setData("trade-card", dataStr);
    e.dataTransfer.setData("text/plain", dataStr); // Fallback for strict browsers
    e.dataTransfer.effectAllowed = "move";
    setDraggedItem({ id: card.id, type: cardType });
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
  };

  const handleDragEnter = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    // Only reorder if dragging within the same list
    if (!draggedItem || draggedItem.type !== type || draggedItem.id === targetId) return;

    const currentItems = [...items];
    const draggedIdx = currentItems.findIndex(c => c.id === draggedItem.id);
    const targetIdx = currentItems.findIndex(c => c.id === targetId);

    if (draggedIdx !== -1 && targetIdx !== -1) {
      const [moved] = currentItems.splice(draggedIdx, 1);
      currentItems.splice(targetIdx, 0, moved);
      onReorder(currentItems);
    }
  };

  const handlePanelDragOver = (e: React.DragEvent) => {
    e.preventDefault();

    // The browser cancels a drop when the target's `dropEffect` is not
    // permitted by the source's `effectAllowed`. In that case the drop
    // event never fires at all, which looks to the user like the panel
    // ignores the drop.
    //
    // Sources in this app:
    //   TierGridCard (value list) -> effectAllowed = "copy"
    //   ActiveCardRow (analyzer)  -> effectAllowed = "move"
    //
    // The previous code hardcoded dropEffect = "move", which silently
    // rejected every value list drag before handlePanelDrop could run.
    // Match dropEffect to whatever the source actually permits.
    const allowed = e.dataTransfer.effectAllowed;
    if (
      allowed === "copy" ||
      allowed === "copyLink" ||
      allowed === "copyMove"
    ) {
      e.dataTransfer.dropEffect = "copy";
    } else if (allowed === "link") {
      e.dataTransfer.dropEffect = "link";
    } else {
      // "move", "linkMove", "all", "uninitialized"
      e.dataTransfer.dropEffect = "move";
    }
  };

  const handlePanelDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggedItem(null);

    const tradeCardData = e.dataTransfer.getData("trade-card") || e.dataTransfer.getData("text/plain");
    if (tradeCardData) {
      try {
        const data = JSON.parse(tradeCardData);
        if (data && data.id && data.type) {
          if (data.type !== type) {
            // Dropped from the other panel
            onMoveToOtherSide(data.id);
          }
          return;
        }
      } catch (err) {
        logger.warn("ASTD-UI-039", "Failed to parse trade-card drop", {
          scope: "TradeSectionPanel",
          action: "handlePanelDrop",
          error: err,
        });
      }
    }

    const rawUnit = e.dataTransfer.getData("unit");
    if (rawUnit) {
      try {
        const u = JSON.parse(rawUnit);
        if (
          !u ||
          typeof u !== "object" ||
          typeof u.id !== "string" ||
          typeof u.value !== "number"
        ) {
          return;
        }

        const existing = items.find((c) => c.id === u.id);
        if (existing) {
          onQtyChange(existing.id, existing.qty + 1);
        } else {
          onAdd({
            id: u.id,
            name: u.name,
            subtitle: u.subtitle,
            value: u.value,
            qty: 1,
          });
        }
      } catch (err) {
        logger.warn("ASTD-UI-038", "Malformed drag-and-drop payload dropped on TradeSectionPanel", {
          scope: "TradeSectionPanel",
          action: "handleDrop",
          metadata: { panelType: type },
          error: err,
        });
      }
    }
  };

  const results = useMemo(() => {
    const q = query.toLowerCase().trim();
    return ALL_UNITS.filter(
      (u) =>
        q === "" ||
        (u.name?.toLowerCase() || "").includes(q) ||
        (u.subtitle?.toLowerCase() || "").includes(q) ||
        u.aliases?.some((a) => a.toLowerCase().includes(q))
    ).slice(0, 6);
  }, [query, ALL_UNITS]);

  const handleAdd = (u: (typeof ALL_UNITS)[0]) => {
    const existing = items.find((i) => i.id === u.id);
    if (existing) {
      onQtyChange(existing.id, existing.qty + 1);
    } else {
      const numericValue = typeof u.value === "number" ? u.value : 0;
      onAdd({
        id: u.id,
        name: u.name,
        subtitle: u.subtitle,
        value: numericValue,
        qty: 1,
      });
    }
    setQuery("");
    setOpen(false);
    searchInputRef.current?.focus();
  };

  const isGive = type === "give";
  const accentColorHex = isGive ? "#FAA61A" : "var(--primary)";

  let dropZoneClasses =
    "relative flex flex-col justify-center rounded-[2px] transition-colors duration-150 w-full min-w-0 ";
  const dropZoneStyle: React.CSSProperties = {
    minHeight: items.length === 0 ? "90px" : "auto",
  };

  if (isDraggingGlobal) {
    dropZoneClasses += "bg-background border-2 border-dashed";
    dropZoneStyle.borderColor = accentColorHex;
  } else if (items.length === 0) {
    dropZoneClasses += "bg-background/70 p-halftone border border-dashed border-border-strong";
  } else {
    dropZoneClasses += "bg-transparent border border-transparent";
  }

  const HighlightedText = ({ text, q }: { text: string; q: string }) => {
    if (!q || !text) return <>{text}</>;
    const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = text.split(new RegExp(`(${escapedQuery})`, "gi"));
    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === q.toLowerCase() ? (
            <span key={i} className="bg-[#FAA61A]/30 text-[#FAA61A] rounded-[2px]">{part}</span>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </>
    );
  };

  return (
    <div className="px-[var(--panel-p)] py-[calc(var(--panel-p)*0.75)] w-full min-w-0">
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`p-skew inline-flex items-center gap-1.5 px-2.5 py-0.5 border text-[11px] font-black italic uppercase tracking-[0.08em] ${
              isGive
                ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                : "bg-background text-foreground border-foreground/60 p-hard-shadow-sm"
            }`}
          >
            <span className="p-unskew flex items-center gap-1.5">
              {isGive && <span className="w-1.5 h-1.5 bg-[#FAA61A] inline-block" />}
              {label}
            </span>
          </span>
          <span className="hidden md:inline-flex p-skew px-1.5 py-[1px] bg-background text-[9px] font-mono font-bold text-muted-foreground ml-1 border border-border-strong">
            <span className="p-unskew">{isGive ? "/" : "\\"}</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          {items.length > 0 && (
            <MagneticCTA
              onClick={onClear}
              ariaLabel={`Clear ${label} Section`}
            >
              Clear {isGive ? "Give" : "Get"}
            </MagneticCTA>
          )}
        </div>
      </div>

      <div className="relative mb-[var(--gap-sm)] w-full min-w-0">
        <div
          className="flex items-center gap-2 px-3 h-[var(--ui-height-input)] rounded-[2px] bg-input transition-[border-color,box-shadow] duration-150 w-full min-w-0 focus-within:shadow-[3px_3px_0_color-mix(in_srgb,var(--foreground)_16%,transparent)]"
          style={{
            border: open
              ? `1px solid var(--foreground)`
              : "1px solid var(--border-strong)",
          }}
        >
          <GiMagnifyingGlass className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          <input
            id={`trade-section-search-${type}`}
            name={`trade_section_search_${type}`}
            ref={searchInputRef}
            type="text"
            autoComplete="off"
            value={query}
            placeholder="Search to add units…"
            aria-label={`Search to add units to ${label}`}
            className="flex-1 min-w-0 bg-transparent outline-none text-base md:text-sm font-medium text-foreground placeholder-muted-foreground"
            style={{ caretColor: accentColorHex }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={(e) => {
              setOpen(true);
              onInputFocus?.();
              e.currentTarget.scrollIntoView({
                behavior: "smooth",
                block: "center",
              });
            }}
            onBlur={() => {
              setTimeout(() => setOpen(false), 200);
              onInputBlur?.();
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) =>
                  Math.min(prev + 1, results.length - 1)
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => (prev <= 0 ? -1 : prev - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                if (selectedIndex >= 0 && results[selectedIndex]) {
                  handleAdd(results[selectedIndex]);
                } else if (results.length > 0) {
                  handleAdd(results[0]);
                }
              } else if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
                searchInputRef.current?.blur();
              }
            }}
          />
          {query.length > 0 && (
            <button
              type="button"
              className="flex-shrink-0 focus-visible:outline-none rounded-[2px] p-2 hover:bg-muted transition-colors text-muted-foreground cursor-pointer"
              onMouseDown={(e) => {
                e.preventDefault();
                setQuery("");
              }}
              aria-label={`Clear search input for ${label}`}
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          )}
        </div>

        {open && (results.length > 0 || query.trim().length > 0) && (
          <div
            className="absolute left-0 right-0 mt-1 rounded-[2px] overflow-hidden bg-card border border-border-strong p-hard-shadow z-[999999] w-full max-w-full"
            onMouseDown={(e) => e.preventDefault()}
          >
            <p className="px-3 pt-2 pb-1.5 text-[9.5px] font-mono font-bold uppercase tracking-[0.16em] text-muted-foreground bg-background border-b border-border-strong">
              Quick Add
            </p>
            {results.length === 0 ? (
              <p className="px-3 py-3 text-[12px] text-muted-foreground italic">
                No units match “{query.trim()}”. Check spelling.
              </p>
            ) : (
              results.map((u, i) => {
                const isSelected = i === selectedIndex;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleAdd(u)}
                    onMouseEnter={() => setSelectedIndex(i)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 transition-colors text-left focus-visible:outline-none cursor-pointer ${
                      isSelected ? "bg-muted" : "bg-transparent hover:bg-muted"
                    }`}
                    style={{
                      borderTop: i === 0 ? "none" : "1px solid var(--border)",
                    }}
                  >
                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <p className="text-[13px] font-bold leading-tight truncate text-foreground">
                        <HighlightedText text={u.name} q={query} />
                      </p>
                      <p className="text-[10px] font-bold uppercase tracking-wider leading-tight mt-[1px] truncate text-muted-foreground">
                        <HighlightedText text={u.subtitle || ""} q={query} />
                      </p>
                    </div>
                    <span className="text-[12px] font-bold flex-shrink-0 text-muted-foreground font-mono tabular-nums">
                      {typeof u.value === "number"
                        ? u.value.toLocaleString()
                        : u.value === "owner"
                        ? "O/C"
                        : u.valueDisplay || "???"}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      <div
        style={dropZoneStyle}
        className={dropZoneClasses}
        onDragOver={handlePanelDragOver}
        onDrop={handlePanelDrop}
      >
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center pointer-events-none gap-0.5 py-4">
            <p
              className="text-[13px] font-bold"
              style={{ color: isDraggingGlobal ? "var(--foreground)" : "var(--muted-foreground)" }}
            >
              {isDraggingGlobal ? "Drop unit here" : "Empty Section"}
            </p>
            {!isDraggingGlobal && (
              <p className="text-[11px] font-medium text-muted-foreground text-center">
                <span className="hidden md:inline">Search above or drag units here.</span>
                <span className="md:hidden">Search above or tap units in the list.</span>
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-[var(--gap-sm)] w-full min-w-0">
            {items.map((card) => (
              <ActiveCardRow
                key={card.id}
                card={card}
                type={type}
                onQtyChange={onQtyChange}
                onRemove={onRemove}
                isPinned={pinnedIds.has(`${type}-${card.id}`)}
                onTogglePin={onTogglePin}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragEnter={handleDragEnter}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});