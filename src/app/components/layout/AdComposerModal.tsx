import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  GiTrade,
  GiMegaphone,
  GiChest,
  GiHourglass,
  GiShieldEchoes,
} from "react-icons/gi";
import { ArrowUpRight, Search, Plus, Minus, X, RefreshCw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useTradeStore } from "../../../store/useTradeStore";
import { useTradingAdsStore } from "../../../store/useTradingAdsStore";
import { useAuthStore } from "../../../store/useAuthStore";
import { useInventoryStore } from "../../../store/useInventoryStore";
import { useUnits } from "../../../context/UnitContext";
import { TradeCard, MasterUnit, UnitLevelTag } from "../../../types";
import { useNotificationStore } from "../../../store/useNotificationStore";
import { useToastStore } from "../../../store/useToastStore";
import { triggerHaptic } from "../../../data/helpers";
import { logger } from "../../../lib/logger";
import {
  getProxyImage,
  handleImageError,
  getTier,
  TIER_CONFIG,
  LEVEL_TAG_META,
} from "../../../data";
import { filterAndRankUnits } from "../../../lib/unitSearch";
import { getAvatarStyle, getInitials } from "../TradeAnalyzer/summaryUtils";
import { AsyncButton } from "../ui/AsyncButton";
import { useAdCooldown } from "../../../hooks/useAdCooldown";
import { usePrefersReducedMotion } from "../../../lib/motionTokens";

const MAX_NOTE_LENGTH = 500;
const MAX_ACTIVE_ADS_REGULAR_DISPLAY = 3;

const TTL_OPTIONS = [
  { hours: 1, label: "1h" },
  { hours: 4, label: "4h" },
  { hours: 12, label: "12h" },
  { hours: 24, label: "24h" },
];

const PRESET_NOTES = [
  "Upgrading only",
  "Downgrading only",
  "Accepting lower value",
  "Strictly fair trades",
  "DM on Discord to offer",
  "NLF: Low demand units",
];

const FORMAT_OPTIONS = [
  {
    id: "standard" as const,
    index: "01",
    label: "Specific Trade",
    sub: "Give & Get",
    icon: GiTrade,
    offsetClass: "md:ml-0 md:-rotate-[1.4deg]",
  },
  {
    id: "lf_offers" as const,
    index: "02",
    label: "Taking Offers",
    sub: "Open Request",
    icon: GiMegaphone,
    offsetClass: "md:ml-3 md:rotate-[0.2deg]",
  },
  {
    id: "inventory" as const,
    index: "03",
    label: "Vault Showcase",
    sub: "Top 10 Units",
    icon: GiChest,
    offsetClass: "md:ml-6 md:-rotate-[0.9deg]",
  },
];

const COMMAND_SPRING = {
  type: "spring" as const,
  stiffness: 520,
  damping: 36,
  mass: 0.8,
};

function formatPublishError(err: unknown): string {
  const errObj =
    err && typeof err === "object" ? (err as { message?: unknown }) : null;
  const raw =
    typeof errObj?.message === "string" ? errObj.message.trim() : "";
  const lower = raw.toLowerCase();

  if (lower.includes("infinite recursion")) {
    return "Trade board is temporarily unavailable. Please try again in a few minutes.";
  }
  if (
    lower.includes("active listing limit") ||
    lower.includes("listing limit reached")
  ) {
    return "You already have 3 active listings. Delete one before posting a new ad.";
  }
  if (lower.includes("cooldown")) {
    return raw;
  }
  if (
    lower.includes("rate limit") ||
    lower.includes("429") ||
    lower.includes("too many requests")
  ) {
    return "You are posting too quickly. Please wait a moment and try again.";
  }
  if (lower.includes("jwt") || lower.includes("session")) {
    return "Your session expired. Sign in with Discord again to continue.";
  }
  return raw.length > 0
    ? raw
    : "Could not publish trade ad. Please try again.";
}

