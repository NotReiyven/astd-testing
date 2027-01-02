// ================================================
// FILE: src/app/components/TradeAnalyzer/ActiveCardRow.tsx
// ================================================

import { useCallback, useMemo, memo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GripVertical } from "lucide-react";
import { TradeCard } from "../../../types";
import { GRID_STATUS_CFG } from "../../../data";
import { useUnits } from "../../../context/UnitContext";
import { useTradeStore } from "../../../store/useTradeStore";
import { JargonWrap } from "../MainCanvas/UnitGrid";
import { QuantitySelector } from "../ui/QuantitySelector";
import { triggerHaptic, copyTextWithFallback } from "../../../data/helpers";
import { UnitAvatar } from "../shared/UnitAvatar";
import { GiChest, GiTrashCan } from "react-icons/gi";
import { useAuthStore } from "../../../store/useAuthStore";
import { useInventoryStore } from "../../../store/useInventoryStore";
import { useToastStore } from "../../../store/useToastStore";
import { logger } from "../../../lib/logger";

export const ActiveCardRow = memo(function ActiveCardRow({
  card,
  type,
  onQtyChange,
  onRemove,
  isPinned,
  onTogglePin,
  onDragStart,
  onDragEnd,
  onDragEnter,
}: {
  card: TradeCard;
  type: "give" | "get";
  onQtyChange: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  isPinned: boolean;
  onTogglePin: (id: string) => void;
  onDragStart: (
    e: React.DragEvent,
    card: TradeCard,
    type: "give" | "get"
  ) => void;
  onDragEnd: () => void;
  onDragEnter: (e: React.DragEvent, targetId: string) => void;
}) {
  const { units } = useUnits();
  const profile = useAuthStore((s) => s.profile);
  const addOrUpdateUnit = useInventoryStore((s) => s.addOrUpdateUnit);
  const addToast = useToastStore((s) => s.addToast);

  const collapseUnitsByDefault = useTradeStore(
    (s) => s.analyzerSettings?.collapseUnitsByDefault ?? false
  );
  const [qtyOpen, setQtyOpen] = useState(!collapseUnitsByDefault);

  useEffect(() => {
    setQtyOpen(!collapseUnitsByDefault);
  }, [collapseUnitsByDefault]);

  const masterData = useMemo(
    () => units.find((u) => u.id === card.id),
    [units, card.id]
  );

  const dropCfg = masterData?.status
    ? GRID_STATUS_CFG[masterData.status as keyof typeof GRID_STATUS_CFG]
    : null;

  const handleQtyInput = useCallback(
    (newQty: number) => {
      onQtyChange(card.id, newQty);
    },
    [card.id, onQtyChange]
  );

  const handleRemove = useCallback(() => {
    triggerHaptic("light");
    onRemove(card.id);
  }, [card.id, onRemove]);

  const handlePin = useCallback(() => {
    triggerHaptic("light");
    onTogglePin(card.id);
  }, [card.id, onTogglePin]);

  const handleAddToVault = async () => {
    if (!profile) {
      addToast("Sign in with Discord to save units to your Vault.", "warning");
      return;
    }
    triggerHaptic("medium");
    try {
      await addOrUpdateUnit(profile.id, card.id, 1);
      addToast(`Added 1× ${card.name} to your Vault.`, "success");
    } catch (err) {
      logger.error(
        "ASTD-ANALYZER-001",
        "Failed to add unit to vault from analyzer",
        {
          scope: "ActiveCardRow",
          action: "handleAddToVault",
          metadata: { unitId: card.id },
          error: err,
        }
      );
      addToast(`Could not save ${card.name} to your Vault.`, "error");
    }
  };

  const handleCopyName = async () => {
    triggerHaptic("light");
    const ok = await copyTextWithFallback(card.name);
    if (ok) {
      addToast(`Copied "${card.name}" to clipboard.`, "success");
    }
  };

  const toggleQty = useCallback(() => {
    triggerHaptic("light");
    setQtyOpen((o) => !o);
  }, []);

  const isOwnerChoice =
    masterData?.value === "owner" ||
    masterData?.valueDisplay === "Owner's Choice" ||
    masterData?.valueDisplay === "O/C";

  return (
    <div
      onDragEnter={(e) => onDragEnter(e, card.id)}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      className={`flex flex-col w-full min-w-0 max-w-full bg-background hover:bg-card p-cut-sm border transition-[background-color,border-color] duration-150 animate-fade-in group ${
        qtyOpen ? "p-2.5" : "px-2.5 py-1.5"
      } ${
        isPinned
          ? "border-2 border-foreground"
          : "border-foreground/25 hover:border-foreground/55"
      }`}
    >
      {/* Top Row: Drag Handle / Avatar / Name / Value / Toggle */}
      <div className="flex items-center gap-2 w-full min-w-0">
        <div
          className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground p-0.5 -ml-1 touch-none shrink-0"
          draggable={true}
          onDragStart={(e) => onDragStart(e, card, type)}
          onDragEnd={onDragEnd}
          title="Drag to reorder or move sides"
        >
          <GripVertical className="w-4 h-4" />
        </div>

        <div
          className={`relative shrink-0 rounded-[4px] bg-muted overflow-hidden flex items-center justify-center border transition-[width,height,border-color] duration-150 ${
            qtyOpen ? "w-9 h-9" : "w-7 h-7"
          } ${isPinned ? "border-foreground/60" : "border-foreground/20"}`}
        >
          <UnitAvatar
            unitId={card.id}
            unitName={card.name}
            imageUrl={masterData?.imageUrl}
            isOpaqueFallback
            fallbackClassName="absolute inset-0 flex items-center justify-center text-white font-black text-[11px] z-0"
            imageClassName="absolute inset-0 w-full h-full object-cover object-[center_15%] z-10 bg-muted"
          />
        </div>

        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="text-[13px] font-extrabold text-foreground truncate leading-tight cursor-pointer hover:underline"
              title={`Click to copy "${card.name}"`}
              onClick={handleCopyName}
            >
              {card.name}
            </span>
            {dropCfg && (
              <div
                className="game-skew game-sheen flex-shrink-0 items-center px-1.5 py-[1px] rounded-[2px] font-mono font-bold select-none hidden sm:inline-flex"
                style={{
                  background: dropCfg.bg,
                  border: `1px solid ${dropCfg.border}`,
                  color: "#ffffff",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25)",
                }}
              >
                <span className="game-unskew text-[8.5px] font-bold leading-none uppercase tracking-wide game-text-outline">
                  <JargonWrap title={dropCfg.label} tip={dropCfg.tip}>
                    {dropCfg.label}
                  </JargonWrap>
                </span>
              </div>
            )}
          </div>
          {card.subtitle && qtyOpen && (
            <span className="text-[9.5px] font-bold text-muted-foreground uppercase tracking-wide truncate mt-0.5 leading-none">
              {card.subtitle}
            </span>
          )}
        </div>

        {!qtyOpen && (
          <button
            type="button"
            onClick={toggleQty}
            title="Expand unit controls"
            className="text-[10.5px] font-bold font-mono text-foreground tabular-nums bg-muted hover:bg-popover border border-foreground/20 rounded-[4px] px-1.5 py-0.5 cursor-pointer transition-colors shrink-0"
          >
            ×{card.qty}
          </button>
        )}

        <span
          className="text-[13px] font-bold text-foreground font-mono tracking-tight text-right tabular-nums shrink-0"
          title={isOwnerChoice ? "" : (card.value * card.qty).toLocaleString()}
        >
          {isOwnerChoice ? (
            <JargonWrap
              title="Owner's Choice (O/C)"
              tip="This unit is rare enough that the owner picks the price."
            >
              <span className="p-skew inline-block bg-foreground text-background px-1.5 py-0.5 text-[10px] font-black uppercase">
                <span className="p-unskew block">O/C</span>
              </span>
            </JargonWrap>
          ) : (
            (card.value * card.qty).toLocaleString()
          )}
        </span>

        <button
          type="button"
          onClick={toggleQty}
          title={qtyOpen ? "Collapse controls" : "Expand controls"}
          aria-label={qtyOpen ? "Collapse unit row" : "Expand unit controls"}
          aria-expanded={qtyOpen}
          className="flex items-center justify-center w-6 h-6 rounded-[4px] text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent hover:border-foreground/20 transition-colors cursor-pointer shrink-0 active:scale-90"
        >
          <motion.span
            animate={{ rotate: qtyOpen ? 180 : 0 }}
            transition={{ duration: 0.16 }}
            className="flex"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className="w-3.5 h-3.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 6L8 10L12 6" />
            </svg>
          </motion.span>
        </button>
      </div>

      {/* Bottom Row: Quantity + Clearly Labeled Action Buttons */}
      <AnimatePresence initial={false}>
        {qtyOpen && (
          <motion.div
            key="bottom-controls"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16, ease: "easeInOut" }}
            className="overflow-hidden w-full max-w-full"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-foreground/15 w-full min-w-0">
              <QuantitySelector
                qty={card.qty}
                onChange={handleQtyInput}
                minQty={1}
              />

              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={handleAddToVault}
                  title="Add 1 copy to your Vault"
                  className="p-skew h-7 px-2 flex items-center justify-center bg-card text-foreground border border-foreground/25 hover:bg-foreground hover:text-background hover:border-foreground transition-colors cursor-pointer"
                >
                  <span className="p-unskew flex items-center gap-1 text-[9.5px] font-mono font-bold uppercase tracking-wider whitespace-nowrap">
                    <GiChest className="w-3 h-3 shrink-0" />
                    <span>+Vault</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handlePin}
                  aria-pressed={isPinned}
                  title={
                    isPinned
                      ? "Unpin unit"
                      : "Pin unit so Clear skips it"
                  }
                  className={`p-skew h-7 px-2 flex items-center justify-center border transition-colors cursor-pointer ${
                    isPinned
                      ? "bg-foreground text-background border-foreground"
                      : "bg-card text-foreground border-foreground/25 hover:bg-foreground hover:text-background hover:border-foreground"
                  }`}
                >
                  <span className="p-unskew flex items-center gap-1 text-[9.5px] font-mono font-bold uppercase tracking-wider whitespace-nowrap">
                    <svg
                      viewBox="0 0 16 16"
                      className="w-3 h-3 shrink-0"
                      fill={isPinned ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9.5 2.5L13.5 6.5L12 8L9.5 6.5L6.5 9.5L8 12L6.5 13.5L3.5 10.5L1.5 14.5L5.5 12.5L2.5 9.5L4 8L6.5 9.5L9.5 6.5L8 4L9.5 2.5Z" />
                    </svg>
                    <span>{isPinned ? "Pinned" : "Pin"}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleRemove}
                  title="Remove unit from this trade"
                  className="p-skew h-7 px-2 flex items-center justify-center bg-card border border-foreground/25 hover:bg-destructive hover:text-destructive-foreground hover:border-destructive text-muted-foreground transition-colors cursor-pointer"
                >
                  <span className="p-unskew flex items-center gap-1 text-[9.5px] font-mono font-bold uppercase tracking-wider whitespace-nowrap">
                    <GiTrashCan className="w-3 h-3 shrink-0" />
                    <span>Remove</span>
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
