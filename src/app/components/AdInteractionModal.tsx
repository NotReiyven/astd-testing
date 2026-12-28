import { useState, useEffect, useRef, memo, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  GiShieldEchoes,
  GiHourglass,
  GiPadlock,
  GiMegaphone,
  GiChatBubble,
  GiUpgrade,
  GiFallDown,
  GiPaperPlane,
  GiTrashCan,
  GiReturnArrow,
  GiAbacus,
  GiShare,
  GiCheckMark,
  GiTrade,
} from "react-icons/gi";
import {
  useAdInteractionStore,
  AdComment,
} from "../../store/useAdInteractionStore";
import {
  useTradingAdsStore,
  TradingAd,
} from "../../store/useTradingAdsStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradeStore } from "../../store/useTradeStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useHistoryModalStore } from "../../store/useHistoryModalStore";
import { useToastStore } from "../../store/useToastStore";
import { useUnits } from "../../context/UnitContext";
import { useShowDelay } from "../../hooks/useShowDelay";
import {
  getProxyImage,
  handleImageError,
  GRID_STATUS_CFG,
} from "../../data";
import { triggerHaptic, copyTextWithFallback, resolveSafeUsername } from "../../data/helpers";
import { getUnitConservativeValue } from "./InventoryChannel/inventoryUtils";
import {
  getAvatarStyle,
  getInitials,
  getTradeForecast,
  avgStat,
} from "./TradeAnalyzer/summaryUtils";
import { StatusIcon } from "./shared/Formatters";
import { TradeCard, MasterUnit } from "../../types";
import { safeOpenExternal } from "../../store/useExternalLinkStore";
import { AsyncButton } from "./ui/AsyncButton";
import { EmptyState } from "./ui/EmptyState";
import { UserAvatar } from "./shared/UserAvatar";

const MAX_COMMENT_LENGTH = 500;