export function AdComposerModal() {
  const reducedMotion = usePrefersReducedMotion();
  const profile = useAuthStore((s) => s.profile);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);

  const giveItems = useTradeStore((s) => s.giveItems);
  const getItems = useTradeStore((s) => s.getItems);
  const composerMode = useTradeStore((s) => s.composerMode);
  const isComposerOpen = useTradeStore((s) => s.isComposerOpen);
  const setComposerOpen = useTradeStore((s) => s.setComposerOpen);

  const createAd = useTradingAdsStore((s) => s.createAd);
  const inventoryItems = useInventoryStore((s) => s.items);
  const addToast = useToastStore((s) => s.addToast);
  const { units: ALL_UNITS } = useUnits();
  const {
    isStaff,
    activeAdsCount,
    pendingQueueCount,
    isAtMaxActiveAds,
    isOnCooldown,
    formattedCooldown,
  } = useAdCooldown();

  const [adType, setAdType] = useState<"standard" | "lf_offers" | "inventory">(
    "standard"
  );
  const [draftGive, setDraftGive] = useState<TradeCard[]>([]);
  const [draftGet, setDraftGet] = useState<TradeCard[]>([]);
  const [giveSearch, setGiveSearch] = useState("");
  const [getSearch, setGetSearch] = useState("");
  const [activeSearchSide, setActiveSearchSide] = useState<"give" | "get" | null>(
    null
  );
  const [showVaultQuickAdd, setShowVaultQuickAdd] = useState(false);
  const [note, setNote] = useState("");
  const [ttl, setTtl] = useState(4);
  const [isPublishing, setIsPublishing] = useState(false);
  const [error, setError] = useState("");
  const [itemsError, setItemsError] = useState("");
  const [noteError, setNoteError] = useState("");
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const publishingLockRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFormatBtnRef = useRef<HTMLButtonElement>(null);
  const noteTextareaRef = useRef<HTMLTextAreaElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isComposerOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setAdType(composerMode);
      setDraftGive(giveItems.map((c) => ({ ...c })));
      setDraftGet(getItems.map((c) => ({ ...c })));
      setGiveSearch("");
      setGetSearch("");
      setActiveSearchSide(null);
      setShowVaultQuickAdd(false);
      setError("");
      setItemsError("");
      setNoteError("");
      setShowDiscardConfirm(false);
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      const focusTimer = setTimeout(() => {
        firstFormatBtnRef.current?.focus();
      }, 40);
      return () => clearTimeout(focusTimer);
    } else if (!isComposerOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      if (
        previousFocusRef.current &&
        typeof previousFocusRef.current.focus === "function"
      ) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
    }
  }, [isComposerOpen, composerMode, giveItems, getItems]);

  const toTradeCard = useCallback((master: MasterUnit): TradeCard => {
    const val =
      typeof master.value === "number"
        ? master.value
        : typeof master.valueMin === "number" && master.valueMin > 0
        ? master.valueMin
        : 0;
    const autoPure: UnitLevelTag | undefined =
      master.tier === "Pure" || master.id.endsWith("-pure") ? "P" : undefined;
    return {
      id: master.id,
      name: master.name,
      subtitle: master.subtitle,
      value: val,
      qty: 1,
      levelTag: autoPure,
    };
  }, []);

  const handleAddUnitToDraft = useCallback(
    (side: "give" | "get", master: MasterUnit) => {
      triggerHaptic("light");
      const setter = side === "give" ? setDraftGive : setDraftGet;
      setter((prev) => {
        const idx = prev.findIndex((c) => c.id === master.id);
        if (idx >= 0) {
          return prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + 1 } : c));
        }
        return [...prev, toTradeCard(master)];
      });
      if (side === "give") {
        setGiveSearch("");
      } else {
        setGetSearch("");
      }
      setActiveSearchSide(null);
    },
    [toTradeCard]
  );

  const handleDraftQty = useCallback(
    (side: "give" | "get", id: string, delta: number) => {
      triggerHaptic("light");
      const setter = side === "give" ? setDraftGive : setDraftGet;
      setter((prev) =>
        prev
          .map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c))
          .filter((c) => c.qty > 0)
      );
    },
    []
  );

  const handleDraftRemove = useCallback((side: "give" | "get", id: string) => {
    triggerHaptic("light");
    const setter = side === "give" ? setDraftGive : setDraftGet;
    setter((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleDraftLevelTag = useCallback(
    (side: "give" | "get", id: string, tag: UnitLevelTag) => {
      triggerHaptic("light");
      const setter = side === "give" ? setDraftGive : setDraftGet;
      setter((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, levelTag: c.levelTag === tag ? undefined : tag }
            : c
        )
      );
    },
    []
  );

  const giveMatches = useMemo(
    () =>
      giveSearch.trim()
        ? filterAndRankUnits(ALL_UNITS, giveSearch).slice(0, 7)
        : [],
    [ALL_UNITS, giveSearch]
  );

  const getMatches = useMemo(
    () =>
      getSearch.trim()
        ? filterAndRankUnits(ALL_UNITS, getSearch).slice(0, 7)
        : [],
    [ALL_UNITS, getSearch]
  );

  const analyzerHasDifferentItems = useMemo(() => {
    if (giveItems.length === 0 && getItems.length === 0) return false;
    const sig = (arr: TradeCard[]) =>
      arr.map((i) => `${i.id}:${i.qty}`).join("|");
    return sig(giveItems) !== sig(draftGive) || sig(getItems) !== sig(draftGet);
  }, [giveItems, getItems, draftGive, draftGet]);

  const hasGiveItems = draftGive.length > 0;
  const hasGetItems = draftGet.length > 0;
  const unpinnedInventory = inventoryItems.filter((i) => !i.is_pinned);
  const hasUnpinnedInventory = unpinnedInventory.length > 0;

  useEffect(() => {
    if (!itemsError) return;
    if (adType === "standard" && hasGiveItems && hasGetItems) {
      setItemsError("");
    } else if (adType === "lf_offers" && hasGiveItems) {
      setItemsError("");
    } else if (adType === "inventory" && hasUnpinnedInventory) {
      setItemsError("");
    }
  }, [adType, hasGiveItems, hasGetItems, hasUnpinnedInventory, itemsError]);

  useEffect(() => {
    if (noteError && note.trim().length <= MAX_NOTE_LENGTH) {
      setNoteError("");
    }
  }, [note, noteError]);

  const forceClose = useCallback(() => {
    triggerHaptic("light");
    setShowDiscardConfirm(false);
    setError("");
    setItemsError("");
    setNoteError("");
    setNote("");
    setComposerOpen(false);
  }, [setComposerOpen]);

  const handleClose = useCallback(() => {
    if (isPublishing) return;
    if (note.trim().length > 0 && !showDiscardConfirm) {
      triggerHaptic("light");
      setShowDiscardConfirm(true);
      return;
    }
    forceClose();
  }, [isPublishing, note, showDiscardConfirm, forceClose]);

  useEffect(() => {
    if (!isComposerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else {
          handleClose();
        }
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement))
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            !dialogRef.current.contains(document.activeElement))
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isComposerOpen, showDiscardConfirm, handleClose]);

  const handlePublish = async () => {
    if (publishingLockRef.current || isPublishing) return;

    setError("");
    setItemsError("");
    setNoteError("");

    if (!profile) {
      setError("Sign in with Discord to publish a trade listing.");
      addToast("Sign in with Discord to publish a trade listing.", "warning", {
        action: {
          label: "Login",
          onClick: loginWithDiscord,
        },
      });
      return;
    }

    if (!isStaff) {
      if (isOnCooldown) {
        setError(
          `Posting cooldown active. You can publish another listing in ${formattedCooldown}.`
        );
        return;
      }
      if (isAtMaxActiveAds) {
        setError(
          pendingQueueCount > 0
            ? `Maximum active listings reached: ${activeAdsCount} total (includes ${pendingQueueCount} queued offline).`
            : "Maximum active listings reached: Regular users can have at most 3 active listings at a time."
        );
        return;
      }
    }

    let nextItemsError = "";
    if (adType === "standard") {
      if (!hasGiveItems && !hasGetItems) {
        nextItemsError =
          "Search and add at least 1 unit to both Offering and Requesting before publishing a Specific Trade.";
      } else if (!hasGiveItems) {
        nextItemsError =
          "Search and add at least 1 unit to Offering before publishing.";
      } else if (!hasGetItems) {
        nextItemsError =
          "Add at least 1 unit to Requesting, or switch Listing Type to Taking Offers.";
      }
    } else if (adType === "lf_offers") {
      if (!hasGiveItems) {
        nextItemsError =
          "Search and add at least 1 unit to Offering before publishing an open-offer listing.";
      }
    } else if (adType === "inventory") {
      if (!hasUnpinnedInventory) {
        nextItemsError =
          "Your Vault has no unlocked units to showcase. Add or unlock units in My Vault first.";
      }
    }

    const trimmedNote = note.trim();
    let nextNoteError = "";
    if (note.length > MAX_NOTE_LENGTH) {
      nextNoteError = `Trade note exceeds the ${MAX_NOTE_LENGTH}-character limit by ${
        note.length - MAX_NOTE_LENGTH
      } characters. Shorten your note to publish.`;
    }

    if (nextItemsError || nextNoteError) {
      setItemsError(nextItemsError);
      setNoteError(nextNoteError);
      if (nextItemsError) {
        firstFormatBtnRef.current?.focus();
      } else if (nextNoteError) {
        noteTextareaRef.current?.focus();
      }
      return;
    }

    publishingLockRef.current = true;
    setIsPublishing(true);

    try {
      let submitGive = draftGive;

      if (adType === "inventory") {
        const ObjectCards: TradeCard[] = [];

        const sortedInv = [...inventoryItems].sort((a, b) => {
          const m1 = ALL_UNITS.find((u) => u.id === a.unit_id);
          const m2 = ALL_UNITS.find((u) => u.id === b.unit_id);

          const v1 = m1
            ? m1.value === "owner"
              ? 999999999
              : Number(m1.value)
            : 0;
          const v2 = m2
            ? m2.value === "owner"
              ? 999999999
              : Number(m2.value)
            : 0;

          return v2 - v1;
        });

        for (const itm of sortedInv) {
          if (itm.is_pinned) continue;
          if (ObjectCards.length >= 10) break;

          const master = ALL_UNITS.find((u) => u.id === itm.unit_id);
          if (!master) continue;

          ObjectCards.push({
            id: itm.unit_id,
            name: master.name,
            qty: 1,
            value:
              master.value === "owner" || master.valueDisplay === "O/C"
                ? 0
                : Number(master.value),
            subtitle: master.subtitle,
          });
        }

        submitGive = ObjectCards;
      }

      const result = await createAd({
        userId: profile.id,
        giveItems: submitGive,
        getItems:
          adType === "lf_offers" || adType === "inventory" ? [] : draftGet,
        note: trimmedNote,
        ttlHours: ttl,
        adType,
      });

      if (result?.error) {
        throw result.error;
      }

      if (result.queued) {
        triggerHaptic("medium");
        addToast(
          "Offline. Your listing is queued and will publish automatically when you reconnect.",
          "info",
          {
            duration: 6000,
            dedupeKey: "ad-queued-offline",
          }
        );
        setNote("");
        setShowDiscardConfirm(false);
        setComposerOpen(false);
        return;
      }

      window.dispatchEvent(new Event("academy-posted-ad"));

      addToast("Published your listing to the Live Trading Board.", "success");

      triggerHaptic("medium");
      setNote("");
      setShowDiscardConfirm(false);
      setComposerOpen(false);

      window.document.dispatchEvent(
        new CustomEvent("navigate", {
          detail: "trading-ads",
        })
      );
    } catch (err: unknown) {
      logger.error("ASTD-UI-032", "Ad publish failed", { err });

      const errMessage = formatPublishError(err);

      setError(errMessage);

      addToast(errMessage, "error", {
        action: {
          label: "Retry",
          onClick: () => {
            void handlePublish();
          },
        },
      });

      void useNotificationStore.getState().createNotification({
        user_id: profile.id,
        type: "warning",
        message: "Failed to publish trade ad. You may be rate limited.",
      });
    } finally {
      publishingLockRef.current = false;
      setIsPublishing(false);
    }
  };

  const renderEditableSide = (
    side: "give" | "get",
    items: TradeCard[],
    searchVal: string,
    setSearchVal: (v: string) => void,
    matches: MasterUnit[],
    emptyHint: string
  ) => {
    const isDropdownVisible =
      activeSearchSide === side && searchVal.trim().length > 0;
    return (
      <div className="flex flex-col gap-2">
        {/* Inline Unit Search Box */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchVal}
            onFocus={() => setActiveSearchSide(side)}
            onBlur={() => {
              window.setTimeout(() => {
                setActiveSearchSide((prev) => (prev === side ? null : prev));
              }, 160);
            }}
            onChange={(e) => {
              setSearchVal(e.target.value);
              setActiveSearchSide(side);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches.length > 0) {
                e.preventDefault();
                handleAddUnitToDraft(side, matches[0]);
              }
            }}
            placeholder={
              side === "give"
                ? "Add unit you are offering (name or anime)..."
                : "Add unit you want (name or anime)..."
            }
            aria-label={
              side === "give"
                ? "Search unit to add to Offering"
                : "Search unit to add to Requesting"
            }
            className="w-full h-8 pl-8 pr-7 bg-card text-foreground text-[12px] border border-border-strong focus:border-foreground rounded-[2px] outline-none placeholder:text-muted-foreground/70"
          />
          {searchVal && (
            <button
              type="button"
              onClick={() => setSearchVal("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {isDropdownVisible && (
            <div className="absolute left-0 right-0 top-full mt-1 z-40 bg-card border-2 border-foreground shadow-xl max-h-48 overflow-y-auto custom-scrollbar divide-y divide-border">
              {matches.length === 0 ? (
                <div className="px-3 py-2 text-[11px] font-mono text-muted-foreground">
                  No units matched "{searchVal.trim()}"
                </div>
              ) : (
                matches.map((u) => {
                  const tKey = getTier(u);
                  const tColor = TIER_CONFIG[tKey]?.badgeColor || "#71717a";
                  const pUrl = getProxyImage(u.id, u.imageUrl);
                  const valText =
                    u.value === "owner" || u.valueDisplay === "O/C"
                      ? "O/C"
                      : u.valueDisplay ||
                        (typeof u.value === "number" && u.value > 0
                          ? u.value.toLocaleString()
                          : "N/A");
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => handleAddUnitToDraft(side, u)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-foreground hover:text-background transition-colors cursor-pointer group/opt"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-[2px] bg-muted border border-border overflow-hidden shrink-0 flex items-center justify-center">
                          {pUrl ? (
                            <img
                              src={pUrl}
                              alt=""
                              className="w-full h-full object-cover"
                              onError={(e) => handleImageError(e, u.id)}
                            />
                          ) : (
                            <span
                              className="text-[8px] font-black text-white"
                              style={getAvatarStyle(u.name)}
                            >
                              {getInitials(u.name)}
                            </span>
                          )}
                        </div>
                        <span
                          className="p-skew px-1 py-[0.5px] font-mono text-[8px] font-black uppercase text-white shrink-0"
                          style={{ backgroundColor: tColor }}
                        >
                          <span className="p-unskew block">{tKey}</span>
                        </span>
                        <div className="min-w-0">
                          <span className="block text-[11.5px] font-black italic uppercase truncate leading-tight">
                            {u.name}
                          </span>
                          {u.subtitle && (
                            <span className="block text-[9.5px] font-mono opacity-70 truncate leading-none">
                              {u.subtitle}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-[10.5px] font-black tabular-nums shrink-0">
                        {valText}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Added Units List with Qty & P / M / R Level Tags */}
        {items.length === 0 ? (
          <span className="text-[11px] text-muted-foreground font-mono py-0.5">
            {emptyHint}
          </span>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-[190px] overflow-y-auto custom-scrollbar pr-0.5">
            {items.map((item) => {
              const master = ALL_UNITS.find((u) => u.id === item.id);
              const proxyUrl = master
                ? getProxyImage(item.id, master.imageUrl)
                : null;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 bg-card border border-border-strong rounded-[2px] px-2 py-1.5 text-[11px]"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="w-6 h-6 rounded-[2px] overflow-hidden shrink-0 bg-muted flex items-center justify-center border border-border">
                      {proxyUrl ? (
                        <img
                          src={proxyUrl}
                          alt=""
                          className="w-full h-full object-cover"
                          onError={(e) => handleImageError(e, item.id)}
                        />
                      ) : (
                        <span
                          className="text-[8px] text-white font-black"
                          style={getAvatarStyle(item.name)}
                        >
                          {getInitials(item.name)}
                        </span>
                      )}
                    </div>
                    <span className="font-black italic uppercase tracking-tight text-foreground truncate text-[11.5px]">
                      {item.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* P / M / R Unit Level Attribute Toggle */}
                    <div
                      className="inline-flex items-center border border-border-strong bg-background rounded-[2px] overflow-hidden"
                      role="group"
                      aria-label={`${item.name} level tag`}
                    >
                      {(["P", "M", "R"] as const).map((tagKey) => {
                        const meta = LEVEL_TAG_META[tagKey];
                        const isTagActive = item.levelTag === tagKey;
                        return (
                          <button
                            key={tagKey}
                            type="button"
                            data-tooltip={meta.label}
                            data-tooltip-sub={meta.tip}
                            data-tooltip-side="top"
                            aria-pressed={isTagActive}
                            onClick={() =>
                              handleDraftLevelTag(side, item.id, tagKey)
                            }
                            style={
                              isTagActive
                                ? {
                                    backgroundColor: meta.bg,
                                    color: meta.text,
                                  }
                                : undefined
                            }
                            className={`px-1.5 py-0.5 font-mono text-[9.5px] font-black transition-colors cursor-pointer ${
                              isTagActive
                                ? ""
                                : "text-muted-foreground hover:text-foreground hover:bg-muted"
                            }`}
                          >
                            {tagKey}
                          </button>
                        );
                      })}
                    </div>

                    {/* Qty Stepper */}
                    <div className="inline-flex items-center border border-border-strong bg-background rounded-[2px]">
                      <button
                        type="button"
                        onClick={() => handleDraftQty(side, item.id, -1)}
                        aria-label={`Decrease ${item.name} quantity`}
                        className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-1 font-mono text-[10.5px] font-black tabular-nums text-foreground min-w-[20px] text-center">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDraftQty(side, item.id, 1)}
                        aria-label={`Increase ${item.name} quantity`}
                        className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Remove */}
                    <button
                      type="button"
                      onClick={() => handleDraftRemove(side, item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const activeFormat =
    FORMAT_OPTIONS.find((f) => f.id === adType) || FORMAT_OPTIONS[0];
  const isNoteOverLimit = note.length > MAX_NOTE_LENGTH;
  const noteRatio = Math.min(100, (note.length / MAX_NOTE_LENGTH) * 100);
  const isOffline = typeof navigator !== "undefined" && !navigator.onLine;

  const giveTotalQty = draftGive.reduce((s, i) => s + i.qty, 0);
  const getTotalQty = draftGet.reduce((s, i) => s + i.qty, 0);
  const vaultReadyCount = Math.min(10, unpinnedInventory.length);

  const isLoadoutReady =
    adType === "standard"
      ? hasGiveItems && hasGetItems
      : adType === "lf_offers"
      ? hasGiveItems
      : hasUnpinnedInventory;

  const statusMeta = (() => {
    if (error) {
      return {
        label: "Check error",
        dotClass: "bg-destructive",
      };
    }
    if (isOnCooldown && !isStaff) {
      return {
        label: `Cooldown ${formattedCooldown}`,
        dotClass: "bg-warning",
      };
    }
    if (isAtMaxActiveAds && !isStaff) {
      return {
        label: `Limit ${activeAdsCount}/${MAX_ACTIVE_ADS_REGULAR_DISPLAY}`,
        dotClass: "bg-destructive",
      };
    }
    if (isOffline) {
      return {
        label: "Offline queue",
        dotClass: "bg-warning",
      };
    }
    if (!isLoadoutReady) {
      return {
        label: "Add units first",
        dotClass: "bg-muted-foreground",
      };
    }
    return {
      label: "Ready to post",
      dotClass: "bg-success",
    };
  })();

  return (
    <AnimatePresence>
      {isComposerOpen && (
        <motion.div
          key="ad-composer-overlay"
          ref={dialogRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, pointerEvents: "auto" }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={{ duration: reducedMotion ? 0.01 : 0.12 }}
          className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-6 bg-black/80 select-none font-sans"
          role="dialog"
          aria-modal="true"
          aria-label="Publish Trade Ad"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          {/* Outer offset backing wrapper for physical cutout shadow */}
          <motion.div
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10 }
            }
            animate={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 8 }
            }
            transition={
              reducedMotion
                ? { duration: 0.01 }
                : { duration: 0.15, ease: [0.16, 1, 0.3, 1] }
            }
            style={{ willChange: "transform, opacity" }}
            className="relative w-full max-w-[860px] max-h-[92vh] flex flex-col"
          >
            {/* Hard cutout shadow frame behind the clipped modal */}
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[7px] translate-y-[7px] bg-foreground/15 border border-foreground/25 p-slash-bg p-panel"
            />

            {/* Main clipped slab */}
            <div className="relative bg-card border border-border-strong p-cut-sm sm:p-panel flex flex-col max-h-[92dvh] overflow-hidden shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)]">
              {/* Top crisp diagonal hairline bar */}
              <div
                aria-hidden="true"
                className="h-[3px] w-full bg-foreground shrink-0 flex"
              >
                <span className="w-[41%] bg-foreground" />
                <span className="flex-1 bg-border-strong" />
              </div>

              {/* Close button (refined crimson diamond) */}
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close Publish Trade Ad modal"
                className="absolute top-3.5 right-3.5 sm:right-4 z-30 inline-flex items-center justify-center w-8 h-8 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white active:scale-95 transition-[background-color,border-color,transform] duration-150 cursor-pointer game-diamond drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f87171]"
              >
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  className="w-3.5 h-3.5 game-undiamond"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5" />
                </svg>
              </button>

              {/* Main asymmetric split body (flex-col on mobile prevents row clipping) */}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col md:grid md:grid-cols-[41%_59%]">
                {/* LEFT COLUMN: Editorial Command Rail */}
                <aside className="relative shrink-0 overflow-visible md:overflow-hidden bg-background p-halftone border-b md:border-b-0 md:border-r border-border-strong flex flex-col justify-between pt-6 pb-5 px-5 sm:p-6 md:pt-6">
                  {/* Subtle angled editorial slash lines */}
                  <div
                    aria-hidden="true"
                    className="hidden md:block pointer-events-none absolute -top-12 -right-8 w-24 h-[140%] rotate-[14deg] border-l border-r border-foreground/[0.06]"
                  />

                  {/* Giant dynamic ghost numeral */}
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute -bottom-8 -right-4 pointer-events-none overflow-hidden"
                  >
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={activeFormat.index}
                        initial={
                          reducedMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: 20, x: 10 }
                        }
                        animate={{ opacity: 1, y: 0, x: 0 }}
                        exit={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: -18, x: -10 }
                        }
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="block font-black italic text-[148px] leading-[0.82] tracking-[-0.06em] p-ghost-num"
                      >
                        {activeFormat.index}
                      </motion.span>
                    </AnimatePresence>
                  </div>

                  <div className="relative z-10 flex flex-col gap-5 sm:gap-6">
                    {/* Cutout Title Block */}
                    <div className="flex flex-col items-start gap-1.5 pr-12 md:pr-0 pl-1 md:pl-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-block w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                        <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground">
                          New Listing
                        </span>
                      </div>

                      <h2 className="flex flex-col items-start leading-none mt-0.5">
                        <span className="text-[14px] sm:text-[16px] font-black italic uppercase tracking-[0.06em] text-muted-foreground ml-1">
                          Publish
                        </span>
                        <span className="p-skew mt-0.5 inline-block bg-foreground text-background px-3 sm:px-3.5 py-1 p-hard-shadow">
                          <span className="p-unskew block text-[22px] sm:text-[27px] font-black italic uppercase tracking-[-0.03em] leading-[1.02]">
                            Trade Ad
                          </span>
                        </span>
                      </h2>

                      <div className="mt-1.5 flex items-center gap-2">
                        {isStaff ? (
                          <span className="p-skew inline-flex items-center px-2.5 py-0.5 bg-card border border-border-strong text-foreground text-[10px] font-mono font-bold uppercase tracking-wider p-hard-shadow-sm">
                            <span className="p-unskew flex items-center gap-1.5">
                              <GiShieldEchoes className="w-3 h-3" />
                              Staff Bypass
                            </span>
                          </span>
                        ) : (
                          <span className="p-skew inline-flex items-center px-2.5 py-0.5 bg-card border border-border text-muted-foreground text-[10px] font-mono font-bold uppercase tracking-wider tabular-nums">
                            <span className="p-unskew">
                              {activeAdsCount}/{MAX_ACTIVE_ADS_REGULAR_DISPLAY}{" "}
                              Active
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Staggered Persona Command Stack */}
                    <div
                      className="flex flex-col gap-2"
                      role="radiogroup"
                      aria-label="Listing Type"
                    >
                      <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground flex items-center gap-2">
                        <span>Listing Type</span>
                        <span className="flex-1 h-px bg-border" />
                      </span>

                      <div className="flex flex-col gap-2 sm:gap-2.5 pt-0.5 px-1 md:px-0">
                        {FORMAT_OPTIONS.map((fmt, idx) => {
                          const Icon = fmt.icon;
                          const isSelected = adType === fmt.id;
                          return (
                            <motion.div
                              key={fmt.id}
                              initial={
                                reducedMotion
                                  ? false
                                  : { opacity: 0, x: -16 }
                              }
                              animate={{ opacity: 1, x: 0 }}
                              transition={{
                                delay: reducedMotion ? 0 : 0.04 + idx * 0.045,
                                duration: 0.22,
                                ease: [0.16, 1, 0.3, 1],
                              }}
                              className={fmt.offsetClass}
                            >
                              <button
                                ref={idx === 0 ? firstFormatBtnRef : undefined}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                onClick={() => {
                                  triggerHaptic("light");
                                  setAdType(fmt.id);
                                }}
                                className={`group relative w-full p-skew px-3 sm:px-3.5 py-2.5 text-left cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background game-sheen transition-[transform,border-color,color] duration-150 ${
                                  isSelected
                                    ? "border-foreground text-background md:translate-x-1.5"
                                    : "border-border-strong bg-card/85 hover:bg-card text-foreground hover:border-foreground md:hover:translate-x-1.5"
                                }`}
                              >
                                {/* Shared-element sliding high-contrast inverted plate */}
                                {isSelected && (
                                  <motion.span
                                    layoutId="ad-composer-command-plate"
                                    transition={
                                      reducedMotion
                                        ? { duration: 0 }
                                        : COMMAND_SPRING
                                    }
                                    aria-hidden="true"
                                    className="absolute inset-0 bg-foreground p-hard-shadow pointer-events-none"
                                  />
                                )}

                                <span className="p-unskew relative z-10 flex items-center justify-between gap-2.5">
                                  <span className="flex items-center gap-3 min-w-0">
                                    <span
                                      className={`text-[10px] font-mono font-black tabular-nums tracking-wider shrink-0 ${
                                        isSelected
                                          ? "text-background/60"
                                          : "text-muted-foreground"
                                      }`}
                                    >
                                      {fmt.index}
                                    </span>
                                    <span
                                      className={`w-7 h-7 flex items-center justify-center shrink-0 border transition-colors ${
                                        isSelected
                                          ? "bg-background text-foreground border-background"
                                          : "bg-background text-foreground border-border-strong group-hover:border-foreground"
                                      }`}
                                    >
                                      <Icon className="w-3.5 h-3.5" />
                                    </span>
                                    <span className="flex flex-col min-w-0">
                                      <span
                                        className={`text-[13px] font-black italic uppercase tracking-[0.02em] leading-tight truncate ${
                                          isSelected
                                            ? "text-background"
                                            : "text-foreground"
                                        }`}
                                      >
                                        {fmt.label}
                                      </span>
                                      <span
                                        className={`text-[10.5px] font-mono truncate ${
                                          isSelected
                                            ? "text-background/75"
                                            : "text-muted-foreground"
                                        }`}
                                      >
                                        {fmt.sub}
                                      </span>
                                    </span>
                                  </span>

                                  <span
                                    aria-hidden="true"
                                    className={`text-[13px] font-black leading-none transition-[transform,opacity] duration-150 shrink-0 ${
                                      isSelected
                                        ? "text-background opacity-100 translate-x-0"
                                        : "text-muted-foreground opacity-0 -translate-x-1.5 group-hover:opacity-60 group-hover:translate-x-0"
                                    }`}
                                  >
                                    ▸
                                  </span>
                                </span>
                              </button>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Subtle Atlus-style keycap hint footer */}
                  <div className="relative z-10 hidden md:flex items-center gap-4 pt-8 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <kbd className="p-skew px-1.5 py-0.5 bg-card border border-border-strong text-foreground text-[9.5px] font-bold">
                        <span className="p-unskew block">ESC</span>
                      </kbd>
                      <span>Close</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <kbd className="p-skew px-1.5 py-0.5 bg-card border border-border-strong text-foreground text-[9.5px] font-bold">
                        <span className="p-unskew block">CTRL+↵</span>
                      </kbd>
                      <span>Post</span>
                    </span>
                  </div>
                </aside>

                {/* RIGHT COLUMN: Composition Stage */}
                <div className="relative flex flex-col gap-5 p-5 sm:p-6 pt-5 md:pt-12 bg-card">
                  {/* Inline Alert Strip Stack */}
                  <AnimatePresence initial={false}>
                    {showDiscardConfirm && (
                      <motion.div
                        key="discard"
                        role="alert"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16 }}
                        className="bg-background border border-warning/60 p-3.5 flex flex-col gap-2.5 p-hard-shadow-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span className="p-skew px-1.5 py-0.5 bg-warning text-warning-foreground text-[9.5px] font-mono font-black uppercase">
                            <span className="p-unskew block">Draft</span>
                          </span>
                          <span className="text-[12px] font-semibold text-foreground leading-snug">
                            Discard your unsaved trade note and close?
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowDiscardConfirm(false)}
                            className="p-skew px-3 py-1 bg-card border border-border-strong hover:border-foreground text-foreground text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                          >
                            <span className="p-unskew block">Keep</span>
                          </button>
                          <button
                            type="button"
                            onClick={forceClose}
                            className="p-skew px-3 py-1 bg-destructive text-destructive-foreground border border-destructive text-[11px] font-bold uppercase tracking-wider cursor-pointer hover:brightness-110 transition-[filter]"
                          >
                            <span className="p-unskew block">Discard</span>
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {isOffline && (
                      <motion.div
                        key="offline"
                        role="status"
                        aria-live="polite"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="bg-background border border-warning/50 px-3.5 py-2.5 text-[11.5px] text-foreground flex items-center gap-2.5"
                      >
                        <span className="p-skew px-1.5 py-0.5 bg-warning text-warning-foreground text-[9.5px] font-mono font-black uppercase shrink-0">
                          <span className="p-unskew block">Offline</span>
                        </span>
                        <span className="leading-snug text-muted-foreground">
                          Your listing will queue and post automatically when
                          reconnected.
                        </span>
                      </motion.div>
                    )}

                    {error && (
                      <motion.div
                        key="error"
                        role="alert"
                        aria-live="polite"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="bg-background border border-destructive/60 px-3.5 py-2.5 text-[11.5px] text-foreground flex items-center gap-2.5"
                      >
                        <span className="p-skew px-1.5 py-0.5 bg-destructive text-destructive-foreground text-[9.5px] font-mono font-black uppercase shrink-0">
                          <span className="p-unskew block">Error</span>
                        </span>
                        <span className="leading-snug">{error}</span>
                      </motion.div>
                    )}

                    {isOnCooldown && !isStaff && (
                      <motion.div
                        key="cooldown"
                        role="alert"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="bg-background border border-warning/50 px-3.5 py-2.5 text-[11.5px] flex items-center justify-between gap-2.5"
                      >
                        <span className="flex items-center gap-2 text-foreground font-semibold">
                          <GiHourglass className="w-3.5 h-3.5 text-warning shrink-0" />
                          Posting cooldown active
                        </span>
                        <span className="p-skew px-2 py-0.5 bg-foreground text-background font-mono font-black text-[11px] tabular-nums">
                          <span className="p-unskew block">
                            {formattedCooldown}
                          </span>
                        </span>
                      </motion.div>
                    )}

                    {isAtMaxActiveAds && !isOnCooldown && !isStaff && (
                      <motion.div
                        key="limit"
                        role="alert"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="bg-background border border-destructive/60 px-3.5 py-2.5 text-[11.5px] flex items-center justify-between gap-2.5"
                      >
                        <span className="text-foreground">
                          Listing limit reached
                          {pendingQueueCount > 0
                            ? ` (${pendingQueueCount} queued offline)`
                            : ""}
                          . Delete an ad to post.
                        </span>
                        <span className="p-skew px-2 py-0.5 bg-destructive text-destructive-foreground font-mono font-black text-[11px] tabular-nums shrink-0">
                          <span className="p-unskew block">
                            {activeAdsCount}/{MAX_ACTIVE_ADS_REGULAR_DISPLAY}
                          </span>
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* 01 / Loadout Snapshot */}
                  <section className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground">
                          Units & Level Tags (P / M / R)
                        </span>
                        <span className="flex-1 h-px bg-border" />
                      </div>
                      {adType !== "inventory" && analyzerHasDifferentItems && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("light");
                            setDraftGive(giveItems.map((c) => ({ ...c })));
                            setDraftGet(getItems.map((c) => ({ ...c })));
                          }}
                          className="p-skew px-2 py-0.5 bg-card border border-border-strong hover:border-foreground text-[9.5px] font-mono font-bold uppercase tracking-wider text-foreground cursor-pointer shrink-0"
                        >
                          <span className="p-unskew inline-flex items-center gap-1">
                            <RefreshCw className="w-2.5 h-2.5" />
                            Pull Analyzer
                          </span>
                        </button>
                      )}
                    </div>

                    <div
                      className={`relative bg-background border bg-canvas-dots p-3.5 sm:p-4 overflow-visible transition-colors ${
                        itemsError ? "border-destructive" : "border-border-strong"
                      }`}
                    >
                      {/* Corner registration ticks */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-foreground/25"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-foreground/25"
                      />

                      <AnimatePresence mode="wait">
                        <motion.div
                          key={adType}
                          initial={
                            reducedMotion
                              ? { opacity: 1 }
                              : { opacity: 0, x: 14 }
                          }
                          animate={{ opacity: 1, x: 0 }}
                          exit={
                            reducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, x: -12 }
                          }
                          transition={{
                            duration: 0.16,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="flex flex-col gap-3"
                        >
                          {adType === "inventory" ? (
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex flex-col gap-1">
                                <span className="p-skew inline-flex w-fit px-2 py-0.5 bg-foreground text-background text-[9.5px] font-mono font-black uppercase tracking-wider">
                                  <span className="p-unskew">From Vault</span>
                                </span>
                                <span className="text-[12px] text-muted-foreground">
                                  {hasUnpinnedInventory
                                    ? `Showcasing top ${vaultReadyCount} unlocked units by value.`
                                    : "No unlocked units found in My Vault."}
                                </span>
                              </div>
                              <div className="flex flex-col items-end shrink-0">
                                <span className="font-mono font-black text-[28px] leading-none text-foreground tabular-nums">
                                  {String(vaultReadyCount).padStart(2, "0")}
                                </span>
                                <span className="text-[9.5px] font-mono uppercase tracking-wider text-muted-foreground">
                                  / 10 max
                                </span>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-col gap-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-2">
                                    <span className="p-skew inline-flex px-2 py-0.5 bg-foreground text-background text-[9.5px] font-mono font-black uppercase tracking-wider tabular-nums">
                                      <span className="p-unskew">
                                        Offering · {giveTotalQty}
                                      </span>
                                    </span>
                                    <span className="text-[9.5px] font-mono text-muted-foreground hidden sm:inline">
                                      Tag level: P = Pure, M = Max, R = Random
                                    </span>
                                  </div>
                                  {hasUnpinnedInventory && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        triggerHaptic("light");
                                        setShowVaultQuickAdd((v) => !v);
                                      }}
                                      className="p-skew px-2 py-0.5 bg-card border border-border-strong hover:border-foreground text-[9.5px] font-mono font-bold uppercase tracking-wider text-foreground cursor-pointer"
                                    >
                                      <span className="p-unskew block">
                                        {showVaultQuickAdd
                                          ? "Hide Vault"
                                          : "+ From Vault"}
                                      </span>
                                    </button>
                                  )}
                                </div>

                                {showVaultQuickAdd && hasUnpinnedInventory && (
                                  <div className="flex items-center gap-1.5 flex-wrap p-2 bg-card border border-border-strong rounded-[2px]">
                                    {unpinnedInventory.slice(0, 12).map((inv) => {
                                      const m = ALL_UNITS.find(
                                        (u) => u.id === inv.unit_id
                                      );
                                      if (!m) return null;
                                      return (
                                        <button
                                          key={inv.unit_id}
                                          type="button"
                                          onClick={() =>
                                            handleAddUnitToDraft("give", m)
                                          }
                                          className="px-2 py-0.5 bg-background hover:bg-foreground hover:text-background border border-border-strong text-[10px] font-bold uppercase tracking-tight rounded-[2px] transition-colors cursor-pointer"
                                        >
                                          + {m.name}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                                {renderEditableSide(
                                  "give",
                                  draftGive,
                                  giveSearch,
                                  setGiveSearch,
                                  giveMatches,
                                  "Search above to add units you are trading away."
                                )}
                              </div>

                              {adType === "standard" && (
                                <div className="flex flex-col gap-2 pt-3 border-t border-border/80">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="p-skew inline-flex px-2 py-0.5 border border-foreground/50 bg-card text-foreground text-[9.5px] font-mono font-black uppercase tracking-wider tabular-nums">
                                      <span className="p-unskew">
                                        Requesting · {getTotalQty}
                                      </span>
                                    </span>
                                    {draftGet.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic("light");
                                          setDraftGet([]);
                                        }}
                                        className="text-[9.5px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                  {renderEditableSide(
                                    "get",
                                    draftGet,
                                    getSearch,
                                    setGetSearch,
                                    getMatches,
                                    "Search above to add units you want in return."
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </motion.div>
                      </AnimatePresence>
                    </div>

                    {itemsError && (
                      <p
                        role="alert"
                        aria-live="polite"
                        className="text-[11.5px] font-semibold text-destructive leading-snug"
                      >
                        {itemsError}
                      </p>
                    )}
                  </section>

                  {/* 02 / Trade Note */}
                  <section className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="ad-composer-note"
                        className="text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground flex items-center gap-2"
                      >
                        <span>Trade Note</span>
                        <span className="text-muted-foreground/60 lowercase tracking-normal">
                          optional
                        </span>
                      </label>
                      <span
                        className={`text-[10.5px] font-mono font-bold tabular-nums ${
                          isNoteOverLimit
                            ? "text-destructive"
                            : "text-muted-foreground"
                        }`}
                      >
                        {note.length}/{MAX_NOTE_LENGTH}
                      </span>
                    </div>

                    {/* Razor-thin note length bar */}
                    <div
                      aria-hidden="true"
                      className="h-[2px] w-full bg-border overflow-hidden"
                    >
                      <div
                        className={`h-full transition-[width,background-color] duration-150 ${
                          isNoteOverLimit ? "bg-destructive" : "bg-foreground"
                        }`}
                        style={{ width: `${noteRatio}%` }}
                      />
                    </div>

                    {/* Tactile skewed preset stamp tags */}
                    <div className="flex flex-wrap gap-1.5 pt-0.5 px-1">
                      {PRESET_NOTES.map((preset) => {
                        const isActive = note === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => {
                              triggerHaptic("light");
                              setNote(isActive ? "" : preset);
                            }}
                            className={`p-skew p-hard-press game-sheen px-2.5 py-1 text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wide border cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground ${
                              isActive
                                ? "bg-foreground border-foreground text-background p-hard-shadow-sm"
                                : "border-border-strong bg-background text-muted-foreground hover:text-foreground hover:border-foreground"
                            }`}
                          >
                            <span className="p-unskew block whitespace-nowrap">{preset}</span>
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      ref={noteTextareaRef}
                      id="ad-composer-note"
                      name="ad_note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          void handlePublish();
                        }
                      }}
                      placeholder="Add specific conditions, trade notes, or preferred units..."
                      aria-invalid={Boolean(noteError || isNoteOverLimit)}
                      aria-describedby={
                        noteError ? "ad-composer-note-error" : undefined
                      }
                      rows={3}
                      className={`w-full min-h-[88px] max-h-[150px] resize-y rounded-[2px] border bg-input px-3.5 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/70 outline-none transition-[border-color,box-shadow] duration-150 ${
                        noteError || isNoteOverLimit
                          ? "border-destructive focus-visible:border-destructive"
                          : "border-border-strong focus-visible:border-foreground focus-visible:shadow-[3px_3px_0_color-mix(in_srgb,var(--foreground)_18%,transparent)]"
                      }`}
                    />

                    {noteError && (
                      <p
                        id="ad-composer-note-error"
                        role="alert"
                        aria-live="polite"
                        className="text-[11.5px] font-semibold text-destructive leading-snug"
                      >
                        {noteError}
                      </p>
                    )}
                  </section>

                  {/* 03 / Expiry Selector */}
                  <section className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground flex items-center gap-1.5 shrink-0">
                      <GiHourglass className="w-3.5 h-3.5" />
                      Expires In
                    </span>

                    <div
                      className="p-skew inline-grid grid-cols-4 border border-border-strong bg-background p-0.5 w-full sm:w-[236px]"
                      role="radiogroup"
                      aria-label="Listing expiration duration"
                    >
                      {TTL_OPTIONS.map((option) => {
                        const isSelected = ttl === option.hours;
                        return (
                          <button
                            key={option.hours}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => {
                              triggerHaptic("light");
                              setTtl(option.hours);
                            }}
                            className={`relative py-1.5 text-[11px] font-mono font-black uppercase tracking-wider cursor-pointer transition-colors tabular-nums focus-visible:outline-none ${
                              isSelected
                                ? "text-background"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="ad-composer-ttl-plate"
                                transition={
                                  reducedMotion
                                    ? { duration: 0 }
                                    : COMMAND_SPRING
                                }
                                aria-hidden="true"
                                className="absolute inset-0 bg-foreground"
                              />
                            )}
                            <span className="p-unskew relative z-10 block">
                              {option.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </div>
              </div>

              {/* Action Footer Bar */}
              <div className="relative z-10 px-6 sm:px-6 py-3.5 bg-background border-t border-border-strong flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rotate-45 shrink-0 ${statusMeta.dotClass}`}
                  />
                  <span>{statusMeta.label}</span>
                </div>

                <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto px-1 sm:px-0">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isPublishing}
                    className="flex-1 sm:flex-none p-skew p-hard-press px-4 h-10 text-[11.5px] font-black italic uppercase tracking-[0.08em] text-foreground bg-card hover:bg-muted border border-border-strong rounded-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground cursor-pointer disabled:opacity-50"
                  >
                    <span className="p-unskew block">Cancel</span>
                  </button>

                  <AsyncButton
                    type="button"
                    onClick={handlePublish}
                    isLoading={isPublishing}
                    loadingAnnouncement="Publishing..."
                    preserveTransform
                    disabled={
                      isPublishing ||
                      (!isStaff && (isOnCooldown || isAtMaxActiveAds))
                    }
                    className="flex-1 sm:flex-none p-skew p-hard-press p-hard-shadow-sm game-sheen px-6 h-10 bg-foreground hover:bg-foreground/95 text-background text-[12px] font-black italic uppercase tracking-[0.08em] rounded-[1px] border border-foreground flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <span className="p-unskew flex items-center justify-center gap-1.5">
                      <span>
                        {isOnCooldown && !isStaff
                          ? `Cooldown (${formattedCooldown})`
                          : isAtMaxActiveAds && !isStaff
                          ? `Limit (${activeAdsCount}/${MAX_ACTIVE_ADS_REGULAR_DISPLAY})`
                          : isOffline
                          ? "Queue Listing"
                          : "Publish Listing"}
                      </span>
                      {!isPublishing && (
                        <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.6]" />
                      )}
                    </span>
                  </AsyncButton>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
