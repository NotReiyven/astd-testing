import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion } from "framer-motion";
import {
  GiFairyWand,
  GiBookCover,
  GiHelp,
  GiHazardSign,
  GiTrashCan,
  GiMagnifyingGlass,
  GiCheckMark,
  GiSpinningBlades,
} from "react-icons/gi";
import { TradeCard, MasterUnit } from "../../../types";
import {
  parseSmartTradeAsync,
  AmbiguousToken,
  getSlangCache,
  restoreSlangCache,
  removeSlang,
  learnSlang,
} from "./smartParser";
import { getAvatarStyle, getInitials } from "./summaryUtils";
import { useTradeStore } from "../../../store/useTradeStore";
import { useToastStore } from "../../../store/useToastStore";
import { useShowDelay } from "../../../hooks/useShowDelay";
import { getProxyImage, handleImageError } from "../../../data";
import { triggerHaptic } from "../../../data/helpers";
import { MOTION_SPRING } from "../../../lib/motionTokens";
import { InlineHint } from "../ui/InlineHint";

const MAX_SMART_INPUT_LENGTH = 5000;
const MAX_SLANG_KEY_LENGTH = 24;

function formatParserErrorWithNextStep(rawError: string): string {
  const lower = rawError.toLowerCase();
  if (lower.includes("empty")) {
    return "Paste or type a trade offer first: for example, “2 gogeta for 1 vegito”.";
  }
  if (lower.includes("too large") || lower.includes("too long")) {
    return `${rawError} Try fewer lines or split the trade into smaller imports.`;
  }
  if (lower.includes("no matching units")) {
    return "No matching units found. Check spelling, or add custom abbreviations in the Dictionary tab.";
  }
  if (lower.includes("malformed")) {
    return "Could not read that [I GIVE] / [I GET] summary. Try pasting just the unit names separated by “for”.";
  }
  if (lower.includes("loading")) {
    return "The unit list is still loading. Wait a moment and try again.";
  }
  return `${rawError} Check spelling or try fewer lines.`;
}

interface SmartParserMenuProps {
  ALL_UNITS: MasterUnit[];
  onClose: () => void;
  onSaveUndo?: () => void;
  initialText?: string;
}