function getTimeAgoShort(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const TOOLTIP_WIDTH = 232;

const ItemTile = memo(
  ({
    item,
    ALL_UNITS,
    onInspectUnit,
  }: {
    item: TradeCard;
    ALL_UNITS: MasterUnit[];
    onInspectUnit: (unitId: string) => void;
  }) => {
    const tileRef = useRef<HTMLButtonElement>(null);
    const [tipPos, setTipPos] = useState<{
      left: number;
      top: number;
      placeBelow: boolean;
      arrowLeft: number;
    } | null>(null);

    const master = ALL_UNITS.find((u) => u.id === item.id);
    const proxyUrl = master ? getProxyImage(master.id, master.imageUrl) : null;
    const singleVal = master ? getUnitConservativeValue(master) : item.value;
    const conservativeVal = singleVal * item.qty;
    const rarity = master?.rarity ?? "N/A";
    const liquidity = master?.liquidity || "Average";
    const liqLower = String(liquidity).toLowerCase();
    const liqColor = liqLower.includes("high")
      ? "#23a559"
      : liqLower.includes("low")
      ? "#ef4444"
      : "#FAA61A";
    const liqShort = liqLower.includes("high")
      ? "High"
      : liqLower.includes("low")
      ? "Low"
      : "Avg";

    const statusCfg = master?.status
      ? GRID_STATUS_CFG[master.status as keyof typeof GRID_STATUS_CFG]
      : null;

    const unitValDisplay =
      master?.value === "owner" || master?.valueDisplay === "O/C"
        ? "O/C"
        : singleVal > 0
        ? singleVal.toLocaleString()
        : master?.valueDisplay || "N/A";

    const updateTooltipPosition = () => {
      const rect = tileRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pad = 14;
      const centerX = rect.left + rect.width / 2;
      const idealLeft = centerX - TOOLTIP_WIDTH / 2;
      const clampedLeft = Math.max(
        pad,
        Math.min(window.innerWidth - TOOLTIP_WIDTH - pad, idealLeft)
      );
      const arrowLeft = Math.max(
        16,
        Math.min(TOOLTIP_WIDTH - 16, centerX - clampedLeft)
      );
      const placeBelow = rect.top < 185;
      const top = placeBelow ? rect.bottom + 8 : rect.top - 8;

      setTipPos({ left: clampedLeft, top, placeBelow, arrowLeft });
    };

    useEffect(() => {
      if (!tipPos) return;
      const handleScrollOrResize = () => setTipPos(null);
      window.addEventListener("scroll", handleScrollOrResize, true);
      window.addEventListener("resize", handleScrollOrResize);
      return () => {
        window.removeEventListener("scroll", handleScrollOrResize, true);
        window.removeEventListener("resize", handleScrollOrResize);
      };
    }, [tipPos]);

    return (
      <>
        <button
          ref={tileRef}
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setTipPos(null);
            onInspectUnit(item.id);
          }}
          onMouseEnter={updateTooltipPosition}
          onMouseLeave={() => setTipPos(null)}
          onFocus={updateTooltipPosition}
          onBlur={() => setTipPos(null)}
          className="flex flex-col items-center gap-1.5 group relative cursor-pointer w-full min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[6px]"
          aria-label={`Inspect ${item.name} history`}
        >
          <div className="relative w-full aspect-square rounded-[6px] bg-card border border-border group-hover:border-primary/80 flex items-center justify-center overflow-hidden shadow-sm transition-colors">
            <div
              className="absolute inset-0 flex items-center justify-center text-white font-black text-[12px] z-0"
              style={getAvatarStyle(item.name)}
            >
              {getInitials(item.name)}
            </div>
            {proxyUrl && (
              <img
                src={proxyUrl}
                alt={item.name}
                className="absolute inset-0 w-full h-full object-cover z-10 bg-muted transition-transform duration-200 group-hover:scale-105"
                style={{ objectPosition: "center 15%" }}
                onError={(e) => handleImageError(e, item.id)}
              />
            )}

            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 via-black/45 to-transparent z-20 pointer-events-none" />
            <div className="absolute inset-x-1 bottom-1 z-30 flex items-center justify-between pointer-events-none">
              <span className="text-[9.5px] font-black font-mono text-white/95 leading-none truncate drop-shadow tabular-nums">
                {unitValDisplay}
              </span>
            </div>

            {item.qty > 1 && (
              <div className="absolute top-1 right-1 bg-background/95 text-foreground text-[9.5px] font-black px-1.5 py-0.5 rounded-[4px] z-30 border border-border leading-none font-mono shadow-sm tabular-nums">
                ×{item.qty}
              </div>
            )}
          </div>
          <span className="text-[11px] font-bold text-muted-foreground group-hover:text-foreground truncate w-full text-center leading-tight transition-colors">
            {item.name}
          </span>
        </button>

        {tipPos &&
          master &&
          createPortal(
            <div
              className={`fixed z-[100050] pointer-events-none bg-popover border border-border text-foreground p-3 rounded-[8px] shadow-[0_14px_36px_rgba(0,0,0,0.75)] flex flex-col gap-2 animate-fade-in ${
                tipPos.placeBelow ? "" : "-translate-y-full"
              }`}
              style={{
                left: tipPos.left,
                top: tipPos.top,
                width: TOOLTIP_WIDTH,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <span className="text-[12.5px] font-extrabold text-foreground leading-tight truncate">
                    {master.name}
                  </span>
                  <span className="text-[9.5px] font-bold text-muted-foreground uppercase tracking-wider truncate mt-0.5">
                    {master.subtitle || "Official Unit"}
                  </span>
                </div>
                {statusCfg && (
                  <span
                    className="text-[9.5px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-[4px] border shrink-0 inline-flex items-center gap-1 leading-none shadow-xs select-none"
                    style={{
                      backgroundColor: statusCfg.bg,
                      color: statusCfg.color,
                      borderColor: statusCfg.border,
                    }}
                  >
                    <StatusIcon status={master.status} />
                    <span className="leading-none">
                      {statusCfg.label}
                    </span>
                  </span>
                )}
              </div>

              <div
                className="grid grid-cols-3 gap-1.5 bg-card/90 p-2 rounded-[6px] border border-border font-mono"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                <div className="flex flex-col min-w-0">
                  <span className="text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    Value
                  </span>
                  <span className="text-[11px] font-black text-foreground truncate mt-0.5">
                    {unitValDisplay}
                  </span>
                </div>
                <div className="flex flex-col min-w-0 border-l border-border/70 pl-1.5">
                  <span className="text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    Rarity
                  </span>
                  <span className="text-[11px] font-black text-[#4DB6AC] truncate mt-0.5">
                    {rarity}
                  </span>
                </div>
                <div className="flex flex-col min-w-0 border-l border-border/70 pl-1.5">
                  <span className="text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    Demand
                  </span>
                  <span
                    className="text-[11px] font-black truncate mt-0.5"
                    style={{ color: liqColor }}
                  >
                    {liqShort}
                  </span>
                </div>
              </div>

              {item.qty > 1 && (
                <div
                  className="flex items-center justify-between text-[10.5px] font-mono px-0.5"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  <span className="text-muted-foreground font-semibold">
                    Stack Total (×{item.qty})
                  </span>
                  <span className="font-black text-foreground">
                    {conservativeVal.toLocaleString()}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1.5 border-t border-border/60 text-[9.5px] font-bold text-primary">
                <span>Click to view price history</span>
                <span>→</span>
              </div>

              {/* Pointer Arrow */}
              <div
                className={`absolute w-2.5 h-2.5 bg-popover rotate-45 ${
                  tipPos.placeBelow
                    ? "-top-[6px] border-t border-l border-border"
                    : "-bottom-[6px] border-b border-r border-border"
                }`}
                style={{ left: tipPos.arrowLeft - 5 }}
              />
            </div>,
            document.body
          )}
      </>
    );
  }
);

function DiscussionThreadSkeleton() {
  return (
    <div
      className="flex flex-col gap-4 py-2"
      role="status"
      aria-label="Loading discussion comments"
    >
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="flex items-start gap-3 animate-pulse">
          <div className="w-8 h-8 rounded-full bg-muted border border-border shrink-0 mt-0.5" />
          <div className="flex-1 bg-muted p-3 rounded-[6px] border border-border flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 rounded bg-card" />
              <div className="h-3 w-12 rounded bg-card/70" />
            </div>
            <div className="h-3.5 w-4/5 rounded bg-card/80" />
            <div className="h-3.5 w-2/3 rounded bg-card/60" />
            <div className="flex items-center justify-between pt-2 border-t border-border mt-1">
              <div className="h-5 w-24 rounded bg-card" />
              <div className="h-4 w-12 rounded bg-card/60" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdInteractionModal() {
  const activeAdId = useAdInteractionStore((s) => s.activeAdId);
  const comments = useAdInteractionStore((s) => s.comments);
  const adVotes = useAdInteractionStore((s) => s.adVotes);
  const commentVotes = useAdInteractionStore((s) => s.commentVotes);
  const isLoading = useAdInteractionStore((s) => s.isLoading);
  const isActionPending = useAdInteractionStore((s) => s.isActionPending);
  const closeAdContext = useAdInteractionStore((s) => s.closeAdContext);
  const postComment = useAdInteractionStore((s) => s.postComment);
  const deleteComment = useAdInteractionStore((s) => s.deleteComment);
  const voteAd = useAdInteractionStore((s) => s.voteAd);
  const voteComment = useAdInteractionStore((s) => s.voteComment);

  const ads = useTradingAdsStore((s) => s.ads);
  const profile = useAuthStore((s) => s.profile);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const overwrite = useTradeStore((s) => s.overwrite);
  const addToast = useToastStore((s) => s.addToast);
  const { units: ALL_UNITS } = useUnits();
  const openPopout = useProfileStore((s) => s.openPopout);
  const openHistoryModal = useHistoryModalStore((s) => s.openModal);

  const userAdHistory = useTradingAdsStore((s) => s.userAdHistory);
  const fetchAdById = useTradingAdsStore((s) => s.fetchAdById);
  const [fetchedAd, setFetchedAd] = useState<TradingAd | null>(null);

  useEffect(() => {
    if (!activeAdId) {
      setFetchedAd(null);
      return;
    }
    const inMemory =
      ads.find((a) => a.id === activeAdId) ||
      userAdHistory.find((a) => a.id === activeAdId);
    if (!inMemory) {
      void fetchAdById(activeAdId).then((ad) => {
        if (ad) setFetchedAd(ad);
      });
    } else {
      setFetchedAd(null);
    }
  }, [activeAdId, ads, userAdHistory, fetchAdById]);

  const activeAd =
    ads.find((a) => a.id === activeAdId) ||
    userAdHistory.find((a) => a.id === activeAdId) ||
    fetchedAd;

  const isExpired = activeAd
    ? new Date(activeAd.expires_at).getTime() <= Date.now()
    : false;

  const showDiscussionSkeleton = useShowDelay(isLoading);

  const [newComment, setNewComment] = useState("");
  const [commentError, setCommentError] = useState("");
  const [repTo, setRepTo] = useState<{ id: string; username: string } | null>(
    null
  );
  const [collapsedThreads, setCollapsedThreads] = useState<
    Record<string, boolean>
  >({});
  const [mobileTab, setMobileTab] = useState<"listing" | "comments">("listing");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedDiscord, setCopiedDiscord] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments.length]);

  useEffect(() => {
    if (commentError && newComment.trim().length > 0 && newComment.length <= MAX_COMMENT_LENGTH) {
      setCommentError("");
    }
  }, [newComment, commentError]);

  useEffect(() => {
    if (!activeAdId) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 20);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (useHistoryModalStore.getState().isOpen) return;
        e.preventDefault();
        triggerHaptic("light");
        closeAdContext();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      if (
        previousFocusRef.current &&
        typeof previousFocusRef.current.focus === "function"
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [activeAdId, closeAdContext]);

  const forecast = useMemo(() => {
    if (!activeAd) return { calculable: false, st: 0, lt: 0 };
    return getTradeForecast(activeAd.give_items, activeAd.get_items, ALL_UNITS);
  }, [activeAd, ALL_UNITS]);

  const giveRarity = useMemo(() => {
    if (!activeAd) return "-";
    return avgStat(activeAd.give_items, "rarity", ALL_UNITS);
  }, [activeAd, ALL_UNITS]);

  const getRarity = useMemo(() => {
    if (!activeAd) return "-";
    return avgStat(activeAd.get_items, "rarity", ALL_UNITS);
  }, [activeAd, ALL_UNITS]);

  if (!activeAdId || !activeAd) return null;

  const submitCommentText = async (
    textToSubmit: string,
    parentIdToSubmit: string | null
  ) => {
    if (!profile) {
      addToast("Sign in with Discord to post a comment.", "warning", {
        action: {
          label: "Login",
          onClick: loginWithDiscord,
        },
      });
      return;
    }

    if (isExpired) {
      addToast(
        "This trade listing has expired and is archived in read-only mode.",
        "warning"
      );
      return;
    }

    const trimmed = textToSubmit.trim();
    if (!trimmed) {
      setCommentError("Enter a comment before posting.");
      textareaRef.current?.focus();
      return;
    }
    if (textToSubmit.length > MAX_COMMENT_LENGTH) {
      setCommentError(
        `Comment exceeds the ${MAX_COMMENT_LENGTH}-character limit by ${
          textToSubmit.length - MAX_COMMENT_LENGTH
        } characters.`
      );
      textareaRef.current?.focus();
      return;
    }

    setCommentError("");
    triggerHaptic("light");
    const success = await postComment(
      activeAdId,
      profile,
      trimmed,
      parentIdToSubmit,
      activeAd?.user_id
    );
    if (success) {
      setNewComment("");
      setRepTo(null);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    } else {
      addToast("Could not post comment—try again.", "error", {
        action: {
          label: "Retry",
          onClick: () => {
            void submitCommentText(textToSubmit, parentIdToSubmit);
          },
        },
      });
    }
  };

  const handlePost = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isActionPending) return;
    await submitCommentText(newComment, repTo?.id || null);
  };

  const handleKeyDownTextarea = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void handlePost();
    }
  };

  const handleLoadIntoCalculator = () => {
    triggerHaptic("medium");
    const storeBefore = useTradeStore.getState();
    const prevGiveMap = new Map(storeBefore.giveItems.map((c) => [c.id, c]));
    const prevGetMap = new Map(storeBefore.getItems.map((c) => [c.id, c]));

    const nextGiveMap = new Map(activeAd.get_items.map((c) => [c.id, c]));
    const nextGetMap = new Map(activeAd.give_items.map((c) => [c.id, c]));

    type CardDelta = {
      id: string;
      deltaQty: number;
      cardTemplate: TradeCard;
    };

    const giveDeltas: CardDelta[] = [];
    const allGiveIds = new Set([...prevGiveMap.keys(), ...nextGiveMap.keys()]);
    allGiveIds.forEach((id) => {
      const beforeCard = prevGiveMap.get(id);
      const afterCard = nextGiveMap.get(id);
      const beforeQty = beforeCard?.qty ?? 0;
      const afterQty = afterCard?.qty ?? 0;
      if (afterQty !== beforeQty) {
        giveDeltas.push({
          id,
          deltaQty: afterQty - beforeQty,
          cardTemplate: (beforeCard || afterCard)!,
        });
      }
    });

    const getDeltas: CardDelta[] = [];
    const allGetIds = new Set([...prevGetMap.keys(), ...nextGetMap.keys()]);
    allGetIds.forEach((id) => {
      const beforeCard = prevGetMap.get(id);
      const afterCard = nextGetMap.get(id);
      const beforeQty = beforeCard?.qty ?? 0;
      const afterQty = afterCard?.qty ?? 0;
      if (afterQty !== beforeQty) {
        getDeltas.push({
          id,
          deltaQty: afterQty - beforeQty,
          cardTemplate: (beforeCard || afterCard)!,
        });
      }
    });

    overwrite(activeAd.get_items, activeAd.give_items);
    window.dispatchEvent(new Event("open-analyzer"));
    closeAdContext();

    const giveSideCount = activeAd.get_items.length;
    const getSideCount = activeAd.give_items.length;

    addToast(
      `Loaded ${giveSideCount} ${
        giveSideCount === 1 ? "unit" : "units"
      } into You Give & ${getSideCount} ${
        getSideCount === 1 ? "unit" : "units"
      } into You Get.`,
      "success",
      {
        action: {
          label: "Undo",
          onClick: () => {
            const currentStore = useTradeStore.getState();

            const applyUndoSide = (
              side: "give" | "get",
              deltas: CardDelta[]
            ) => {
              const list =
                side === "give"
                  ? currentStore.giveItems
                  : currentStore.getItems;
              for (const d of deltas) {
                const existing = list.find((c) => c.id === d.id);
                if (d.deltaQty > 0) {
                  if (!existing) continue;
                  const targetQty = existing.qty - d.deltaQty;
                  if (targetQty <= 0) {
                    currentStore.removeCard(side, d.id);
                  } else {
                    currentStore.changeQty(side, d.id, targetQty);
                  }
                } else if (d.deltaQty < 0) {
                  const restoreQty = Math.abs(d.deltaQty);
                  if (existing) {
                    currentStore.changeQty(
                      side,
                      d.id,
                      existing.qty + restoreQty
                    );
                  } else {
                    currentStore.addCard(side, {
                      ...d.cardTemplate,
                      qty: restoreQty,
                    });
                  }
                }
              }
            };

            applyUndoSide("give", giveDeltas);
            applyUndoSide("get", getDeltas);
            addToast("Reverted loaded trade listing.", "info");
          },
        },
      }
    );
  };

  const handleShareLink = async () => {
    triggerHaptic("success");
    const ok = await copyTextWithFallback(window.location.href);
    if (ok) {
      setCopiedLink(true);
      addToast("Listing link copied to clipboard!", "success");
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      addToast(
        "Could not copy link automatically—copy the URL from your address bar.",
        "error"
      );
    }
  };

  const handleCopyDiscord = async () => {
    if (!activeAd.profiles?.discord_id) return;
    triggerHaptic("light");
    const ok = await copyTextWithFallback(activeAd.profiles.discord_id);
    if (ok) {
      setCopiedDiscord(true);
      addToast("Discord ID copied to clipboard!", "success");
      setTimeout(() => setCopiedDiscord(false), 2000);
    } else {
      addToast(
        `Could not copy automatically—Discord ID: ${activeAd.profiles.discord_id}`,
        "error"
      );
    }
  };

  const handleAdVoteClick = (val: number) => {
    if (!profile) {
      addToast("Sign in with Discord to vote on listings", "warning", {
        action: {
          label: "Login",
          onClick: loginWithDiscord,
        },
      });
      return;
    }
    triggerHaptic("light");
    void voteAd(activeAd.id, profile.id, val, activeAd.user_id);
  };

  const handleCommentVoteClick = (commentId: string, val: number) => {
    if (!profile) {
      addToast("Sign in with Discord to vote on comments", "warning", {
        action: {
          label: "Login",
          onClick: loginWithDiscord,
        },
      });
      return;
    }
    triggerHaptic("light");
    void voteComment(commentId, profile.id, val);
  };

  const canModerate = (commentUserId: string) => {
    if (!profile) return false;
    return (
      profile.id === commentUserId ||
      ["mod", "admin", "master"].includes(profile.role)
    );
  };

  const rootComments = comments.filter((c) => !c.parent_id);
  const getReplies = (parentId: string) =>
    comments.filter((c) => c.parent_id === parentId);

  const toggleCollapse = (id: string) => {
    triggerHaptic("light");
    setCollapsedThreads((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleContact = async () => {
    if (!activeAd.profiles?.discord_id) return;
    triggerHaptic("medium");

    const giveNames = activeAd.give_items
      .map((i) => `${i.qty > 1 ? `${i.qty}x ` : ""}${i.name}`)
      .join(", ");
    const getNames =
      activeAd.get_items.length > 0
        ? activeAd.get_items
            .map((i) => `${i.qty > 1 ? `${i.qty}x ` : ""}${i.name}`)
            .join(", ")
        : "Offers";

    const isShowcase = activeAd.ad_type === "inventory";
    const messageStr = isShowcase
      ? `Hey! Saw your inventory showcase on ASTD Value List:\n• Showcase: ${giveNames}\nI'm interested in discussing an offer. Are you open to trade?`
      : `Hey! Saw your listing on ASTD Value List:\n• Your Offer: ${giveNames}\n• You Want: ${getNames}\nI'm interested in this trade. Is it still available?`;

    const ok = await copyTextWithFallback(messageStr);
    const safeAuthor = resolveSafeUsername(activeAd.profiles?.username, {
      discordId: activeAd.profiles?.discord_id,
      userId: activeAd.user_id,
    });
    const recipientName = `@${safeAuthor}`;
    if (ok) {
      addToast(`Copied trade offer for ${recipientName} & opening Discord…`, "success");
      safeOpenExternal(
        `https://discord.com/users/${activeAd.profiles.discord_id}`
      );
    } else {
      addToast(
        `Opening Discord profile for ${recipientName} (ID: ${activeAd.profiles.discord_id})`,
        "info"
      );
      safeOpenExternal(
        `https://discord.com/users/${activeAd.profiles.discord_id}`
      );
    }
  };

  const CommentThread = ({
    comment,
    depth = 0,
  }: {
    comment: AdComment;
    depth?: number;
  }) => {
    const votes = commentVotes[comment.id] || {
      upvotes: 0,
      downvotes: 0,
      userVote: 0,
    };
    const score = votes.upvotes - votes.downvotes;
    const replies = getReplies(comment.id);
    const isCollapsed = collapsedThreads[comment.id];
    const isOp = comment.user_id === activeAd.user_id;
    const safeCommentAuthor = resolveSafeUsername(comment.profiles?.username, {
      discordId: comment.profiles?.discord_id,
      userId: comment.user_id,
    });

    return (
      <div
        className={`flex flex-col animate-fade-in ${
          depth > 0 ? "ml-4 sm:ml-6 mt-3 pl-3 border-l border-border" : "mt-4"
        }`}
      >
        <div className="flex items-start gap-3 group">
          <div
            className="shrink-0 cursor-pointer hover:opacity-80 transition-opacity mt-0.5"
            onClick={(e) => {
              triggerHaptic("light");
              const rect = e.currentTarget.getBoundingClientRect();
              openPopout(comment.user_id, rect.left, rect.bottom);
            }}
          >
            <UserAvatar
              avatarUrl={comment.profiles.avatar_url}
              username={safeCommentAuthor}
              discordId={comment.profiles.discord_id}
              className="w-8 h-8 rounded-full bg-muted border border-border"
            />
          </div>

          <div className="flex flex-col flex-1 min-w-0 bg-muted hover:bg-muted/80 p-3 rounded-[6px] border border-border transition-colors">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="text-[var(--ui-text-sm)] font-bold text-foreground truncate cursor-pointer hover:underline"
                  onClick={(e) => {
                    triggerHaptic("light");
                    const rect = e.currentTarget.getBoundingClientRect();
                    openPopout(comment.user_id, rect.left, rect.bottom);
                  }}
                >
                  {safeCommentAuthor}
                </span>

                {isOp && (
                  <span className="bg-primary text-primary-foreground border border-primary/40 text-[9px] font-black font-mono px-1.5 py-0.5 rounded-[3px] uppercase tracking-wider shadow-xs">
                    OP
                  </span>
                )}

                {["mod", "admin", "master"].includes(comment.profiles.role) && (
                  <span className="bg-[#5865F2] text-white border border-[#5865F2]/40 text-[9px] font-black font-mono px-1.5 py-0.5 rounded-[3px] uppercase tracking-wider flex items-center gap-1 shadow-xs">
                    <GiShieldEchoes className="w-2.5 h-2.5" /> Staff
                  </span>
                )}
              </div>

              <span className="text-[11px] font-mono font-medium text-muted-foreground shrink-0">
                {getTimeAgoShort(comment.created_at)}
              </span>
            </div>

            <p className="text-[var(--ui-text-sm)] text-foreground leading-relaxed break-all whitespace-pre-wrap font-medium">
              {comment.content}
            </p>

            <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-border">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 bg-card rounded-[4px] border border-border px-1.5 py-0.5">
                  <button
                    type="button"
                    aria-label="Upvote comment"
                    aria-pressed={votes.userVote === 1}
                    onClick={() => handleCommentVoteClick(comment.id, 1)}
                    className={`focus-visible:outline-none transition-colors hover:text-[#23a559] cursor-pointer ${
                      votes.userVote === 1
                        ? "text-[#23a559]"
                        : "text-muted-foreground"
                    }`}
                  >
                    <GiUpgrade
                      className="w-3.5 h-3.5"
                    />
                  </button>
                  <span
                    className={`text-[11px] font-bold font-mono tabular-nums ${
                      score > 0
                        ? "text-[#23a559]"
                        : score < 0
                        ? "text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    {score}
                  </span>
                  <button
                    type="button"
                    aria-label="Downvote comment"
                    aria-pressed={votes.userVote === -1}
                    onClick={() => handleCommentVoteClick(comment.id, -1)}
                    className={`focus-visible:outline-none transition-[transform,color] duration-150 active:scale-90 hover:text-destructive cursor-pointer ${
                      votes.userVote === -1
                        ? "text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    <GiFallDown
                      className="w-3.5 h-3.5"
                    />
                  </button>
                </div>

                {!isExpired && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setRepTo({
                        id: comment.id,
                        username: safeCommentAuthor,
                      });
                      textareaRef.current?.focus();
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-foreground transition-[transform,color] duration-150 active:scale-95 focus-visible:outline-none cursor-pointer"
                  >
                    <GiReturnArrow className="w-3 h-3 text-primary" /> Reply
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                {replies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleCollapse(comment.id)}
                    className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none cursor-pointer tabular-nums"
                  >
                    {isCollapsed ? (
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                    ) : (
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/></svg>
                    )}
                    {isCollapsed
                      ? `Show replies (${replies.length})`
                      : "Hide replies"}
                  </button>
                )}

                {canModerate(comment.user_id) && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("medium");
                      void deleteComment(comment.id);
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-destructive transition-colors focus-visible:outline-none cursor-pointer"
                  >
                    <GiTrashCan className="w-3 h-3" /> Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {!isCollapsed && replies.length > 0 && (
          <div className="flex flex-col">
            {replies.map((reply) => (
              <CommentThread key={reply.id} comment={reply} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    );
  };

  const adScore = adVotes.upvotes - adVotes.downvotes;
  const isTakingOffers =
    activeAd.ad_type === "lf_offers" ||
    (activeAd.ad_type === "standard" && activeAd.get_items.length === 0);
  const isInventory = activeAd.ad_type === "inventory";

  let statusLabel = "Specific Trade";
  let statusAccent = "var(--primary)";
  if (isInventory) {
    statusLabel = "Vault Showcase";
    statusAccent = "#23a559";
  } else if (isTakingOffers) {
    statusLabel = "Taking Offers";
    statusAccent = "#d97706";
  }

  const totalGiveVal = activeAd.give_items.reduce((acc, i) => {
    const m = ALL_UNITS.find((u) => u.id === i.id);
    const liveVal = m ? getUnitConservativeValue(m) : i.value;
    return acc + liveVal * i.qty;
  }, 0);

  const totalGetVal = activeAd.get_items.reduce((acc, i) => {
    const m = ALL_UNITS.find((u) => u.id === i.id);
    const liveVal = m ? getUnitConservativeValue(m) : i.value;
    return acc + liveVal * i.qty;
  }, 0);

  const valDiff = totalGiveVal - totalGetVal;
  const isCommentOverLimit = newComment.length > MAX_COMMENT_LENGTH;

  const safeAdAuthor = resolveSafeUsername(activeAd.profiles?.username, {
    discordId: activeAd.profiles?.discord_id,
    userId: activeAd.user_id,
  });

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[100000] flex items-center justify-center p-0 md:p-[var(--page-p)] bg-black/85 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Trade listing by ${safeAdAuthor}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          triggerHaptic("light");
          closeAdContext();
        }
      }}
    >
      {/* Content-fit Versus Trade Arena + Discussion container */}
      <div className="bg-card w-full h-[100dvh] md:h-auto md:max-h-[88vh] max-w-4xl md:rounded-[10px] shadow-[0_24px_80px_rgba(0,0,0,0.85)] border-0 md:border border-border flex flex-col overflow-hidden animate-modal-pop">
        {/* Top Hero Command Bar */}
        <div
          className="relative flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 shrink-0 z-20 overflow-hidden border-b border-border/60"
          style={{
            background: `linear-gradient(180deg, color-mix(in srgb, ${statusAccent} 22%, transparent) 0%, color-mix(in srgb, ${statusAccent} 6%, transparent) 70%, transparent 100%)`,
          }}
        >
          <div
            className="absolute inset-0 game-halftone pointer-events-none opacity-40"
            style={{
              maskImage:
                "linear-gradient(180deg, rgba(0,0,0,0.9) 0%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(180deg, rgba(0,0,0,0.9) 0%, transparent 100%)",
            }}
          />

          {/* Trader Identity + Status */}
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div
              className="shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
              onClick={(e) => {
                triggerHaptic("light");
                const rect = e.currentTarget.getBoundingClientRect();
                openPopout(activeAd.user_id, rect.left, rect.bottom);
              }}
            >
              <UserAvatar
                avatarUrl={activeAd.profiles?.avatar_url}
                username={safeAdAuthor}
                discordId={activeAd.profiles?.discord_id}
                className="w-11 h-11 rounded-full bg-muted border-2 shadow-sm"
                style={{ borderColor: statusAccent }}
              />
            </div>
            <div className="flex flex-col min-w-0 gap-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="text-[16px] sm:text-[18px] font-black italic uppercase tracking-tight text-foreground truncate cursor-pointer hover:underline leading-none"
                  onClick={(e) => {
                    triggerHaptic("light");
                    const rect = e.currentTarget.getBoundingClientRect();
                    openPopout(activeAd.user_id, rect.left, rect.bottom);
                  }}
                >
                  {safeAdAuthor}
                </span>
                <span
                  className="game-skew text-[9.5px] font-black italic uppercase tracking-wider px-2 py-0.5 rounded-[3px] border text-foreground shrink-0"
                  style={{
                    borderColor: statusAccent,
                    backgroundColor: `color-mix(in srgb, ${statusAccent} 18%, var(--card))`,
                  }}
                >
                  <span className="game-unskew block">{statusLabel}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
                <span className="flex items-center gap-1">
                  <GiHourglass className="w-3 h-3" />
                  {getTimeAgoShort(activeAd.created_at)}
                </span>
                {activeAd.profiles?.discord_id && (
                  <>
                    <span className="text-border">•</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyDiscord()}
                      className="hover:text-foreground transition-colors cursor-pointer font-bold underline-offset-2 hover:underline"
                    >
                      {copiedDiscord ? "Discord Copied!" : "Copy Discord ID"}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Command Actions */}
          <div className="relative z-10 flex items-center gap-2 shrink-0 ml-auto">
            <button
              type="button"
              onClick={handleLoadIntoCalculator}
              className="game-skew px-3.5 h-8 bg-primary hover:bg-primary/90 text-primary-foreground text-[11px] font-black italic uppercase tracking-wider rounded-[3px] transition-[transform,background-color] duration-150 active:scale-95 shadow-sm focus-visible:outline-none cursor-pointer flex items-center justify-center border border-primary"
              data-tooltip="Load trade into analyzer"
            >
              <span className="game-unskew flex items-center gap-1.5">
                <GiAbacus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Load in Calc</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleContact()}
              className="game-skew px-3.5 h-8 bg-[#5865F2] hover:bg-[#4752C4] text-white text-[11px] font-black italic uppercase tracking-wider rounded-[3px] transition-[transform,background-color] duration-150 active:scale-95 shadow-sm focus-visible:outline-none cursor-pointer flex items-center justify-center border border-[#5865F2]/50"
              data-tooltip="Copy trade text & open trader on Discord"
            >
              <span className="game-unskew flex items-center gap-1.5">
                <GiChatBubble className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Message</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareLink()}
              className="game-skew px-3 h-8 bg-card hover:bg-muted border border-border rounded-[3px] text-[11px] font-black italic uppercase tracking-wider text-foreground transition-[transform,background-color] duration-150 active:scale-95 focus-visible:outline-none cursor-pointer"
              aria-label="Share listing"
              data-tooltip="Share Listing Link"
              data-tooltip-side="bottom"
            >
              <span className="game-unskew flex items-center gap-1.5">
                {copiedLink ? (
                  <GiCheckMark className="w-3.5 h-3.5 text-[#23a559]" />
                ) : (
                  <GiShare className="w-3.5 h-3.5 text-muted-foreground" />
                )}
              </span>
            </button>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => {
                triggerHaptic("light");
                closeAdContext();
              }}
              className="inline-flex items-center justify-center w-8 h-8 rounded-[3px] bg-destructive text-destructive-foreground border-2 border-white/75 hover:brightness-110 active:scale-95 transition-[transform,filter] shrink-0 cursor-pointer ml-1 game-diamond shadow-sm focus-visible:outline-none"
              aria-label="Close listing discussion"
              data-tooltip="Close (Esc)"
              data-tooltip-side="bottom"
            >
              <svg className="w-4 h-4 game-undiamond" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>
        </div>

        {isExpired && (
          <div className="flex items-center justify-between px-4 sm:px-6 py-2 bg-[#1e1f22] border-b border-[#3f4147] text-[#cbd5e1] text-[12px] shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#f59e0b] shrink-0" />
              <span>
                <strong className="text-foreground">Archived Listing:</strong>{" "}
                This trade listing has expired. Discussion and comments are preserved in read-only mode.
              </span>
            </div>
            <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-black/40 border border-[#3f4147] text-[#fbbf24]">
              Archived
            </span>
          </div>
        )}

        {/* Mobile View Toggle */}
        <div className="flex md:hidden bg-input p-1 border-b border-border shrink-0 shadow-inner">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setMobileTab("listing");
            }}
            className={`flex-1 py-1.5 text-[12px] font-bold uppercase tracking-wider rounded-[3px] transition-[transform,background-color,color,box-shadow] duration-150 active:scale-95 ${
              mobileTab === "listing"
                ? "bg-foreground text-background shadow-sm font-bold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Trade Arena
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setMobileTab("comments");
            }}
            className={`flex-1 py-1.5 text-[12px] font-bold uppercase tracking-wider rounded-[3px] transition-[transform,background-color,color,box-shadow] duration-150 flex items-center justify-center gap-1.5 active:scale-95 ${
              mobileTab === "comments"
                ? "bg-foreground text-background shadow-sm font-bold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Discussion{" "}
            <span
              className={`px-1.5 rounded text-[10px] font-mono tabular-nums ${
                mobileTab === "comments"
                  ? "bg-background/20 text-background"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {comments.length}
            </span>
          </button>
        </div>

        {/* Main Scrollable Arena + Full-Width Discussion */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Top Versus Trade Arena */}
          <div
            className={`shrink-0 bg-popover/30 border-b border-border px-4 sm:px-6 py-4 flex flex-col gap-3.5 ${
              mobileTab === "comments" ? "hidden md:flex" : "flex"
            }`}
          >
            {activeAd.note && (
              <div className="border-l-2 border-primary pl-3 py-1 italic text-[13px] text-foreground/90 break-words">
                “{activeAd.note}”
              </div>
            )}

            {isInventory ? (
              <div className="flex flex-col gap-2.5">
                <div className="flex justify-between items-center text-[11px] font-black italic uppercase tracking-wider text-muted-foreground">
                  <span>Showcase Assets</span>
                  <span className="font-mono text-foreground tabular-nums">
                    Total {totalGiveVal.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5">
                  {activeAd.give_items.map((item, i) => (
                    <ItemTile
                      key={i}
                      item={item}
                      ALL_UNITS={ALL_UNITS}
                      onInspectUnit={(unitId) =>
                        openHistoryModal(unitId, "value")
                      }
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-start">
                {/* Offering Side */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex justify-between items-baseline border-b-2 border-[#FAA61A]/60 pb-1.5">
                    <span className="text-[12px] font-black italic uppercase tracking-wider text-[#FAA61A]">
                      Offering
                    </span>
                    <span className="text-[13px] font-black font-mono text-foreground tabular-nums">
                      {totalGiveVal.toLocaleString()}
                    </span>
                  </div>
                  <div
                    className={`grid gap-2.5 ${
                      activeAd.give_items.length === 1
                        ? "grid-cols-1 max-w-[132px]"
                        : activeAd.give_items.length === 2
                        ? "grid-cols-2 max-w-[260px]"
                        : activeAd.give_items.length === 3
                        ? "grid-cols-3"
                        : "grid-cols-4"
                    }`}
                  >
                    {activeAd.give_items.map((item, i) => (
                      <ItemTile
                        key={i}
                        item={item}
                        ALL_UNITS={ALL_UNITS}
                        onInspectUnit={(unitId) =>
                          openHistoryModal(unitId, "value")
                        }
                      />
                    ))}
                  </div>
                </div>

                {/* Center Versus Emblem */}
                <div className="flex md:flex-col items-center justify-center py-1 self-center">
                  <div className="game-skew w-10 h-10 rounded-[4px] bg-primary/15 border border-primary/50 flex items-center justify-center shadow-sm">
                    <span className="game-unskew text-[11px] font-black italic text-primary tracking-tighter">
                      VS
                    </span>
                  </div>
                </div>

                {/* Requesting Side */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex justify-between items-baseline border-b-2 border-primary/60 pb-1.5">
                    <span className="text-[12px] font-black italic uppercase tracking-wider text-primary">
                      Requesting
                    </span>
                    <span className="text-[13px] font-black font-mono text-foreground tabular-nums">
                      {isTakingOffers
                        ? "Offers"
                        : totalGetVal > 0
                        ? totalGetVal.toLocaleString()
                        : "Negotiable"}
                    </span>
                  </div>
                  {isTakingOffers ? (
                    <div className="bg-[#d97706]/12 border-l-2 border-[#d97706] px-4 py-5 flex items-center gap-2.5 text-[#fbbf24]">
                      <GiMegaphone className="w-5 h-5 shrink-0" />
                      <span className="text-[12px] font-black italic uppercase tracking-wider">
                        Open to Offers
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`grid gap-2.5 ${
                        activeAd.get_items.length === 1
                          ? "grid-cols-1 max-w-[132px]"
                          : activeAd.get_items.length === 2
                          ? "grid-cols-2 max-w-[260px]"
                          : activeAd.get_items.length === 3
                          ? "grid-cols-3"
                          : "grid-cols-4"
                      }`}
                    >
                      {activeAd.get_items.map((item, i) => (
                        <ItemTile
                          key={i}
                          item={item}
                          ALL_UNITS={ALL_UNITS}
                          onInspectUnit={(unitId) =>
                            openHistoryModal(unitId, "value")
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Compact Arena Telemetry Line */}
            {!isTakingOffers && !isInventory && totalGetVal > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-border/60 text-[11px] font-mono tabular-nums">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground font-bold uppercase">
                    Balance
                  </span>
                  <span
                    className={`font-black ${
                      valDiff > 0
                        ? "text-[#23a559]"
                        : valDiff < 0
                        ? "text-rose-400"
                        : "text-foreground"
                    }`}
                  >
                    {valDiff > 0
                      ? `+${valDiff.toLocaleString()} (Advantage)`
                      : valDiff < 0
                      ? `${valDiff.toLocaleString()} (Deficit)`
                      : "Even Trade"}
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="text-muted-foreground font-bold uppercase">
                      Forecast
                    </span>
                    <span
                      className={
                        forecast.st > 0
                          ? "text-[#23a559] font-black"
                          : forecast.st < 0
                          ? "text-rose-400 font-black"
                          : "text-foreground font-black"
                      }
                    >
                      {forecast.calculable
                        ? `ST ${forecast.st > 0 ? "+" : ""}${forecast.st.toFixed(1)} | LT ${forecast.lt > 0 ? "+" : ""}${forecast.lt.toFixed(1)}`
                        : "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-muted-foreground font-bold uppercase">
                      Rarity
                    </span>
                    <span className="text-foreground font-black">
                      {giveRarity} → {getRarity}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Full-Width Discussion Feed */}
          <div
            className={`flex-1 flex flex-col min-w-0 bg-transparent min-h-0 ${
              mobileTab === "listing" ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="hidden md:flex items-center justify-between px-6 py-2.5 bg-popover/50 border-b border-border shrink-0">
              <h2 className="text-[13px] font-black italic text-foreground tracking-wider uppercase flex items-center gap-2">
                <GiChatBubble className="w-4 h-4 text-primary" /> Discussion{" "}
                <span className="game-skew bg-muted text-foreground text-[11px] px-2.5 py-0.5 rounded-[3px] font-mono border border-border tabular-nums">
                  <span className="game-unskew block">{comments.length}</span>
                </span>
              </h2>

              <div className="flex items-center gap-1.5 bg-card rounded-[4px] border border-border px-2.5 py-1">
                <button
                  type="button"
                  onClick={() => handleAdVoteClick(1)}
                  className={`focus-visible:outline-none transition-[transform,color] duration-150 active:scale-90 hover:text-[#23a559] cursor-pointer ${
                    adVotes.userVote === 1
                      ? "text-[#23a559]"
                      : "text-muted-foreground"
                  }`}
                  aria-label="Upvote listing"
                  aria-pressed={adVotes.userVote === 1}
                  data-tooltip="Upvote listing"
                >
                  <GiUpgrade className="w-4 h-4" />
                </button>
                <span
                  className={`text-[12px] font-bold font-mono min-w-[20px] text-center tabular-nums ${
                    adScore > 0
                      ? "text-[#23a559]"
                      : adScore < 0
                      ? "text-rose-400"
                      : "text-foreground"
                  }`}
                >
                  {adScore}
                </span>
                <button
                  type="button"
                  onClick={() => handleAdVoteClick(-1)}
                  className={`focus-visible:outline-none transition-[transform,color] duration-150 active:scale-90 hover:text-rose-400 cursor-pointer ${
                    adVotes.userVote === -1
                      ? "text-rose-400"
                      : "text-muted-foreground"
                  }`}
                  aria-label="Downvote listing"
                  aria-pressed={adVotes.userVote === -1}
                  data-tooltip="Downvote listing"
                >
                  <GiFallDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-6 py-4 flex flex-col pb-6">
              {isLoading ? (
                showDiscussionSkeleton ? (
                  <DiscussionThreadSkeleton />
                ) : null
              ) : rootComments.length === 0 ? (
                <div className="py-6 flex items-center justify-between gap-4 text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-[4px] bg-muted border border-border flex items-center justify-center shrink-0">
                      <GiChatBubble className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-black italic uppercase tracking-wide text-foreground">
                        No comments yet
                      </span>
                      <span className="text-[12px] text-muted-foreground">
                        Start the negotiation or drop an offer below.
                      </span>
                    </div>
                  </div>
                  {!profile && (
                    <button
                      type="button"
                      onClick={loginWithDiscord}
                      className="game-skew px-4 py-1.5 bg-primary text-primary-foreground text-[11px] font-black italic uppercase tracking-wider rounded-[3px] shrink-0 cursor-pointer"
                    >
                      <span className="game-unskew block">Sign In</span>
                    </button>
                  )}
                </div>
              ) : (
                rootComments.map((comment) => (
                  <CommentThread key={comment.id} comment={comment} />
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 bg-popover border-t border-border shrink-0 flex flex-col gap-2">
              {repTo && (
                <div className="flex items-center justify-between bg-card px-3 py-1.5 rounded-[4px] border border-primary/40 animate-fade-in">
                  <span className="text-[12px] font-bold text-foreground flex items-center gap-1.5">
                    <GiReturnArrow className="w-3.5 h-3.5 text-primary" /> Replying to @
                    {repTo.username}
                  </span>
                  <button
                    type="button"
                    aria-label="Cancel reply"
                    onClick={() => {
                      triggerHaptic("light");
                      setRepTo(null);
                    }}
                    className="text-muted-foreground hover:text-destructive focus-visible:outline-none cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                  </button>
                </div>
              )}

              {isExpired ? (
                <div className="w-full bg-card/60 text-muted-foreground text-[12.5px] font-medium py-3 px-4 rounded-[6px] border border-border flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <GiPadlock className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
                    <span>
                      This trade listing has expired. Discussion is archived in read-only mode.
                    </span>
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground uppercase px-2 py-0.5 rounded bg-black/40 border border-border">
                    Read-Only
                  </span>
                </div>
              ) : profile ? (
                <form
                  onSubmit={(e) => void handlePost(e)}
                  className="flex flex-col gap-1.5"
                >
                  <div className="flex items-end gap-2.5">
                    <div className="mb-1 shrink-0">
                      <UserAvatar
                        avatarUrl={profile.avatar_url}
                        username={profile.username}
                        discordId={profile.discord_id}
                        className="w-8 h-8 rounded-full bg-card border border-border"
                      />
                    </div>

                    <div className="relative flex-1 bg-input rounded-[6px] border border-border focus-within:border-primary transition-colors shadow-inner overflow-hidden">
                      <textarea
                        ref={textareaRef}
                        id="ad-comment-input"
                        name="ad_comment"
                        value={newComment}
                        onChange={(e) => {
                          setNewComment(e.target.value);
                          e.target.style.height = "auto";
                          e.target.style.height =
                            Math.min(e.target.scrollHeight, 120) + "px";
                        }}
                        onKeyDown={handleKeyDownTextarea}
                        placeholder={
                          repTo
                            ? `Write a reply to @${repTo.username}…`
                            : `Write a comment or offer…`
                        }
                        aria-label={repTo ? `Reply to ${repTo.username}` : "Comment on listing"}
                        aria-invalid={Boolean(commentError || isCommentOverLimit)}
                        aria-describedby={commentError ? "ad-comment-error" : undefined}
                        rows={1}
                        disabled={isActionPending}
                        className="w-full bg-transparent text-foreground text-sm pl-3.5 pr-16 py-2.5 outline-none font-medium placeholder:text-muted-foreground resize-none max-h-[120px] custom-scrollbar"
                      />
                      <span
                        className={`absolute right-3 bottom-2.5 text-[10px] font-mono pointer-events-none tabular-nums ${
                          isCommentOverLimit
                            ? "text-destructive font-bold"
                            : "text-muted-foreground"
                        }`}
                      >
                        {newComment.length}/{MAX_COMMENT_LENGTH}
                      </span>
                    </div>

                    <AsyncButton
                      type="submit"
                      isLoading={isActionPending}
                      loadingAnnouncement="Posting…"
                      disabled={isActionPending}
                      className="game-skew h-11 px-4 flex items-center justify-center rounded-[3px] bg-primary hover:bg-primary/90 text-primary-foreground transition-[transform,background-color] duration-150 active:scale-95 focus-visible:outline-none cursor-pointer shrink-0 border border-primary"
                      aria-label="Post comment"
                      data-tooltip="Post Comment"
                    >
                      <span className="game-unskew flex items-center justify-center">
                        <GiPaperPlane className="w-4 h-4" />
                      </span>
                    </AsyncButton>
                  </div>

                  {commentError && (
                    <p
                      id="ad-comment-error"
                      role="alert"
                      aria-live="polite"
                      className="text-[11.5px] font-semibold text-destructive pl-10"
                    >
                      {commentError}
                    </p>
                  )}
                </form>
              ) : (
                <div className="w-full bg-card text-muted-foreground text-[13px] font-bold py-2.5 px-4 rounded-[4px] border border-border flex items-center justify-between gap-3">
                  <span>Sign in with Discord to join the discussion.</span>
                  <button
                    type="button"
                    onClick={loginWithDiscord}
                    className="px-3 py-1.5 rounded-[4px] bg-primary text-primary-foreground text-[12px] font-bold hover:bg-primary/90 transition-colors cursor-pointer shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
