// ================================================
// FILE: src/app/components/TradeAnalyzer/index.tsx
// ================================================

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  GiAbacus,
  GiFairyWand,
  GiSettingsKnobs,
  GiMegaphone,
  GiCycle,
  GiCheckMark,
  GiTrashCan,
  GiTrade,
  GiScrollUnfurled,
} from "react-icons/gi";
import { FiCopy } from "react-icons/fi";
import { TradeSectionPanel } from "./TradeSectionPanel";
import { TradeNotices } from "./TradeNotices";
import { SmartParserMenu } from "./SmartParserMenu";
import { TradeSummaryBox } from "./TradeSummaryBox";
import { usePanelResize } from "../../../hooks/usePanelResize";
import { getShareText } from "./summaryUtils";
import { useUnits } from "../../../context/UnitContext";
import { GuideType } from "../guides/AquaGuideOverlay";
import {
  useTradeStore,
  DEFAULT_ANALYZER_SETTINGS,
  AnalyzerSettings,
} from "../../../store/useTradeStore";
import { triggerHaptic, copyTextWithFallback } from "../../../data/helpers";
import { useAuthStore } from "../../../store/useAuthStore";
import { useToastStore } from "../../../store/useToastStore";
import { useTradeUndo } from "../../../hooks/useTradeUndo";
import { useTradeGlobalInput } from "../../../hooks/useTradeGlobalInput";
import { RollingNumber } from "../shared/Formatters";
import { useBottomSheet } from "../../../hooks/useBottomSheet";
import { logger } from "../../../lib/logger";