export function SmartParserMenu({
  ALL_UNITS,
  onClose,
  onSaveUndo,
  initialText,
}: SmartParserMenuProps) {
  const giveItems = useTradeStore((s) => s.giveItems);
  const getItems = useTradeStore((s) => s.getItems);
  const pinnedIds = useTradeStore((s) => s.pinnedIds);
  const overwrite = useTradeStore((s) => s.overwrite);
  const addToast = useToastStore((s) => s.addToast);

  const [activeMenuTab, setActiveMenuTab] = useState<"import" | "dictionary">(
    "import"
  );
  const [smartInput, setSmartInput] = useState("");
  const [smartInputError, setSmartInputError] = useState("");
  const [ambiguousItems, setAmbiguousItems] = useState<AmbiguousToken[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const showParsingSpinner = useShowDelay(isParsing);
  const isVisuallyParsing = isParsing || showParsingSpinner;
  const [parseAnnouncement, setParseAnnouncement] = useState("");

  const [stagedGive, setStagedGive] = useState<TradeCard[]>([]);
  const [stagedGet, setStagedGet] = useState<TradeCard[]>([]);

  const [slangDict, setSlangDict] = useState<Record<string, string>>({});
  const [newSlangKey, setNewSlangKey] = useState("");
  const [slangKeyError, setSlangKeyError] = useState<string | null>(null);
  const [slangTargetError, setSlangTargetError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [newSlangTargetId, setNewSlangTargetId] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const smartInputRef = useRef<HTMLInputElement>(null);
  const slangKeyInputRef = useRef<HTMLInputElement>(null);
  const slangTargetInputRef = useRef<HTMLInputElement>(null);

  const lastProcessedText = useRef<string | null>(null);

  useEffect(() => {
    setSlangDict(getSlangCache());
  }, [activeMenuTab]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  const filteredUnits = useMemo(() => {
    if (!searchQuery.trim()) return ALL_UNITS.slice(0, 50);
    const q = searchQuery.toLowerCase().trim();
    return ALL_UNITS.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.subtitle && u.subtitle.toLowerCase().includes(q)) ||
        (u.aliases && u.aliases.some((a) => a.toLowerCase().includes(q)))
    ).slice(0, 30);
  }, [searchQuery, ALL_UNITS]);

  const processImport = useCallback(
    async (textToParse: string) => {
      const trimmed = textToParse.trim();
      if (!trimmed) {
        const msg = formatParserErrorWithNextStep("Input is empty.");
        setSmartInputError(msg);
        setParseAnnouncement(msg);
        smartInputRef.current?.focus();
        return;
      }

      if (trimmed.length > MAX_SMART_INPUT_LENGTH) {
        const msg = `Input too large (${trimmed.length.toLocaleString()}/${MAX_SMART_INPUT_LENGTH.toLocaleString()}\u00A0characters, max 5,000). Paste a smaller trade block or split the trade into two imports.`;
        setSmartInputError(msg);
        setParseAnnouncement(msg);
        smartInputRef.current?.focus();
        return;
      }

      setSmartInputError("");
      setIsParsing(true);
      setParseAnnouncement("Parsing trade offer...");

      try {
        const result = await parseSmartTradeAsync(trimmed, ALL_UNITS);
        if (result.error) {
          const formattedErr = formatParserErrorWithNextStep(result.error);
          setSmartInputError(formattedErr);
          setParseAnnouncement(formattedErr);
          smartInputRef.current?.focus();
        } else {
          setStagedGive(result.giveCards);
          setStagedGet(result.getCards);
          setAmbiguousItems(result.ambiguous);
          setSmartInput("");

          const exactCount = result.giveCards.length + result.getCards.length;
          const ambigCount = result.ambiguous.length;
          const totalCount = exactCount + ambigCount;
          const summaryMsg =
            ambigCount > 0
              ? `Found ${totalCount}\u00A0${
                  totalCount === 1 ? "unit" : "units"
                }, ${ambigCount}\u00A0${
                  ambigCount === 1 ? "needs" : "need"
                } review.`
              : `Found ${exactCount}\u00A0${
                  exactCount === 1 ? "unit" : "units"
                }. Ready to review and confirm.`;
          setParseAnnouncement(summaryMsg);
        }
      } finally {
        setIsParsing(false);
      }
    },
    [ALL_UNITS]
  );

  const handleConfirmReview = () => {
    const prevGive = [...giveItems];
    const prevGet = [...getItems];
    onSaveUndo?.();

    const mergeCards = (arr1: TradeCard[], arr2: TradeCard[]) => {
      const map = new Map<string, TradeCard>();
      arr1.forEach((c) => map.set(c.id, { ...c }));
      arr2.forEach((c) => {
        if (map.has(c.id)) map.get(c.id)!.qty += c.qty;
        else map.set(c.id, { ...c });
      });
      return Array.from(map.values());
    };

    const pinnedSet = new Set(pinnedIds);
    const pinnedGive = giveItems.filter((i) => pinnedSet.has(`give-${i.id}`));
    const pinnedGet = getItems.filter((i) => pinnedSet.has(`get-${i.id}`));

    overwrite(
      mergeCards(pinnedGive, stagedGive),
      mergeCards(pinnedGet, stagedGet)
    );

    const totalAdded = stagedGive.length + stagedGet.length;
    if (totalAdded > 0) {
      addToast(
        `Imported ${totalAdded}\u00A0${
          totalAdded === 1 ? "unit" : "units"
        } into Trade Analyzer.`,
        "success",
        {
          dedupeKey: "smart-parser-import",
          action: {
            label: "Undo",
            onClick: () => {
              overwrite(prevGive, prevGet);
              addToast("Reverted Smart Parser import.", "info");
            },
          },
        }
      );
    }

    triggerHaptic("success");
    window.dispatchEvent(new Event("academy-used-parser"));

    setStagedGive([]);
    setStagedGet([]);
    onClose();
  };

  const handleSmartImport = useCallback(
    () => void processImport(smartInput),
    [processImport, smartInput]
  );

  useEffect(() => {
    if (
      initialText &&
      initialText.trim().length > 0 &&
      lastProcessedText.current !== initialText
    ) {
      lastProcessedText.current = initialText;
      setSmartInput(initialText);
      void processImport(initialText);
    }
  }, [initialText, processImport]);

  const resolveAmbiguity = useCallback(
    (
      index: number,
      resolvedUnit: MasterUnit | null,
      col: "give" | "get",
      qty: number
    ) => {
      const rawToken = ambiguousItems[index]?.rawName || "item";
      const remaining = Math.max(0, ambiguousItems.length - 1);

      if (resolvedUnit && qty > 0) {
        const newCard: TradeCard = {
          id: resolvedUnit.id,
          name: resolvedUnit.name,
          subtitle: resolvedUnit.subtitle,
          value:
            typeof resolvedUnit.value === "number" ? resolvedUnit.value : 0,
          qty,
        };

        if (col === "give") setStagedGive((prev) => [...prev, newCard]);
        else setStagedGet((prev) => [...prev, newCard]);

        learnSlang(rawToken, resolvedUnit.id);
        setParseAnnouncement(
          remaining > 0
            ? `Matched “${rawToken}” to ${resolvedUnit.name}. ${remaining}\u00A0${
                remaining === 1 ? "item still needs" : "items still need"
              } review.`
            : `Matched “${rawToken}” to ${resolvedUnit.name}. All items reviewed.`
        );
      } else {
        setParseAnnouncement(
          remaining > 0
            ? `Skipped “${rawToken}”. ${remaining}\u00A0${
                remaining === 1 ? "item still needs" : "items still need"
              } review.`
            : `Skipped “${rawToken}”. All items reviewed.`
        );
      }

      setAmbiguousItems((prev) => {
        const newAmbiguous = [...prev];
        newAmbiguous.splice(index, 1);
        return newAmbiguous;
      });
    },
    [ambiguousItems]
  );

  const handleAddSlang = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanKey = newSlangKey
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim();

    let keyErr: string | null = null;
    if (!cleanKey) {
      keyErr =
        "Enter an abbreviation using letters, numbers, spaces, or hyphens.";
    } else if (cleanKey.length > MAX_SLANG_KEY_LENGTH) {
      keyErr = `Abbreviation must be ${MAX_SLANG_KEY_LENGTH}\u00A0characters or fewer (currently ${cleanKey.length}).`;
    } else if (slangDict[cleanKey]) {
      const existingUnitName =
        ALL_UNITS.find((u) => u.id === slangDict[cleanKey])?.name ||
        slangDict[cleanKey];
      keyErr = `“${cleanKey}” is already mapped to ${existingUnitName}. Delete it below first to remap.`;
    }

    const resolvedTargetUnit =
      ALL_UNITS.find((u) => u.id === newSlangTargetId) ??
      (searchQuery.trim()
        ? ALL_UNITS.find(
            (u) => u.name.toLowerCase() === searchQuery.trim().toLowerCase()
          )
        : undefined);

    let targetErr: string | null = null;
    if (!resolvedTargetUnit) {
      targetErr = searchQuery.trim()
        ? `No matching unit found for “${searchQuery.trim()}”. Select a unit from the dropdown.`
        : "Select a target unit for this abbreviation.";
    }

    setSlangKeyError(keyErr);
    setSlangTargetError(targetErr);

    if (keyErr) {
      slangKeyInputRef.current?.focus();
      return;
    }
    if (targetErr || !resolvedTargetUnit) {
      slangTargetInputRef.current?.focus();
      return;
    }

    triggerHaptic("medium");
    learnSlang(cleanKey, resolvedTargetUnit.id);
    setSlangDict(getSlangCache());
    setNewSlangKey("");
    setNewSlangTargetId("");
    setSearchQuery("");
    setSlangKeyError(null);
    setSlangTargetError(null);

    addToast(
      `Added slang “${cleanKey}” → ${resolvedTargetUnit.name}.`,
      "success",
      {
        dedupeKey: `slang-add-${cleanKey}`,
        action: {
          label: "Undo",
          onClick: () => {
            removeSlang(cleanKey);
            setSlangDict(getSlangCache());
            addToast(`Removed slang “${cleanKey}”.`, "info");
          },
        },
      }
    );
  };

  const handleRemoveSlang = (key: string) => {
    triggerHaptic("light");
    const prevSnapshot = { ...slangDict };
    const targetId = slangDict[key];
    const targetName =
      ALL_UNITS.find((u) => u.id === targetId)?.name || targetId;

    removeSlang(key);
    setSlangDict(getSlangCache());

    addToast(`Deleted slang “${key}” (${targetName}).`, "info", {
      dedupeKey: `slang-del-${key}`,
      action: {
        label: "Undo",
        onClick: () => {
          const restored = restoreSlangCache(prevSnapshot);
          setSlangDict(restored);
          addToast(`Restored slang “${key}” → ${targetName}.`, "info");
        },
      },
    });
  };

  const unpinnedActiveCount =
    giveItems.filter((i) => !pinnedIds.includes(`give-${i.id}`)).length +
    getItems.filter((i) => !pinnedIds.includes(`get-${i.id}`)).length;

  return (
    <div className="absolute top-3 left-0 right-0 z-[100] mx-2.5 md:mx-3.5 animate-popover-in">
      <div
        aria-hidden="true"
        className="absolute inset-0 translate-x-[5px] translate-y-[5px] border border-border-strong bg-foreground/12 p-slash-bg pointer-events-none"
      />

      <div className="relative bg-card border-2 border-foreground p-cut-sm flex flex-col max-h-[calc(100vh-150px)] overflow-y-auto custom-scrollbar">
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {parseAnnouncement}
        </div>

        {/* Halftone Persona Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b-2 border-foreground bg-background p-halftone shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-skew w-7 h-7 bg-foreground text-background flex items-center justify-center shrink-0">
              <GiFairyWand className="w-3.5 h-3.5 p-unskew" />
            </span>
            <div className="min-w-0">
              <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground leading-none">
                QUICK IMPORT
              </span>
              <span className="text-[12.5px] font-black italic text-foreground uppercase tracking-[0.06em] block leading-tight mt-0.5">
                Smart Parser
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Smart Parser"
            className="w-7 h-7 flex items-center justify-center game-diamond bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f87171] cursor-pointer shrink-0"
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

        <div className="p-4 flex flex-col gap-4">
          {/* Skewed Sliding Tabs */}
          <div
            role="tablist"
            aria-label="Smart Parser mode"
            className="grid grid-cols-2 gap-2 px-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMenuTab === "import"}
              onClick={() => setActiveMenuTab("import")}
              className={`relative p-skew overflow-hidden border py-2 text-[10.5px] font-black italic uppercase tracking-wider transition-colors cursor-pointer ${
                activeMenuTab === "import"
                  ? "border-foreground text-background"
                  : "bg-background border-border-strong text-muted-foreground hover:border-foreground hover:text-foreground"
              }`}
            >
              {activeMenuTab === "import" && (
                <motion.span
                  layoutId="smart-parser-tab-plate"
                  transition={MOTION_SPRING.tabIndicator}
                  className="absolute inset-0 bg-foreground"
                />
              )}
              <span className="relative z-10 p-unskew block">Import Trade</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeMenuTab === "dictionary"}
              onClick={() => setActiveMenuTab("dictionary")}
              className={`relative p-skew overflow-hidden border py-2 text-[10.5px] font-black italic uppercase tracking-wider transition-colors cursor-pointer ${
                activeMenuTab === "dictionary"
                  ? "border-foreground text-background"
                  : "bg-background border-border-strong text-muted-foreground hover:border-foreground hover:text-foreground"
              }`}
            >
              {activeMenuTab === "dictionary" && (
                <motion.span
                  layoutId="smart-parser-tab-plate"
                  transition={MOTION_SPRING.tabIndicator}
                  className="absolute inset-0 bg-foreground"
                />
              )}
              <span className="relative z-10 p-unskew flex items-center justify-center gap-1.5">
                <GiBookCover className="w-3 h-3" />
                <span>Dictionary ({Object.keys(slangDict).length})</span>
              </span>
            </button>
          </div>

          {activeMenuTab === "import" ? (
            ambiguousItems.length > 0 ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-3 bg-background p-3 border-2 border-warning/70">
                  <GiHazardSign className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-black italic uppercase tracking-wide text-foreground">
                        Clarification Needed
                      </span>
                      <span className="p-skew px-2 py-0.5 bg-foreground text-background text-[9.5px] font-mono font-black uppercase tabular-nums">
                        <span className="p-unskew block">
                          {ambiguousItems.length} Left
                        </span>
                      </span>
                    </div>
                    <span className="text-[12px] text-muted-foreground leading-snug">
                      Multiple units matched. Pick the exact match for each
                      entry
                      {stagedGive.length + stagedGet.length > 0
                        ? ` (${stagedGive.length + stagedGet.length} exact already staged).`
                        : "."}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 max-h-[340px] overflow-y-auto custom-scrollbar pr-1">
                  {ambiguousItems.map((item, idx) => (
                    <div
                      key={`${idx}-${item.rawName}`}
                      className="flex flex-col p-3 bg-background border border-border-strong"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                        <p className="text-[12.5px] text-muted-foreground font-medium">
                          For{" "}
                          <strong className="text-foreground font-mono font-bold px-1.5 py-0.5 bg-card border border-border-strong mx-1">
                            “{item.rawName}”
                          </strong>
                          <span className="text-muted-foreground text-[11px] font-mono ml-1 tabular-nums">
                            (x{item.qty} ·{" "}
                            {item.col === "give" ? "You Give" : "You Get"})
                          </span>
                        </p>
                        <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground tabular-nums">
                          {idx + 1} / {ambiguousItems.length}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        {item.options.slice(0, 4).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              resolveAmbiguity(idx, opt, item.col, item.qty)
                            }
                            className="group w-full flex items-center justify-between bg-card hover:bg-foreground text-foreground hover:text-background px-3 py-2.5 border border-border-strong hover:border-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground cursor-pointer"
                          >
                            <div className="flex flex-col items-start text-left">
                              <span className="text-[12.5px] font-black italic uppercase tracking-tight">
                                {opt.name}
                              </span>
                              {opt.subtitle && (
                                <span className="text-[10.5px] font-mono text-muted-foreground group-hover:text-background/75 mt-0.5">
                                  {opt.subtitle}
                                </span>
                              )}
                            </div>
                            <span className="w-2.5 h-2.5 rotate-45 border border-current group-hover:bg-background shrink-0 ml-2" />
                          </button>
                        ))}

                        <div className="flex items-center justify-between mt-1">
                          {item.options.length > 4 ? (
                            <span className="text-[10.5px] font-mono text-muted-foreground">
                              +{item.options.length - 4} more matches
                            </span>
                          ) : (
                            <span />
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              resolveAmbiguity(idx, null, item.col, 0)
                            }
                            className="text-muted-foreground hover:text-destructive text-[10.5px] font-mono font-bold uppercase tracking-wider px-2 py-1 transition-colors cursor-pointer"
                          >
                            Skip Item
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : stagedGive.length > 0 || stagedGet.length > 0 ? (
              <div className="flex flex-col gap-3">
                <div className="bg-background p-3 border border-border-strong flex justify-between items-start gap-2">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[12px] font-black italic text-foreground uppercase tracking-wider">
                      Review Import ({stagedGive.length + stagedGet.length}{" "}
                      {stagedGive.length + stagedGet.length === 1
                        ? "unit"
                        : "units"}
                      )
                    </h3>
                    <p className="text-[11.5px] text-muted-foreground leading-relaxed">
                      Remove any unintended units before adding to the analyzer.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStagedGive([]);
                      setStagedGet([]);
                      setParseAnnouncement("Discarded staged import.");
                    }}
                    className="p-skew px-2.5 py-1 border border-border-strong hover:border-destructive hover:bg-[#b91c1c] text-muted-foreground hover:text-white text-[10px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                  >
                    <span className="p-unskew block">Discard</span>
                  </button>
                </div>

                {unpinnedActiveCount > 0 && (
                  <InlineHint variant="warning">
                    Confirming replaces {unpinnedActiveCount} unpinned{" "}
                    {unpinnedActiveCount === 1 ? "unit" : "units"} in your
                    current trade (pinned units are kept).
                  </InlineHint>
                )}

                <div className="max-h-[280px] overflow-y-auto custom-scrollbar flex flex-col gap-3 pr-1">
                  {stagedGive.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-give uppercase tracking-[0.16em]">
                        ◆ You Give ({stagedGive.length})
                      </span>
                      {stagedGive.map((card, i) => (
                        <div
                          key={`give-${card.id}-${i}`}
                          className="flex items-center justify-between bg-background p-2 border border-border-strong"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            <span className="text-[12.5px] font-black italic uppercase text-foreground truncate">
                              {card.name}
                            </span>
                            <span className="text-[10px] text-foreground font-mono font-bold bg-card px-1.5 py-0.5 border border-border-strong tabular-nums">
                              x{card.qty}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${card.name} from You Give`}
                            onClick={() =>
                              setStagedGive((prev) =>
                                prev.filter((_, idx) => idx !== i)
                              )
                            }
                            className="p-1.5 text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                          >
                            <GiTrashCan className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {stagedGet.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-foreground uppercase tracking-[0.16em]">
                        ◆ You Get ({stagedGet.length})
                      </span>
                      {stagedGet.map((card, i) => (
                        <div
                          key={`get-${card.id}-${i}`}
                          className="flex items-center justify-between bg-background p-2 border border-border-strong"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            <span className="text-[12.5px] font-black italic uppercase text-foreground truncate">
                              {card.name}
                            </span>
                            <span className="text-[10px] text-foreground font-mono font-bold bg-card px-1.5 py-0.5 border border-border-strong tabular-nums">
                              x{card.qty}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${card.name} from You Get`}
                            onClick={() =>
                              setStagedGet((prev) =>
                                prev.filter((_, idx) => idx !== i)
                              )
                            }
                            className="p-1.5 text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                          >
                            <GiTrashCan className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleConfirmReview}
                  disabled={stagedGive.length === 0 && stagedGet.length === 0}
                  className="p-skew p-hard-press p-hard-shadow-sm w-full py-2.5 bg-foreground text-background border border-foreground disabled:opacity-40 text-xs font-black italic uppercase tracking-wider flex items-center justify-center cursor-pointer"
                >
                  <span className="p-unskew flex items-center gap-2">
                    <GiCheckMark className="w-3.5 h-3.5" /> Confirm & Add to
                    Trade
                  </span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-2 bg-background border border-border-strong p-3">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-[0.16em]">
                    <GiHelp className="w-3.5 h-3.5 text-foreground" /> Format
                    Guide
                  </div>
                  <ul className="text-[12px] text-muted-foreground flex flex-col gap-1.5 leading-snug">
                    <li className="flex items-start gap-2">
                      <span className="text-foreground font-mono text-[10px] mt-0.5">
                        ▸
                      </span>
                      <span>
                        Use <strong className="text-foreground">“for”</strong>{" "}
                        or <strong className="text-foreground">“want”</strong>{" "}
                        to split your offer from theirs.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-foreground font-mono text-[10px] mt-0.5">
                        ▸
                      </span>
                      <span>
                        Keep quantities next to names (e.g.{" "}
                        <strong className="text-foreground font-mono">
                          5 x3 for 2 gogeta
                        </strong>
                        ).
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-foreground font-mono text-[10px] mt-0.5">
                        ▸
                      </span>
                      <span>
                        Ambiguous terms let you pick the exact unit before
                        importing.
                      </span>
                    </li>
                  </ul>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSmartImport();
                  }}
                  noValidate
                  className="flex flex-col gap-2"
                >
                  <label
                    htmlFor="smart-parser-offer-input"
                    className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground"
                  >
                    Trade Offer Text
                  </label>
                  <div className="flex flex-col @[26rem]/analyzer:flex-row gap-2">
                    <input
                      id="smart-parser-offer-input"
                      name="trade_offer_text"
                      ref={smartInputRef}
                      value={smartInput}
                      onChange={(e) => {
                        setSmartInput(e.target.value);
                        if (smartInputError) setSmartInputError("");
                      }}
                      placeholder="e.g. 2 gogeta for 1 vegito..."
                      aria-invalid={Boolean(smartInputError)}
                      aria-describedby={
                        smartInputError ? "smart-parser-error" : undefined
                      }
                      className={`flex-1 min-w-0 bg-input p-cut-sm border px-3 py-2.5 text-base md:text-[13px] text-foreground outline-none placeholder:text-muted-foreground transition-colors ${
                        smartInputError
                          ? "border-destructive"
                          : "border-border-strong focus:border-foreground"
                      }`}
                      autoFocus
                    />
                    <button
                      type="submit"
                      disabled={isVisuallyParsing}
                      aria-busy={isVisuallyParsing}
                      className="p-skew p-hard-press p-hard-shadow-sm bg-foreground text-background border border-foreground px-4 py-2.5 text-xs font-black italic uppercase tracking-wider flex items-center justify-center w-full @[26rem]/analyzer:w-auto @[26rem]/analyzer:min-w-[118px] disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      <span className="p-unskew flex items-center gap-1.5 whitespace-nowrap">
                        {isVisuallyParsing ? (
                          <>
                            <GiSpinningBlades className="w-3.5 h-3.5 animate-spin shrink-0" />
                            <span>Parsing...</span>
                          </>
                        ) : (
                          <span>Import Offer</span>
                        )}
                      </span>
                    </button>
                  </div>

                  {smartInputError && (
                    <div
                      id="smart-parser-error"
                      role="alert"
                      className="text-[11.5px] text-destructive font-medium flex items-start gap-1.5 leading-snug"
                    >
                      <GiHazardSign className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{smartInputError}</span>
                    </div>
                  )}
                </form>
              </div>
            )
          ) : (
            <div className="flex flex-col gap-4">
              <form
                onSubmit={handleAddSlang}
                noValidate
                className="flex flex-col gap-2"
              >
                <span className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-[0.16em]">
                  Add Custom Slang
                </span>
                <div className="flex flex-col gap-2 relative">
                  <div className="flex flex-col @[26rem]/analyzer:flex-row gap-2">
                    <div className="w-full @[26rem]/analyzer:w-[116px] shrink-0">
                      <label htmlFor="slang-key-input" className="sr-only">
                        Slang abbreviation
                      </label>
                      <input
                        id="slang-key-input"
                        name="slang_key"
                        ref={slangKeyInputRef}
                        value={newSlangKey}
                        onChange={(e) => {
                          setNewSlangKey(e.target.value);
                          if (slangKeyError) setSlangKeyError(null);
                        }}
                        placeholder="e.g. gg..."
                        aria-invalid={Boolean(slangKeyError)}
                        aria-describedby={
                          slangKeyError ? "slang-key-error" : undefined
                        }
                        className={`w-full bg-input p-cut-sm border px-3 py-2 text-base md:text-[13px] text-foreground outline-none placeholder:text-muted-foreground transition-colors ${
                          slangKeyError
                            ? "border-destructive"
                            : "border-border-strong focus:border-foreground"
                        }`}
                      />
                    </div>

                    <div className="relative flex-1 w-full" ref={dropdownRef}>
                      <label
                        htmlFor="slang-target-unit-input"
                        className="sr-only"
                      >
                        Target unit
                      </label>
                      <div
                        className={`flex items-center bg-input p-cut-sm px-2.5 py-2 transition-colors border ${
                          slangTargetError
                            ? "border-destructive"
                            : isDropdownOpen
                            ? "border-foreground"
                            : "border-border-strong"
                        }`}
                      >
                        <GiMagnifyingGlass className="w-3.5 h-3.5 text-muted-foreground mr-2 shrink-0" />
                        <input
                          id="slang-target-unit-input"
                          name="slang_target_unit"
                          ref={slangTargetInputRef}
                          type="text"
                          value={searchQuery}
                          onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setIsDropdownOpen(true);
                            if (newSlangTargetId) setNewSlangTargetId("");
                            if (slangTargetError) setSlangTargetError(null);
                          }}
                          onFocus={() => setIsDropdownOpen(true)}
                          placeholder="Target unit..."
                          aria-invalid={Boolean(slangTargetError)}
                          aria-describedby={
                            slangTargetError ? "slang-target-error" : undefined
                          }
                          className="bg-transparent text-base md:text-[13px] text-foreground w-full outline-none placeholder:text-muted-foreground"
                        />
                        {newSlangTargetId && (
                          <GiCheckMark className="w-3.5 h-3.5 text-emerald-500 ml-1.5 shrink-0" />
                        )}
                      </div>

                      {isDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-1 max-h-[220px] overflow-y-auto custom-scrollbar bg-popover border-2 border-foreground p-hard-shadow z-[110] flex flex-col p-1.5 gap-1">
                          {filteredUnits.length === 0 ? (
                            <div className="p-3 text-center text-[12px] font-mono text-muted-foreground">
                              No matches for “{searchQuery}”.
                            </div>
                          ) : (
                            filteredUnits.map((u) => {
                              const proxyUrl = getProxyImage(u.id, u.imageUrl);
                              const valText =
                                u.value === "owner"
                                  ? "O/C"
                                  : typeof u.value === "number"
                                  ? u.value.toLocaleString()
                                  : u.valueMin?.toLocaleString() || "0";
                              return (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() => {
                                    setNewSlangTargetId(u.id);
                                    setSearchQuery(u.name);
                                    setSlangTargetError(null);
                                    setIsDropdownOpen(false);
                                  }}
                                  className="flex items-center gap-2.5 w-full p-2 hover:bg-foreground hover:text-background border border-transparent transition-colors text-left group cursor-pointer focus-visible:outline-none"
                                >
                                  <div className="w-7 h-7 rounded-[2px] bg-card overflow-hidden shrink-0 flex items-center justify-center border border-border-strong">
                                    {proxyUrl ? (
                                      <img
                                        src={proxyUrl}
                                        alt={u.name}
                                        onError={(e) =>
                                          handleImageError(e, u.id)
                                        }
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <span
                                        className="text-white font-bold text-[9.5px]"
                                        style={getAvatarStyle(u.name)}
                                      >
                                        {getInitials(u.name)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-col min-w-0 flex-1">
                                    <span className="text-[12px] font-black italic uppercase truncate">
                                      {u.name}
                                    </span>
                                    {u.subtitle && (
                                      <span className="text-[10px] font-mono text-muted-foreground group-hover:text-background/70 truncate">
                                        {u.subtitle}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] font-mono font-bold shrink-0 ml-1 tabular-nums">
                                    {valText}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="p-skew p-hard-press p-hard-shadow-sm w-full py-2 bg-foreground text-background border border-foreground text-xs font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew block">Add Slang Mapping</span>
                  </button>
                </div>

                {slangKeyError && (
                  <p
                    id="slang-key-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive leading-snug"
                  >
                    {slangKeyError}
                  </p>
                )}
                {slangTargetError && (
                  <p
                    id="slang-target-error"
                    role="alert"
                    className="text-[11px] font-medium text-destructive leading-snug"
                  >
                    {slangTargetError}
                  </p>
                )}
              </form>

              <div className="flex flex-col gap-2">
                <span className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-[0.16em]">
                  Saved Dictionary ({Object.keys(slangDict).length})
                </span>
                {Object.keys(slangDict).length === 0 ? (
                  <p className="text-[12px] text-muted-foreground p-3 bg-background border border-dashed border-border-strong font-mono">
                    Dictionary empty. Add abbreviations above for instant
                    parsing.
                  </p>
                ) : (
                  <div className="max-h-[190px] overflow-y-auto custom-scrollbar flex flex-col gap-1.5 pr-1">
                    {Object.entries(slangDict).map(([key, targetId]) => {
                      const targetUnit = ALL_UNITS.find(
                        (u) => u.id === targetId
                      );
                      const targetName = targetUnit?.name || targetId;

                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between bg-background p-2.5 border border-border-strong hover:border-foreground transition-colors"
                        >
                          <div className="flex items-center gap-2 overflow-hidden">
                            <span className="p-skew px-1.5 py-0.5 bg-foreground text-background text-[10.5px] font-mono font-black shrink-0">
                              <span className="p-unskew block">{key}</span>
                            </span>
                            <span className="text-muted-foreground font-mono text-[11px]">
                              →
                            </span>
                            <span className="text-[12px] font-bold text-foreground truncate">
                              {targetName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveSlang(key)}
                            aria-label={`Remove slang ${key}`}
                            className="p-skew w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-white bg-card hover:bg-[#b91c1c] border border-border-strong hover:border-[#dc2626] transition-colors cursor-pointer shrink-0 ml-2"
                            title={`Delete “${key}”`}
                          >
                            <GiTrashCan className="w-3.5 h-3.5 p-unskew" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