export function TradeAnalyzerPanel({
  isOpen = true,
  onClose,
  guideState,
  startGuide: _startGuide,
  analyzerZ = "z-[60]",
}: {
  isOpen?: boolean;
  onClose?: () => void;
  guideState?: { type: string | null; step: number };
  startGuide: (type: GuideType) => void;
  analyzerZ?: string;
}) {
  const { units: ALL_UNITS } = useUnits();
  const profile = useAuthStore((s) => s.profile);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const addToast = useToastStore((s) => s.addToast);

  const giveItems = useTradeStore((s) => s.giveItems);
  const getItems = useTradeStore((s) => s.getItems);
  const changeQty = useTradeStore((s) => s.changeQty);
  const removeCard = useTradeStore((s) => s.removeCard);
  const clearSection = useTradeStore((s) => s.clearSection);
  const addCard = useTradeStore((s) => s.addCard);
  const swap = useTradeStore((s) => s.swap);
  const overwrite = useTradeStore((s) => s.overwrite);
  const pinnedIds = useTradeStore((s) => s.pinnedIds);
  const togglePin = useTradeStore((s) => s.togglePin);
  const setComposerOpen = useTradeStore((s) => s.setComposerOpen);
  const logTrade = useTradeStore((s) => s.logTrade);
  const rawSettings = useTradeStore((s) => s.analyzerSettings);
  const updateAnalyzerSettings = useTradeStore((s) => s.updateAnalyzerSettings);
  const reorderCards = useTradeStore((s) => s.reorderCards);

  const pinnedIdsSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const settings: AnalyzerSettings = {
    ...DEFAULT_ANALYZER_SETTINGS,
    ...(rawSettings || {}),
  };

  const [copied, setCopied] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [isGuestHintDismissed, setIsGuestHintDismissed] = useState<boolean>(
    () => {
      try {
        return sessionStorage.getItem("astd_dismiss_analyzer_guest_hint") === "1";
      } catch (err) {
        logger.warn(
          "ASTD-UI-036",
          "Failed to read guest hint dismissal from sessionStorage",
          {
            scope: "TradeAnalyzer",
            action: "readGuestHintDismissed",
            error: err,
          }
        );
        return false;
      }
    }
  );

  const handleDismissGuestHint = useCallback(() => {
    setIsGuestHintDismissed(true);
    try {
      sessionStorage.setItem("astd_dismiss_analyzer_guest_hint", "1");
    } catch (err) {
      logger.warn(
        "ASTD-UI-037",
        "Failed to persist guest hint dismissal to sessionStorage",
        {
          scope: "TradeAnalyzer",
          action: "handleDismissGuestHint",
          error: err,
        }
      );
    }
  }, []);

  // Roomier default width (450px) so unit names and labeled controls breathe out of the box
  const { panelWidth, startResize, panelRef } = usePanelResize(450, 340, 640);
  const {
    undoCache,
    confirmClear,
    saveUndoState,
    handleSafeClear,
    handleUndo,
  } = useTradeUndo();
  const {
    isGlobalDragging,
    smartMenuOpen,
    setSmartMenuOpen,
    initialParserText,
    setInitialParserText,
  } = useTradeGlobalInput();

  useEffect(() => {
    const checkMobile = (width: number) => setIsMobile(width < 768);
    checkMobile(window.innerWidth);

    const observer = new ResizeObserver((entries) => {
      if (entries[0]) checkMobile(entries[0].contentRect.width);
    });
    observer.observe(document.body);

    return () => observer.disconnect();
  }, []);

  const closeSheet = useCallback(() => {
    triggerHaptic("light");
    if (onClose) onClose();
  }, [onClose]);

  const { sheetRef, onTouchStart, onTouchMove, onTouchEnd } = useBottomSheet(
    isOpen,
    closeSheet,
    isMobile
  );

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Esc") {
        if (smartMenuOpen) {
          setSmartMenuOpen(false);
          return;
        }
        if (isSettingsOpen) {
          setIsSettingsOpen(false);
          return;
        }
        if (isOpen && onClose && document.activeElement?.tagName !== "INPUT") {
          closeSheet();
        }
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [
    isOpen,
    onClose,
    smartMenuOpen,
    setSmartMenuOpen,
    isSettingsOpen,
    closeSheet,
  ]);

  const { giveTotal, getTotal, givePercent, getPercent } = useMemo(() => {
    const gTotal = giveItems.reduce((s, c) => s + c.value * c.qty, 0);
    const tTotal = getItems.reduce((s, c) => s + c.value * c.qty, 0);
    const totalTradeValue = gTotal + tTotal;
    return {
      giveTotal: gTotal,
      getTotal: tTotal,
      givePercent:
        totalTradeValue === 0 ? 50 : (gTotal / totalTradeValue) * 100,
      getPercent: totalTradeValue === 0 ? 50 : (tTotal / totalTradeValue) * 100,
    };
  }, [giveItems, getItems]);

  const hasActiveTrade = giveItems.length > 0 || getItems.length > 0;
  const valDiff = getTotal - giveTotal;

  const handleCopyTrade = useCallback(() => {
    if (!hasActiveTrade) return;
    triggerHaptic("success");
    const text = getShareText(
      giveItems,
      getItems,
      giveTotal,
      getTotal,
      ALL_UNITS
    );
    void copyTextWithFallback(text).then((ok) => {
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        addToast("Copied formatted trade to clipboard.", "success", {
          dedupeKey: "trade-share-copied",
        });
      } else {
        addToast(
          "Could not copy trade automatically. Check browser clipboard permissions.",
          "error"
        );
      }
    });
  }, [hasActiveTrade, giveItems, getItems, giveTotal, getTotal, ALL_UNITS, addToast]);

  const handleLogTrade = useCallback(() => {
    if (!hasActiveTrade) return;
    triggerHaptic("success");
    logTrade(valDiff);
    addToast("Trade logged to your Journal.", "success", {
      action: {
        label: "Open Journal",
        onClick: () => {
          window.document.dispatchEvent(
            new CustomEvent("navigate", { detail: "profile" })
          );
        },
      },
    });
  }, [hasActiveTrade, logTrade, valDiff, addToast]);

  const handleAdvertise = () => {
    triggerHaptic("medium");
    if (!profile) {
      addToast(
        "Sign in with Discord to post trade listings.",
        "warning",
        {
          dedupeKey: "advertise-auth-gate",
          action: {
            label: "Login",
            onClick: () => {
              void loginWithDiscord();
            },
          },
        }
      );
      return;
    }
    setComposerOpen(true, getItems.length === 0 ? "lf_offers" : "standard");
  };

  const openSheet = () => {
    triggerHaptic("medium");
    window.dispatchEvent(new Event("open-analyzer"));
  };

  const isGuestStep2 =
    guideState?.type === "guest_tour" && guideState?.step === 2;
  const isGuestStep3 =
    guideState?.type === "guest_tour" && guideState?.step === 3;
  const isWandTarget = isGuestStep2;
  const isElevated = isGuestStep2 || isGuestStep3;

  const renderToggleRow = (
    label: string,
    sub: string,
    checked: boolean,
    onToggle: () => void,
    disabled = false
  ) => (
    <button
      type="button"
      onClick={() => {
        if (disabled) return;
        triggerHaptic("light");
        onToggle();
      }}
      disabled={disabled}
      className={`flex items-center justify-between gap-3 w-full px-3 py-2.5 rounded-[2px] border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground ${
        disabled
          ? "opacity-40 cursor-not-allowed bg-background/40 border-foreground/10"
          : "bg-background hover:bg-muted/50 border-foreground/20"
      }`}
    >
      <div className="flex flex-col min-w-0 pr-2">
        <span className="text-[12px] font-bold uppercase tracking-wide text-foreground leading-tight">
          {label}
        </span>
        <span className="text-[10.5px] text-muted-foreground font-medium mt-0.5 leading-snug">
          {sub}
        </span>
      </div>
      <div
        className={`p-skew w-9 h-5 p-0.5 transition-colors shrink-0 flex items-center border ${
          checked
            ? "bg-foreground border-foreground justify-end"
            : "bg-card border-foreground/25 justify-start"
        }`}
      >
        <div
          className={`w-3.5 h-3.5 transition-transform ${
            checked ? "bg-background" : "bg-muted-foreground"
          }`}
        />
      </div>
    </button>
  );

  const renderCalculatorContent = () => (
    <>
      {/* ── Header Row 1: Title, Post Ad, and the ONLY Close X button ── */}
      <div className="flex-shrink-0 h-[var(--ui-height-nav)] flex items-center justify-between gap-2 px-3.5 border-b border-border-strong bg-background p-halftone relative z-20 min-w-0">

        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 flex-shrink-0 p-skew flex items-center justify-center bg-foreground border border-foreground">
            <GiAbacus className="w-3.5 h-3.5 text-background p-unskew" />
          </div>
          <span className="text-[13.5px] font-black italic uppercase tracking-[0.05em] text-foreground select-none whitespace-nowrap truncate">
            Trade Analyzer
          </span>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleAdvertise}
            className="game-sheen p-skew p-hard-press p-hard-shadow-sm px-3 h-8 flex items-center justify-center text-[11px] font-black italic uppercase tracking-wider text-background bg-foreground border border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground cursor-pointer"
            title={
              profile
                ? "Post this trade to the Trading Board"
                : "Sign in with Discord to post trade ads"
            }
          >
            <span className="p-unskew flex items-center gap-1.5 whitespace-nowrap">
              <GiMegaphone className="w-3.5 h-3.5 shrink-0" />
              <span>{profile ? "Post Ad" : "Sign In"}</span>
            </span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={closeSheet}
              aria-label="Close Analyzer"
              title="Close Analyzer"
              className="flex-shrink-0 w-7 h-7 mr-0.5 flex items-center justify-center bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white active:scale-95 transition-[transform,background-color,border-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f87171] cursor-pointer game-diamond drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)]"
            >
              <svg
                className="w-3.5 h-3.5 game-undiamond"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* ── Header Row 2: Clearly Labeled Tools Bar (Zero Mystery Icons) ── */}
      <div className="flex-shrink-0 px-3.5 py-2 border-b-2 border-foreground/25 bg-card flex flex-wrap items-center gap-1.5 relative z-20">
        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setSmartMenuOpen(!smartMenuOpen);
            setIsSettingsOpen(false);
          }}
          className={`p-skew p-hard-press h-7 px-2.5 flex items-center justify-center text-[10px] font-black uppercase tracking-wider transition-colors border cursor-pointer ${
            isWandTarget || smartMenuOpen
              ? "bg-foreground text-background border-foreground"
              : "bg-background border-foreground/25 text-foreground hover:border-foreground"
          }`}
          title="Paste Discord trade text to fill Give and Get"
        >
          <span className="p-unskew flex items-center gap-1.5 whitespace-nowrap">
            <GiFairyWand className="w-3.5 h-3.5 shrink-0" />
            <span>Paste Trade</span>
          </span>
        </button>

        <button
          type="button"
          onClick={handleCopyTrade}
          disabled={!hasActiveTrade}
          className={`p-skew p-hard-press h-7 px-2.5 flex items-center justify-center text-[10px] font-black uppercase tracking-wider transition-colors border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            copied
              ? "bg-success text-black border-success"
              : "bg-background border-foreground/25 text-foreground hover:border-foreground"
          }`}
          title="Copy formatted trade summary for Discord"
        >
          <span className="p-unskew flex items-center gap-1.5 whitespace-nowrap">
            {copied ? (
              <GiCheckMark className="w-3 h-3 shrink-0" />
            ) : (
              <FiCopy className="w-3 h-3 shrink-0" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={handleLogTrade}
          disabled={!hasActiveTrade}
          className="p-skew p-hard-press h-7 px-2.5 flex items-center justify-center text-[10px] font-black uppercase tracking-wider transition-colors border bg-background border-foreground/25 text-foreground hover:border-foreground cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          title="Save this trade to your Profile Journal"
        >
          <span className="p-unskew flex items-center gap-1.5 whitespace-nowrap">
            <GiScrollUnfurled className="w-3 h-3 shrink-0" />
            <span>Log</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setIsSettingsOpen(!isSettingsOpen);
            setSmartMenuOpen(false);
          }}
          className={`p-skew p-hard-press h-7 px-2.5 flex items-center justify-center text-[10px] font-black uppercase tracking-wider transition-colors border cursor-pointer ${
            isSettingsOpen
              ? "bg-foreground text-background border-foreground"
              : "bg-background border-foreground/25 text-foreground hover:border-foreground"
          }`}
          title="Customize what shows inside the Analyzer"
        >
          <span className="p-unskew flex items-center gap-1.5 whitespace-nowrap">
            <GiSettingsKnobs className="w-3.5 h-3.5 shrink-0" />
            <span>Display</span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 ml-auto">
          {undoCache && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("medium");
                handleUndo();
              }}
              className="p-skew p-hard-press h-7 px-2.5 flex items-center justify-center text-[10px] font-black uppercase tracking-wider bg-foreground text-background border border-foreground cursor-pointer"
              title="Restore cleared units"
            >
              <span className="p-unskew flex items-center gap-1 whitespace-nowrap">
                <GiCycle className="w-3 h-3 shrink-0" />
                <span>Undo</span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              triggerHaptic("medium");
              handleSafeClear();
            }}
            disabled={!hasActiveTrade && !confirmClear}
            className={`p-skew p-hard-press h-7 px-2.5 flex items-center justify-center text-[10px] font-black uppercase tracking-wider transition-colors border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              confirmClear
                ? "bg-destructive text-destructive-foreground border-destructive"
                : "bg-background border-foreground/25 text-muted-foreground hover:bg-destructive hover:text-destructive-foreground hover:border-destructive"
            }`}
            title={
              confirmClear
                ? "Click again to clear unpinned units"
                : "Clear all unpinned units"
            }
          >
            <span className="p-unskew flex items-center gap-1 whitespace-nowrap">
              {confirmClear ? (
                <GiCheckMark className="w-3 h-3 shrink-0" />
              ) : (
                <GiTrashCan className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{confirmClear ? "Confirm?" : "Clear"}</span>
            </span>
          </button>
        </div>
      </div>

      {!profile && !isGuestHintDismissed && (
        <div className="px-3.5 py-2 bg-background border-b border-foreground/20 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-2 min-w-0 truncate">
            <span className="w-1.5 h-1.5 rotate-45 bg-foreground/60 shrink-0" />
            <span className="truncate">
              Sign in with Discord to post trades to the board.
            </span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void loginWithDiscord()}
              className="p-skew px-2.5 py-0.5 bg-foreground text-background text-[10px] font-mono font-black uppercase tracking-wider cursor-pointer hover:opacity-90 transition-opacity"
            >
              <span className="p-unskew block">Sign In</span>
            </button>
            <button
              type="button"
              onClick={handleDismissGuestHint}
              aria-label="Dismiss sign-in hint"
              className="w-6 h-6 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col relative bg-card">
        {smartMenuOpen && (
          <SmartParserMenu
            ALL_UNITS={ALL_UNITS}
            onClose={() => {
              setSmartMenuOpen(false);
              setInitialParserText("");
            }}
            onSaveUndo={saveUndoState}
            initialText={initialParserText}
          />
        )}

        {isSettingsOpen && (
          <div className="absolute top-3 left-2.5 right-2.5 md:left-3.5 md:right-3.5 z-50 animate-popover-in">
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-[5px] translate-y-[5px] border border-foreground/25 bg-foreground/12 p-slash-bg pointer-events-none"
            />
            <div className="relative bg-card border-2 border-foreground p-cut-sm flex flex-col max-h-[calc(100vh-160px)] overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between px-4 py-3 border-b-2 border-foreground bg-background p-halftone shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="p-skew w-7 h-7 bg-foreground text-background flex items-center justify-center shrink-0">
                    <GiSettingsKnobs className="w-3.5 h-3.5 p-unskew" />
                  </span>
                  <div className="min-w-0">
                    <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground leading-none">
                      DISPLAY
                    </span>
                    <span className="text-[12.5px] font-black italic text-foreground uppercase tracking-[0.06em] block leading-tight mt-0.5">
                      Analyzer Display
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close Analyzer Display Settings"
                  onClick={() => setIsSettingsOpen(false)}
                  className="w-7 h-7 flex items-center justify-center game-diamond bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white transition-colors cursor-pointer shrink-0"
                >
                  <svg
                    className="w-3.5 h-3.5 game-undiamond"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>

              <div className="p-4 flex flex-col gap-4 divide-y divide-foreground/15">
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Unit Cards
                  </span>
                  {renderToggleRow(
                    "Compact Unit Rows",
                    "Collapse unit quantity and controls into a single line",
                    settings.collapseUnitsByDefault,
                    () =>
                      updateAnalyzerSettings({
                        collapseUnitsByDefault:
                          !settings.collapseUnitsByDefault,
                      })
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-3">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Summary Metrics
                  </span>
                  {renderToggleRow(
                    "Trade Stats Row",
                    "Show Rarity and Liquidity below totals (plus optional ST Flip and LT Hold)",
                    settings.showSummaryMetrics,
                    () =>
                      updateAnalyzerSettings({
                        showSummaryMetrics: !settings.showSummaryMetrics,
                      })
                  )}

                  {settings.showSummaryMetrics && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5 px-1">
                      {(
                        [
                          { key: "showStFlip", label: "ST Flip" },
                          { key: "showLtHold", label: "LT Hold" },
                          { key: "showRarity", label: "Rarity" },
                          { key: "showLiquidity", label: "Liquidity" },
                        ] as const
                      ).map((m) => {
                        const active = settings[m.key];
                        return (
                          <button
                            key={m.key}
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              updateAnalyzerSettings({ [m.key]: !active });
                            }}
                            className={`p-skew py-1.5 px-2 text-[10px] font-mono font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                              active
                                ? "bg-foreground border-foreground text-background"
                                : "bg-background border-foreground/25 text-muted-foreground hover:text-foreground hover:border-foreground"
                            }`}
                          >
                            <span className="p-unskew block">{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-3">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Trade Notices
                  </span>
                  {renderToggleRow(
                    "Show Trade Notices",
                    "Show or hide the Trade Notices box below the trade",
                    settings.showTradeNotices,
                    () =>
                      updateAnalyzerSettings({
                        showTradeNotices: !settings.showTradeNotices,
                      })
                  )}

                  {renderToggleRow(
                    "Status Momentum Summary",
                    "Show the Give → Get market status tag counts",
                    settings.showMomentumSummary,
                    () =>
                      updateAnalyzerSettings({
                        showMomentumSummary: !settings.showMomentumSummary,
                      }),
                    !settings.showTradeNotices
                  )}

                  {renderToggleRow(
                    "You Give Notices",
                    "Show unit notes for your Give side",
                    settings.showGiveNotices,
                    () =>
                      updateAnalyzerSettings({
                        showGiveNotices: !settings.showGiveNotices,
                      }),
                    !settings.showTradeNotices
                  )}

                  {renderToggleRow(
                    "You Get Notices",
                    "Show unit notes for your Get side",
                    settings.showGetNotices,
                    () =>
                      updateAnalyzerSettings({
                        showGetNotices: !settings.showGetNotices,
                      }),
                    !settings.showTradeNotices
                  )}

                  {renderToggleRow(
                    "Terms in this Trade",
                    "Show definitions for market tags present in the trade",
                    settings.showTermsInTrade,
                    () =>
                      updateAnalyzerSettings({
                        showTermsInTrade: !settings.showTermsInTrade,
                      }),
                    !settings.showTradeNotices
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Summary Box Zone separated cleanly from the trade builder ── */}
        <div className="flex-shrink-0 border-b-2 border-foreground/20 bg-background/40 pb-3">
          <TradeSummaryBox
            isAnalyzerTarget={isGuestStep3}
            giveTotal={giveTotal}
            getTotal={getTotal}
            givePercent={givePercent}
            getPercent={getPercent}
            giveItems={giveItems}
            getItems={getItems}
            ALL_UNITS={ALL_UNITS}
            isCompact={isMobile && isInputFocused}
          />
        </div>

        {/* ── Scrollable Builder: YOU GIVE / Swap Divider / YOU GET / Notices ── */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden py-1 custom-scrollbar overscroll-y-contain pb-safe flex flex-col">
          <TradeSectionPanel
            label="You Give"
            type="give"
            items={giveItems}
            isDraggingGlobal={isGlobalDragging}
            onQtyChange={(id, qty) => {
              const item = giveItems.find((i) => i.id === id);
              if (item && qty > item.qty) {
                window.dispatchEvent(
                  new CustomEvent("trade-added", {
                    detail: { name: item.name, type: "give" },
                  })
                );
              }
              changeQty("give", id, qty);
            }}
            onRemove={(id) => removeCard("give", id)}
            onClear={() => {
              const prevGive = [...giveItems];
              const prevGet = [...getItems];
              saveUndoState();
              clearSection("give");
              addToast("Cleared unpinned items from You Give.", "info", {
                dedupeKey: "clear-give",
                action: {
                  label: "Undo",
                  onClick: () => {
                    overwrite(prevGive, prevGet);
                    addToast("Restored You Give items.", "info");
                  },
                },
              });
            }}
            onAdd={(card) => {
              addCard("give", card);
              window.dispatchEvent(
                new CustomEvent("trade-added", {
                  detail: { name: card.name, type: "give" },
                })
              );
            }}
            pinnedIds={pinnedIdsSet}
            onTogglePin={(id) => {
              togglePin("give", id);
            }}
            onInputFocus={() => setIsInputFocused(true)}
            onInputBlur={() => setIsInputFocused(false)}
            onReorder={(newOrder) => reorderCards("give", newOrder)}
            onMoveToOtherSide={(cardId) => {
              const card = giveItems.find((c) => c.id === cardId);
              if (!card) return;
              const newGive = giveItems.filter((c) => c.id !== cardId);
              const existingGet = getItems.find((c) => c.id === cardId);
              const newGet = existingGet
                ? getItems.map((c) =>
                    c.id === cardId ? { ...c, qty: c.qty + card.qty } : c
                  )
                : [...getItems, card];
              overwrite(newGive, newGet);
              triggerHaptic("medium");
              addToast(`Moved ${card.name} to You Get.`, "success");
            }}
          />

          {/* Bold, unmistakable divider between You Give and You Get */}
          <div className="relative px-3.5 flex items-center justify-center my-2">
            <div className="absolute inset-x-0 flex items-center">
              <div className="w-full border-t-2 border-foreground/25" />
            </div>
            <button
              type="button"
              aria-label="Swap Give and Get"
              onClick={() => {
                triggerHaptic("light");
                swap();
              }}
              className="relative flex items-center justify-center gap-1.5 px-3 py-1 p-skew transition-colors z-10 bg-background border-2 border-foreground/30 text-foreground hover:bg-foreground hover:text-background hover:border-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground touch-manipulation cursor-pointer"
              title="Swap Give and Get sides"
            >
              <span className="p-unskew flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-wider">
                <GiTrade className="w-3.5 h-3.5" />
                <span>Swap</span>
              </span>
            </button>
          </div>

          <TradeSectionPanel
            label="You Get"
            type="get"
            items={getItems}
            isDraggingGlobal={isGlobalDragging}
            onQtyChange={(id, qty) => {
              const item = getItems.find((i) => i.id === id);
              if (item && qty > item.qty) {
                window.dispatchEvent(
                  new CustomEvent("trade-added", {
                    detail: { name: item.name, type: "get" },
                  })
                );
              }
              changeQty("get", id, qty);
            }}
            onRemove={(id) => removeCard("get", id)}
            onClear={() => {
              const prevGive = [...giveItems];
              const prevGet = [...getItems];
              saveUndoState();
              clearSection("get");
              addToast("Cleared unpinned items from You Get.", "info", {
                dedupeKey: "clear-get",
                action: {
                  label: "Undo",
                  onClick: () => {
                    overwrite(prevGive, prevGet);
                    addToast("Restored You Get items.", "info");
                  },
                },
              });
            }}
            onAdd={(card) => {
              addCard("get", card);
              window.dispatchEvent(
                new CustomEvent("trade-added", {
                  detail: { name: card.name, type: "get" },
                })
              );
            }}
            pinnedIds={pinnedIdsSet}
            onTogglePin={(id) => {
              togglePin("get", id);
            }}
            onInputFocus={() => setIsInputFocused(true)}
            onInputBlur={() => setIsInputFocused(false)}
            onReorder={(newOrder) => reorderCards("get", newOrder)}
            onMoveToOtherSide={(cardId) => {
              const card = getItems.find((c) => c.id === cardId);
              if (!card) return;
              const newGet = getItems.filter((c) => c.id !== cardId);
              const existingGive = giveItems.find((c) => c.id === cardId);
              const newGive = existingGive
                ? giveItems.map((c) =>
                    c.id === cardId ? { ...c, qty: c.qty + card.qty } : c
                  )
                : [...giveItems, card];
              overwrite(newGive, newGet);
              triggerHaptic("medium");
              addToast(`Moved ${card.name} to You Give.`, "success");
            }}
          />

          <TradeNotices
            giveItems={giveItems}
            getItems={getItems}
            ALL_UNITS={ALL_UNITS}
          />
        </div>
      </div>
    </>
  );

  if (isMobile) {
    return (
      <>
        {/* Minimized mobile bottom bar */}
        <div
          className={`fixed left-0 right-0 bottom-0 bg-background p-halftone border-t-2 border-foreground/25 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] pb-safe
          ${
            isOpen
              ? "translate-y-[100%] opacity-0 pointer-events-none z-[80]"
              : "bottom-0 translate-y-0 opacity-100"
          } 
          ${
            isElevated && !isOpen
              ? "!z-[100005] ring-2 ring-foreground shadow-lg"
              : "z-[80]"
          }`}
        >
          <div
            className="flex items-center justify-between px-3 py-2 pb-safe cursor-pointer gap-2"
            onClick={openSheet}
          >
            <div className="flex flex-col min-w-0 flex-1 border-r border-foreground/20 pr-2">
              <span className="text-[10px] font-mono font-black text-foreground mb-[1px] flex items-center gap-1.5 uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rotate-45 bg-[#FAA61A]" /> Give
              </span>
              <span className="text-[13px] font-black text-foreground font-mono truncate tabular-nums">
                <RollingNumber value={giveTotal} />
              </span>
            </div>

            <div className="flex flex-col min-w-0 flex-1 pl-1 pr-2">
              <span className="text-[10px] font-mono font-black text-muted-foreground mb-[1px] flex items-center gap-1.5 uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rotate-45 bg-foreground" /> Get
              </span>
              <span className="text-[13px] font-black text-foreground font-mono truncate tabular-nums">
                <RollingNumber value={getTotal} />
              </span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic("medium");
                handleSafeClear();
              }}
              className="px-3 h-9 p-skew flex flex-shrink-0 items-center justify-center bg-card text-foreground hover:bg-destructive hover:text-destructive-foreground hover:border-destructive border border-foreground/25 touch-manipulation focus-visible:outline-none cursor-pointer"
              title={
                confirmClear ? "Click again to confirm clear" : "Clear Trade"
              }
            >
              <span className="p-unskew flex items-center gap-1 text-[10px] font-black uppercase">
                {confirmClear ? (
                  <GiCheckMark className="w-3.5 h-3.5" />
                ) : (
                  <GiTrashCan className="w-3.5 h-3.5" />
                )}
                <span>{confirmClear ? "Confirm?" : "Clear"}</span>
              </span>
            </button>
          </div>
        </div>

        <div
          ref={sheetRef}
          className={`fixed left-0 right-0 bottom-0 bg-card flex flex-col border-t-2 border-foreground/30 rounded-t-[16px] overflow-hidden transition-transform duration-200 ease-out shadow-[0_-8px_40px_rgba(0,0,0,0.4)] ${
            isElevated ? "!z-[100000]" : "z-[100]"
          }`}
          style={{
            height: "88dvh",
            transform: isOpen ? "translateY(0%)" : "translateY(100%)",
          }}
        >
          <div
            className="w-full py-3.5 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none flex-shrink-0 select-none bg-popover border-b border-foreground/15"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <div className="w-12 h-1 bg-foreground/30 rounded-full pointer-events-none" />
          </div>

          {renderCalculatorContent()}
        </div>
      </>
    );
  }

  // DESKTOP RETURN
  return (
    <div
      className={`hidden md:block absolute xl:relative top-0 bottom-0 right-0 flex-shrink-0 overflow-hidden transition-[width,transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[width,transform] z-[60] xl:z-auto ${
        isOpen
          ? "translate-x-0 pointer-events-auto shadow-[-20px_0_50px_rgba(0,0,0,0.5)] xl:shadow-none"
          : "translate-x-full pointer-events-none"
      } ${analyzerZ}`}
      style={{
        opacity: isOpen ? 1 : 0,
        width: isOpen ? `${panelWidth}px` : "0px",
      }}
    >
      <div className="w-full h-full">
        <div
          ref={panelRef}
          className="flex flex-col h-full w-full select-none border-l-2 border-foreground/25 bg-card relative shadow-[-10px_0_30px_rgba(0,0,0,0.45)]"
          style={{
            width: `${panelWidth}px`,
            minWidth: "340px",
            fontFamily: "var(--font-sans)",
          }}
        >
          <div
            className="absolute top-0 left-0 w-1.5 h-full cursor-col-resize hover:bg-foreground/60 z-[100000] transition-colors"
            onMouseDown={startResize}
            title="Drag to resize panel"
          />
          {renderCalculatorContent()}
        </div>
      </div>
    </div>
  );
}
