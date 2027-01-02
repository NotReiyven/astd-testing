import { useState, useEffect, useRef, memo, useMemo, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
import { useTradeFinderStore } from "../../store/useTradeFinderStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useHistoryModalStore } from "../../store/useHistoryModalStore";
import { useToastStore } from "../../store/useToastStore";
import { useUnits } from "../../context/UnitContext";
import { useShowDelay } from "../../hooks/useShowDelay";
import {
  getProxyImage,
  handleImageError,
  GRID_STATUS_CFG,
  LEVEL_TAG_META,
} from "../../data";
import {
  triggerHaptic,
  copyTextWithFallback,
  resolveSafeUsername,
} from "../../data/helpers";
import { getUnitConservativeValue } from "./InventoryChannel/inventoryUtils";
import {
  getAvatarStyle,
  getInitials,
  getTradeForecast,
  avgStat,
} from "./TradeAnalyzer/summaryUtils";
import { TradeCard, MasterUnit } from "../../types";
import { safeOpenExternal } from "../../store/useExternalLinkStore";
import { AsyncButton } from "./ui/AsyncButton";
import { UserAvatar } from "./shared/UserAvatar";
import { BrandLogo } from "./shared/BrandLogo";
import {
  usePrefersReducedMotion,
  MOTION_EASING_ARRAY,
  MOTION_SPRING,
} from "../../lib/motionTokens";

const MAX_COMMENT_LENGTH = 500;

const UNIT_ROW_CHAOS = [
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.4deg]",
  "md:-rotate-[0.25deg]",
  "md:rotate-[0.35deg]",
  "md:-rotate-[0.35deg]",
  "md:rotate-[0.25deg]",
];

const COMMENT_CHAOS = [
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.35deg]",
  "md:-rotate-[0.25deg]",
  "md:rotate-[0.45deg]",
];

function getTimeAgoShort(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatExpiryShort(expiresAt: string) {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return "Expired";
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days}d ${remHours}h left`;
  }
  if (hours > 0) return `${hours}h ${remMins}m left`;
  return `${Math.max(1, remMins)}m left`;
}

function getSideLiquidity(items: TradeCard[], units: MasterUnit[]) {
  if (items.length === 0) return { label: "-", score: null as number | null };
  let weighted = 0;
  let totalWeight = 0;
  for (const item of items) {
    const master = units.find((u) => u.id === item.id);
    if (!master) continue;
    const liq = String(master.liquidity || "Average").toLowerCase();
    const score = liq.includes("high") ? 3 : liq.includes("low") ? 1 : 2;
    const val = Math.max(1, getUnitConservativeValue(master)) * item.qty;
    weighted += score * val;
    totalWeight += val;
  }
  if (totalWeight <= 0) return { label: "-", score: null as number | null };
  const avg = weighted / totalWeight;
  if (avg >= 2.4) return { label: "High", score: avg };
  if (avg <= 1.6) return { label: "Low", score: avg };
  return { label: "Avg", score: avg };
}

function isOwnerChoiceUnit(master?: MasterUnit) {
  return (
    master?.value === "owner" ||
    master?.valueDisplay === "Owner's Choice" ||
    master?.valueDisplay === "O/C"
  );
}

const TradeUnitRow = memo(
  ({
    item,
    index,
    ALL_UNITS,
    onInspectUnit,
  }: {
    item: TradeCard;
    index: number;
    ALL_UNITS: MasterUnit[];
    onInspectUnit: (unitId: string) => void;
  }) => {
    const master = ALL_UNITS.find((u) => u.id === item.id);
    const proxyUrl = master ? getProxyImage(master.id, master.imageUrl) : null;
    const isOC = isOwnerChoiceUnit(master);
    const singleVal = master ? getUnitConservativeValue(master) : item.value;
    const subtotal = singleVal * item.qty;

    const rarity = master?.rarity ?? null;
    const liqRaw = String(master?.liquidity || "Average").toLowerCase();
    const liqLabel = liqRaw.includes("high")
      ? "High"
      : liqRaw.includes("low")
      ? "Low"
      : "Avg";

    const statusCfg = master?.status
      ? GRID_STATUS_CFG[master.status as keyof typeof GRID_STATUS_CFG]
      : null;

    const tiltClass = UNIT_ROW_CHAOS[index % UNIT_ROW_CHAOS.length];

    return (
      <button
        type="button"
        onClick={() => {
          triggerHaptic("light");
          onInspectUnit(item.id);
        }}
        className={`relative w-full text-left flex items-center gap-2.5 p-2 rounded-[2px] bg-card border border-border-strong p-zine-hover cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground min-w-0 ${tiltClass}`}
        aria-label={`Inspect ${item.name} price history`}
      >
        <div className="relative w-11 h-11 rounded-[2px] bg-muted border border-border-strong overflow-hidden shrink-0">
          <div
            className="absolute inset-0 flex items-center justify-center text-white font-bold text-[10px] z-0"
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
          {item.qty > 1 && (
            <span className="p-skew absolute bottom-0.5 right-0.5 z-20 px-1 py-[1px] bg-foreground text-background text-[8.5px] font-mono font-black leading-none tabular-nums border border-background/40">
              <span className="p-unskew block">×{item.qty}</span>
            </span>
          )}
        </div>

        <div className="flex flex-col flex-1 min-w-0 gap-1">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              {item.levelTag && LEVEL_TAG_META[item.levelTag] && (
                <span
                  data-tooltip={LEVEL_TAG_META[item.levelTag].label}
                  data-tooltip-sub={LEVEL_TAG_META[item.levelTag].tip}
                  data-tooltip-side="top"
                  style={{
                    backgroundColor: LEVEL_TAG_META[item.levelTag].bg,
                    color: LEVEL_TAG_META[item.levelTag].text,
                    borderColor: LEVEL_TAG_META[item.levelTag].border,
                  }}
                  className="p-skew px-1.5 py-[1px] border font-mono text-[9px] font-black leading-none shrink-0"
                >
                  <span className="p-unskew block">
                    {LEVEL_TAG_META[item.levelTag].short}
                  </span>
                </span>
              )}
              <span className="text-[12px] font-black italic uppercase tracking-tight text-foreground leading-tight group-hover:underline truncate">
                {item.name}
              </span>
            </div>
            <div className="flex flex-col items-end shrink-0">
              <span
                className={`text-[12px] font-mono font-black leading-tight tabular-nums ${
                  isOC
                    ? "bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent italic"
                    : "text-foreground"
                }`}
              >
                {isOC
                  ? "O/C"
                  : subtotal > 0
                  ? subtotal.toLocaleString()
                  : master?.valueDisplay || "N/A"}
              </span>
              {!isOC && item.qty > 1 && singleVal > 0 && (
                <span className="text-[9.5px] font-mono text-muted-foreground leading-tight tabular-nums">
                  {singleVal.toLocaleString()} ea
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            {statusCfg && (
              <span
                className="game-skew game-sheen inline-flex items-center px-1.5 py-[1px] rounded-[2px] font-mono font-bold tracking-wider uppercase text-[8.5px] select-none shrink-0"
                style={{
                  background: statusCfg.bg,
                  border: `1px solid ${statusCfg.border}`,
                  color: "#ffffff",
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 6px color-mix(in srgb, ${statusCfg.bg} 32%, transparent)`,
                }}
              >
                <span className="game-unskew leading-none game-text-outline">
                  {statusCfg.label}
                </span>
              </span>
            )}
            <span className="text-[10px] font-mono text-muted-foreground tabular-nums truncate">
              {rarity !== null ? `R${rarity}` : "R-"} · {liqLabel}
            </span>
          </div>
        </div>
      </button>
    );
  }
);

function DiscussionThreadSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 py-2"
      role="status"
      aria-label="Loading discussion comments"
    >
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className={`flex items-start gap-2.5 ${
            COMMENT_CHAOS[idx % COMMENT_CHAOS.length]
          }`}
        >
          <div className="w-8 h-8 rounded-[2px] bg-muted p-halftone border border-border-strong shrink-0 mt-0.5" />
          <div className="flex-1 bg-card p-3 rounded-[2px] border border-border-strong flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-muted p-halftone" />
              <div className="h-2.5 w-10 bg-muted/70" />
            </div>
            <div className="h-3 w-4/5 bg-muted/80" />
            <div className="h-3 w-3/5 bg-muted/60" />
            <div className="flex items-center justify-between pt-2 border-t border-border mt-0.5">
              <div className="h-4 w-20 bg-muted" />
              <div className="h-3.5 w-10 bg-muted/60" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

interface CommentThreadProps {
  comment: AdComment;
  depth?: number;
  index?: number;
  activeAdUserId: string;
  commentVotes: Record<
    string,
    { upvotes: number; downvotes: number; userVote: number }
  >;
  collapsedThreads: Record<string, boolean>;
  isExpired: boolean;
  canModerate: (commentUserId: string) => boolean;
  getReplies: (parentId: string) => AdComment[];
  onVote: (commentId: string, val: number) => void;
  onReply: (target: { id: string; username: string }) => void;
  onToggleCollapse: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenPopout: (userId: string, left: number, bottom: number) => void;
}

const CommentThread = memo(function CommentThread({
  comment,
  depth = 0,
  index = 0,
  activeAdUserId,
  commentVotes,
  collapsedThreads,
  isExpired,
  canModerate,
  getReplies,
  onVote,
  onReply,
  onToggleCollapse,
  onDelete,
  onOpenPopout,
}: CommentThreadProps) {
  const votes = commentVotes[comment.id] || {
    upvotes: 0,
    downvotes: 0,
    userVote: 0,
  };
  const score = votes.upvotes - votes.downvotes;
  const replies = getReplies(comment.id);
  const isCollapsed = collapsedThreads[comment.id];
  const isOp = comment.user_id === activeAdUserId;
  const safeCommentAuthor = resolveSafeUsername(comment.profiles?.username, {
    discordId: comment.profiles?.discord_id,
    userId: comment.user_id,
  });
  const tiltClass =
    depth === 0 ? COMMENT_CHAOS[index % COMMENT_CHAOS.length] : "";

  return (
    <div
      className={`flex flex-col ${
        depth > 0
          ? "ml-4 sm:ml-5 mt-2.5 pl-3 border-l border-dashed border-border-strong/75"
          : "mt-3 first:mt-0"
      }`}
    >
      <div className="flex items-start gap-2.5 group">
        <div
          className="relative shrink-0 cursor-pointer hover:opacity-90 transition-opacity mt-0.5 md:-rotate-[2deg]"
          onClick={(e) => {
            triggerHaptic("light");
            const rect = e.currentTarget.getBoundingClientRect();
            onOpenPopout(comment.user_id, rect.left, rect.bottom);
          }}
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/15 border border-foreground/25 rounded-[2px] pointer-events-none"
          />
          <UserAvatar
            avatarUrl={comment.profiles.avatar_url}
            username={safeCommentAuthor}
            discordId={comment.profiles.discord_id}
            className="relative z-10 w-8 h-8 rounded-[2px] bg-muted border border-border-strong"
          />
        </div>

        <div
          className={`flex flex-col flex-1 min-w-0 bg-card p-3 rounded-[2px] border border-border-strong p-zine-hover ${tiltClass}`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <span
                className="text-[12.5px] font-black italic uppercase tracking-tight text-foreground truncate cursor-pointer hover:underline"
                onClick={(e) => {
                  triggerHaptic("light");
                  const rect = e.currentTarget.getBoundingClientRect();
                  onOpenPopout(comment.user_id, rect.left, rect.bottom);
                }}
              >
                {safeCommentAuthor}
              </span>

              {isOp && (
                <span className="p-skew bg-foreground text-background text-[8.5px] font-black font-mono px-1.5 py-[1px] uppercase tracking-wider shrink-0">
                  <span className="p-unskew block">OP</span>
                </span>
              )}

              {["mod", "admin", "master"].includes(comment.profiles.role) && (
                <span className="p-skew bg-background text-foreground border border-border-strong text-[8.5px] font-black font-mono px-1.5 py-[1px] uppercase tracking-wider flex items-center gap-1 shrink-0">
                  <span className="p-unskew flex items-center gap-1">
                    <GiShieldEchoes className="w-2.5 h-2.5" /> Staff
                  </span>
                </span>
              )}
            </div>

            <span className="text-[10.5px] font-mono font-medium text-muted-foreground shrink-0 tabular-nums">
              {getTimeAgoShort(comment.created_at)}
            </span>
          </div>

          <p className="text-[13px] text-foreground leading-relaxed break-words whitespace-pre-wrap font-medium">
            {comment.content}
          </p>

          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-border gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1 bg-background rounded-[2px] border border-border-strong px-1.5 py-0.5">
                <button
                  type="button"
                  aria-label="Upvote comment"
                  aria-pressed={votes.userVote === 1}
                  onClick={() => onVote(comment.id, 1)}
                  className={`focus-visible:outline-none transition-colors hover:text-success cursor-pointer ${
                    votes.userVote === 1
                      ? "text-success"
                      : "text-muted-foreground"
                  }`}
                >
                  <GiUpgrade className="w-3.5 h-3.5" />
                </button>
                <span
                  className={`text-[11px] font-bold font-mono tabular-nums min-w-[14px] text-center ${
                    score > 0
                      ? "text-success"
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
                  onClick={() => onVote(comment.id, -1)}
                  className={`focus-visible:outline-none transition-[transform,color] duration-150 active:scale-90 hover:text-destructive cursor-pointer ${
                    votes.userVote === -1
                      ? "text-destructive"
                      : "text-muted-foreground"
                  }`}
                >
                  <GiFallDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {!isExpired && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    onReply({
                      id: comment.id,
                      username: safeCommentAuthor,
                    });
                  }}
                  className="flex items-center gap-1 text-[10.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors active:scale-95 focus-visible:outline-none cursor-pointer"
                >
                  <GiReturnArrow className="w-3 h-3" /> Reply
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {replies.length > 0 && (
                <button
                  type="button"
                  onClick={() => onToggleCollapse(comment.id)}
                  className="flex items-center gap-1 text-[10.5px] font-mono font-bold text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none cursor-pointer tabular-nums"
                >
                  {isCollapsed ? (
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  ) : (
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m18 15-6-6-6 6" />
                    </svg>
                  )}
                  {isCollapsed
                    ? `Show (${replies.length})`
                    : "Hide"}
                </button>
              )}

              {canModerate(comment.user_id) && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("medium");
                    onDelete(comment.id);
                  }}
                  className="flex items-center gap-1 text-[10.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground hover:text-destructive transition-colors focus-visible:outline-none cursor-pointer"
                >
                  <GiTrashCan className="w-3 h-3" /> Del
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {!isCollapsed && replies.length > 0 && (
        <div className="flex flex-col">
          {replies.map((reply, rIdx) => (
            <CommentThread
              key={reply.id}
              comment={reply}
              depth={depth + 1}
              index={rIdx}
              activeAdUserId={activeAdUserId}
              commentVotes={commentVotes}
              collapsedThreads={collapsedThreads}
              isExpired={isExpired}
              canModerate={canModerate}
              getReplies={getReplies}
              onVote={onVote}
              onReply={onReply}
              onToggleCollapse={onToggleCollapse}
              onDelete={onDelete}
              onOpenPopout={onOpenPopout}
            />
          ))}
        </div>
      )}
    </div>
  );
});

interface AdCommentComposerProps {
  profile: {
    id: string;
    username: string;
    avatar_url?: string | null;
    discord_id?: string | null;
  } | null;
  isExpired: boolean;
  isActionPending: boolean;
  repTo: { id: string; username: string } | null;
  focusTrigger: number;
  resetTrigger: string | null;
  onCancelReply: () => void;
  onSubmitComment: (
    text: string,
    parentId: string | null
  ) => Promise<boolean>;
  onLogin: () => void;
}

const AdCommentComposer = memo(function AdCommentComposer({
  profile,
  isExpired,
  isActionPending,
  repTo,
  focusTrigger,
  resetTrigger,
  onCancelReply,
  onSubmitComment,
  onLogin,
}: AdCommentComposerProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setText("");
    setError("");
  }, [resetTrigger]);

  useEffect(() => {
    if (focusTrigger > 0) {
      textareaRef.current?.focus();
    }
  }, [focusTrigger]);

  const isOverLimit = text.length > MAX_COMMENT_LENGTH;
  const rows = Math.min(
    4,
    Math.max(1, text.split("\n").length, Math.ceil(text.length / 46))
  );

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isActionPending) return;

    const trimmed = text.trim();
    if (!trimmed) {
      setError("Enter a comment before posting.");
      textareaRef.current?.focus();
      return;
    }
    if (text.length > MAX_COMMENT_LENGTH) {
      setError(
        `Comment exceeds the ${MAX_COMMENT_LENGTH}-character limit by ${
          text.length - MAX_COMMENT_LENGTH
        } characters.`
      );
      textareaRef.current?.focus();
      return;
    }

    setError("");
    const ok = await onSubmitComment(trimmed, repTo?.id || null);
    if (ok) {
      setText("");
    }
  };

  return (
    <div className="relative z-10 p-3.5 bg-background p-halftone border-t border-border-strong shrink-0 flex flex-col gap-2">
      {repTo && (
        <div className="flex items-center justify-between bg-card px-3 py-1.5 rounded-[2px] border border-foreground/45">
          <span className="text-[11px] font-mono font-bold text-foreground flex items-center gap-1.5">
            <GiReturnArrow className="w-3 h-3" /> Replying to @{repTo.username}
          </span>
          <button
            type="button"
            aria-label="Cancel reply"
            onClick={() => {
              triggerHaptic("light");
              onCancelReply();
            }}
            className="text-muted-foreground hover:text-destructive focus-visible:outline-none cursor-pointer"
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
      )}

      {isExpired ? (
        <div className="w-full bg-card text-muted-foreground text-[12px] font-medium py-2.5 px-3.5 rounded-[2px] border border-border-strong flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 min-w-0">
            <GiPadlock className="w-3.5 h-3.5 text-warning shrink-0" />
            <span className="truncate">Archived listing. Replies disabled.</span>
          </span>
          <span className="text-[9.5px] font-mono text-foreground uppercase font-bold px-1.5 py-0.5 bg-background border border-border-strong shrink-0">
            Locked
          </span>
        </div>
      ) : profile ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-1.5">
          <div className="flex items-end gap-2">
            <div className="mb-1 shrink-0 hidden sm:block">
              <UserAvatar
                avatarUrl={profile.avatar_url}
                username={profile.username}
                discordId={profile.discord_id}
                className="w-8 h-8 rounded-[2px] bg-card border border-border-strong"
              />
            </div>

            <div className="relative flex-1 bg-input rounded-[2px] border border-border-strong focus-within:border-foreground focus-within:shadow-[3px_3px_0_color-mix(in_srgb,var(--foreground)_14%,transparent)] transition-[border-color,box-shadow] overflow-hidden">
              <textarea
                ref={textareaRef}
                id="ad-comment-input"
                name="ad_comment"
                value={text}
                onChange={(e) => {
                  const val = e.target.value;
                  setText(val);
                  if (error && val.trim().length > 0 && val.length <= MAX_COMMENT_LENGTH) {
                    setError("");
                  }
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
                placeholder={
                  repTo
                    ? `Reply to @${repTo.username}...`
                    : "Write a comment or offer..."
                }
                aria-label={
                  repTo ? `Reply to ${repTo.username}` : "Comment on listing"
                }
                aria-invalid={Boolean(error || isOverLimit)}
                aria-describedby={error ? "ad-comment-error" : undefined}
                rows={rows}
                disabled={isActionPending}
                className="w-full bg-transparent text-foreground text-[13px] pl-3 pr-14 py-2.5 outline-none font-medium placeholder:text-muted-foreground resize-none max-h-[120px] custom-scrollbar"
              />
              <span
                className={`absolute right-2.5 bottom-2.5 text-[9.5px] font-mono pointer-events-none tabular-nums ${
                  isOverLimit
                    ? "text-destructive font-bold"
                    : "text-muted-foreground"
                }`}
              >
                {text.length}/{MAX_COMMENT_LENGTH}
              </span>
            </div>

            <AsyncButton
              type="submit"
              preserveTransform
              isLoading={isActionPending}
              loadingAnnouncement="Posting..."
              disabled={isActionPending}
              className="p-skew p-hard-press p-hard-shadow-sm h-10 px-4 flex items-center justify-center rounded-[1px] bg-foreground text-background focus-visible:outline-none cursor-pointer shrink-0 border border-foreground"
              aria-label="Post comment"
              data-tooltip="Post Comment"
            >
              <span className="p-unskew flex items-center justify-center">
                <GiPaperPlane className="w-4 h-4" />
              </span>
            </AsyncButton>
          </div>

          {error && (
            <p
              id="ad-comment-error"
              role="alert"
              aria-live="polite"
              className="text-[11px] font-semibold text-destructive sm:pl-10"
            >
              {error}
            </p>
          )}
        </form>
      ) : (
        <div className="w-full bg-card text-muted-foreground text-[12px] font-bold py-2.5 px-3.5 rounded-[2px] border border-border-strong flex items-center justify-between gap-3">
          <span>Sign in with Discord to reply.</span>
          <button
            type="button"
            onClick={onLogin}
            className="p-skew p-hard-press px-3.5 py-1.5 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer shrink-0"
          >
            <span className="p-unskew block">Sign In</span>
          </button>
        </div>
      )}
    </div>
  );
});

export function AdInteractionModal() {
  const prefersReduced = usePrefersReducedMotion();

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

  const [repTo, setRepTo] = useState<{ id: string; username: string } | null>(
    null
  );
  const [composerFocusTick, setComposerFocusTick] = useState(0);
  const [collapsedThreads, setCollapsedThreads] = useState<
    Record<string, boolean>
  >({});
  const [mobileTab, setMobileTab] = useState<"listing" | "comments">("listing");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedDiscord, setCopiedDiscord] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (activeAdId) {
      setMobileTab("listing");
      setRepTo(null);
    }
  }, [activeAdId]);

  useEffect(() => {
    if (comments.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [comments.length]);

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

  const submitCommentText = useCallback(
    async (
      textToSubmit: string,
      parentIdToSubmit: string | null
    ): Promise<boolean> => {
      if (!activeAdId || !activeAd) return false;
      if (!profile) {
        addToast("Sign in with Discord to post a comment.", "warning", {
          action: {
            label: "Login",
            onClick: loginWithDiscord,
          },
        });
        return false;
      }

      if (isExpired) {
        addToast(
          "This trade listing has expired and is archived in read-only mode.",
          "warning"
        );
        return false;
      }

      triggerHaptic("light");
      const success = await postComment(
        activeAdId,
        profile,
        textToSubmit,
        parentIdToSubmit,
        activeAd.user_id
      );
      if (success) {
        setRepTo(null);
        return true;
      }
      addToast("Could not post comment. Please try again.", "error", {
        action: {
          label: "Retry",
          onClick: () => {
            void submitCommentText(textToSubmit, parentIdToSubmit);
          },
        },
      });
      return false;
    },
    [
      activeAdId,
      activeAd,
      profile,
      isExpired,
      postComment,
      addToast,
      loginWithDiscord,
    ]
  );

  const handleCancelReply = useCallback(() => {
    setRepTo(null);
  }, []);

  const handleReplyTarget = useCallback(
    (target: { id: string; username: string }) => {
      setRepTo(target);
      setComposerFocusTick((n) => n + 1);
    },
    []
  );

  const handleLoadIntoCalculator = () => {
    if (!activeAd) return;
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
        "Could not copy link automatically. Copy the URL from your address bar.",
        "error"
      );
    }
  };

  const handleCopyDiscord = async () => {
    if (!activeAd?.profiles?.discord_id) return;
    triggerHaptic("light");
    const ok = await copyTextWithFallback(activeAd.profiles.discord_id);
    if (ok) {
      setCopiedDiscord(true);
      addToast("Discord ID copied to clipboard!", "success");
      setTimeout(() => setCopiedDiscord(false), 2000);
    } else {
      addToast(
        `Could not copy automatically. Discord ID: ${activeAd.profiles.discord_id}`,
        "error"
      );
    }
  };

  const handleAdVoteClick = (val: number) => {
    if (!activeAd) return;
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

  const handleCommentVoteClick = useCallback(
    (commentId: string, val: number) => {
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
    },
    [profile, addToast, loginWithDiscord, voteComment]
  );

  const canModerate = useCallback(
    (commentUserId: string) => {
      if (!profile) return false;
      return (
        profile.id === commentUserId ||
        ["mod", "admin", "master"].includes(profile.role)
      );
    },
    [profile]
  );

  const rootComments = useMemo(
    () => comments.filter((c) => !c.parent_id),
    [comments]
  );

  const repliesByParent = useMemo(() => {
    const map = new Map<string, AdComment[]>();
    for (const c of comments) {
      if (!c.parent_id) continue;
      const list = map.get(c.parent_id);
      if (list) list.push(c);
      else map.set(c.parent_id, [c]);
    }
    return map;
  }, [comments]);

  const getReplies = useCallback(
    (parentId: string) => repliesByParent.get(parentId) || [],
    [repliesByParent]
  );

  const toggleCollapse = useCallback((id: string) => {
    triggerHaptic("light");
    setCollapsedThreads((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleDeleteComment = useCallback(
    (id: string) => {
      void deleteComment(id);
    },
    [deleteComment]
  );

  const handleContact = async () => {
    if (!activeAd?.profiles?.discord_id) return;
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
      addToast(
        `Copied trade offer for ${recipientName} & opening Discord...`,
        "success"
      );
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

  const isOpen = Boolean(activeAdId && activeAd);

  const adScore = adVotes.upvotes - adVotes.downvotes;
  const isTakingOffers = activeAd
    ? activeAd.ad_type === "lf_offers" ||
      (activeAd.ad_type === "standard" && activeAd.get_items.length === 0)
    : false;
  const isInventory = activeAd?.ad_type === "inventory";

  let statusLabel = "Specific Trade";
  let statusMarkerClass = "bg-foreground";
  let isDefaultStatus = true;
  if (isInventory) {
    statusLabel = "Vault Showcase";
    statusMarkerClass = "bg-success";
    isDefaultStatus = false;
  } else if (isTakingOffers) {
    statusLabel = "Taking Offers";
    statusMarkerClass = "bg-[#FAA61A]";
    isDefaultStatus = false;
  }

  const unitMap = useMemo(() => {
    const map = new Map<string, MasterUnit>();
    for (const u of ALL_UNITS) map.set(u.id, u);
    return map;
  }, [ALL_UNITS]);

  const {
    totalGiveVal,
    totalGetVal,
    valDiff,
    totalGiveCount,
    totalGetCount,
    giveHasOC,
    getHasOC,
    pctGap,
    giveRatio,
    giveLiq,
    getLiq,
  } = useMemo(() => {
    if (!activeAd) {
      return {
        totalGiveVal: 0,
        totalGetVal: 0,
        valDiff: 0,
        totalGiveCount: 0,
        totalGetCount: 0,
        giveHasOC: false,
        getHasOC: false,
        pctGap: null as string | null,
        giveRatio: 50,
        giveLiq: { label: "-", score: null as number | null },
        getLiq: { label: "-", score: null as number | null },
      };
    }

    let gVal = 0;
    let gCount = 0;
    let gOC = false;
    for (const i of activeAd.give_items) {
      const m = unitMap.get(i.id);
      if (isOwnerChoiceUnit(m)) gOC = true;
      gVal += (m ? getUnitConservativeValue(m) : i.value) * i.qty;
      gCount += i.qty;
    }

    let rVal = 0;
    let rCount = 0;
    let rOC = false;
    for (const i of activeAd.get_items) {
      const m = unitMap.get(i.id);
      if (isOwnerChoiceUnit(m)) rOC = true;
      rVal += (m ? getUnitConservativeValue(m) : i.value) * i.qty;
      rCount += i.qty;
    }

    const diff = gVal - rVal;
    return {
      totalGiveVal: gVal,
      totalGetVal: rVal,
      valDiff: diff,
      totalGiveCount: gCount,
      totalGetCount: rCount,
      giveHasOC: gOC,
      getHasOC: rOC,
      pctGap: rVal > 0 ? ((diff / rVal) * 100).toFixed(1) : null,
      giveRatio:
        gVal + rVal > 0
          ? Math.max(8, Math.min(92, (gVal / (gVal + rVal)) * 100))
          : 50,
      giveLiq: getSideLiquidity(activeAd.give_items, ALL_UNITS),
      getLiq: getSideLiquidity(activeAd.get_items, ALL_UNITS),
    };
  }, [activeAd, unitMap, ALL_UNITS]);

  const giveRarityNum = parseFloat(giveRarity);
  const getRarityNum = parseFloat(getRarity);
  const rarityDelta =
    Number.isFinite(giveRarityNum) && Number.isFinite(getRarityNum)
      ? getRarityNum - giveRarityNum
      : null;

  const safeAdAuthor = activeAd
    ? resolveSafeUsername(activeAd.profiles?.username, {
        discordId: activeAd.profiles?.discord_id,
        userId: activeAd.user_id,
      })
    : "";

  const shortAdCode = activeAd ? activeAd.id.slice(0, 6).toUpperCase() : "------";

  return (
    <AnimatePresence>
      {isOpen && activeAd && (
        <motion.div
          key="ad-interaction-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={{ duration: prefersReduced ? 0.01 : 0.12 }}
          ref={dialogRef}
          className="fixed inset-0 z-[100000] flex items-center justify-center p-0 md:p-5 bg-black/80"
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
          {/* Ambient BrandLogo peeking in modal backdrop */}
          <BrandLogo className="hidden md:block pointer-events-none absolute -bottom-24 -left-16 w-[380px] h-[380px] text-white/[0.04] -rotate-[16deg]" />

          {/* Double-frame Persona container */}
          <motion.div
            initial={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: 10 }
            }
            animate={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 1, y: 0 }
            }
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: 8 }
            }
            transition={{
              duration: prefersReduced ? 0.01 : 0.15,
              ease: MOTION_EASING_ARRAY.easeOut,
            }}
            style={{ willChange: "transform, opacity" }}
            className="relative w-full h-[100dvh] md:h-[min(88dvh,780px)] max-w-[1160px] flex flex-col"
          >
            {/* Hard cutout backing frame */}
            <div
              aria-hidden="true"
              className="hidden md:block absolute inset-0 translate-x-[8px] translate-y-[8px] bg-foreground/15 border border-foreground/30 p-slash-bg p-panel pointer-events-none"
            />

            <div className="relative z-10 bg-card w-full h-full md:p-panel border-0 md:border border-border-strong flex flex-col overflow-hidden">
              {/* Top crisp monochrome hairline */}
              <div
                aria-hidden="true"
                className="hidden md:block h-[2px] w-full bg-foreground shrink-0"
              />

              {/* Hero Command Header */}
              <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 shrink-0 z-20 bg-background p-halftone border-b border-border-strong">
                {/* Clipped decorative backdrop inside header */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 overflow-hidden pointer-events-none"
                >
                  <BrandLogo className="absolute -right-6 -top-10 w-[180px] h-[180px] text-foreground/[0.045] -rotate-[12deg]" />
                </div>

                {/* Trader Identity */}
                <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                  <div
                    className="relative shrink-0 cursor-pointer md:-rotate-[2.5deg] p-zine-hover"
                    onClick={(e) => {
                      triggerHaptic("light");
                      const rect = e.currentTarget.getBoundingClientRect();
                      openPopout(activeAd.user_id, rect.left, rect.bottom);
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 translate-x-[3px] translate-y-[3px] bg-foreground/20 border border-foreground/35 rounded-[2px] pointer-events-none"
                    />
                    <div className="relative z-10 rounded-[2px] border border-border-strong overflow-hidden bg-muted">
                      <UserAvatar
                        avatarUrl={
                          profile?.id === activeAd.user_id && profile?.avatar_url
                            ? profile.avatar_url
                            : activeAd.profiles?.avatar_url
                        }
                        username={safeAdAuthor}
                        discordId={activeAd.profiles?.discord_id}
                        className="w-12 h-12 bg-muted"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col min-w-0 gap-1">
                    <div className="flex items-center gap-2 text-[9.5px] font-mono uppercase tracking-[0.16em] text-muted-foreground">
                      <span className="text-foreground">◆</span>
                      <span>Thread</span>
                      <span className="opacity-40">/</span>
                      <span className="tabular-nums">#{shortAdCode}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className="text-[18px] sm:text-[22px] font-black italic uppercase tracking-tight text-foreground truncate cursor-pointer hover:underline leading-none"
                        onClick={(e) => {
                          triggerHaptic("light");
                          const rect = e.currentTarget.getBoundingClientRect();
                          openPopout(activeAd.user_id, rect.left, rect.bottom);
                        }}
                      >
                        {safeAdAuthor}
                      </span>
                      <span
                        className={`p-skew text-[9.5px] font-mono font-black uppercase tracking-wider px-2 py-[2px] border shrink-0 md:rotate-[0.6deg] ${
                          isDefaultStatus
                            ? "bg-foreground text-background border-foreground"
                            : "bg-card text-foreground border-border-strong"
                        }`}
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          {!isDefaultStatus && (
                            <span
                              className={`w-1.5 h-1.5 rotate-45 ${statusMarkerClass}`}
                            />
                          )}
                          {statusLabel}
                        </span>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-mono text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <GiHourglass className="w-3 h-3" />
                        {getTimeAgoShort(activeAd.created_at)}
                      </span>
                      <span className="text-border-strong">·</span>
                      <span className="tabular-nums">
                        {formatExpiryShort(activeAd.expires_at)}
                      </span>
                      {activeAd.profiles?.discord_id && (
                        <>
                          <span className="text-border-strong">·</span>
                          <button
                            type="button"
                            onClick={() => void handleCopyDiscord()}
                            className="hover:text-foreground transition-colors cursor-pointer font-bold underline-offset-2 hover:underline"
                          >
                            {copiedDiscord ? "ID Copied" : "Copy Discord ID"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Command Actions (1 primary inverted CTA for crisp eye leading) */}
                <div className="relative z-10 flex items-center gap-2 shrink-0 ml-auto px-1">
                  {isTakingOffers && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("medium");
                        useTradeFinderStore.getState().openCounterOfferFinder({
                          targetUser: {
                            id: activeAd.user_id,
                            username: safeAdAuthor,
                            avatarUrl: activeAd.profiles?.avatar_url,
                            discordId: activeAd.profiles?.discord_id,
                          },
                          targetItems: activeAd.give_items,
                          targetAdId: activeAd.id,
                        });
                      }}
                      className="p-skew p-hard-press p-hard-shadow-sm px-3.5 h-8 bg-foreground text-background text-[11px] font-black italic uppercase tracking-wider focus-visible:outline-none cursor-pointer flex items-center justify-center border border-foreground"
                      data-tooltip="Build matching offers using your Vault"
                      data-tooltip-side="bottom"
                    >
                      <span className="p-unskew flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-[#FAA61A] inline-block shrink-0" />
                        <GiUpgrade className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Build Offer</span>
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLoadIntoCalculator}
                    className={`p-skew p-hard-press px-3.5 h-8 text-[11px] font-black italic uppercase tracking-wider focus-visible:outline-none cursor-pointer flex items-center justify-center border ${
                      isTakingOffers
                        ? "bg-card hover:bg-foreground hover:text-background text-foreground border-border-strong hover:border-foreground"
                        : "p-hard-shadow-sm bg-foreground text-background border-foreground"
                    }`}
                    data-tooltip="Load trade into analyzer"
                    data-tooltip-side="bottom"
                  >
                    <span className="p-unskew flex items-center gap-1.5">
                      <GiAbacus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Load in Calc</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleContact()}
                    className="p-skew p-hard-press px-3.5 h-8 bg-card hover:bg-foreground hover:text-background text-foreground text-[11px] font-black italic uppercase tracking-wider focus-visible:outline-none cursor-pointer flex items-center justify-center border border-border-strong hover:border-foreground"
                    data-tooltip="Copy trade text and open Discord"
                    data-tooltip-side="bottom"
                  >
                    <span className="p-unskew flex items-center gap-1.5">
                      <GiChatBubble className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Message</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareLink()}
                    className="p-skew p-hard-press px-2.5 h-8 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-[11px] font-black italic uppercase tracking-wider text-foreground focus-visible:outline-none cursor-pointer"
                    aria-label="Share listing"
                    data-tooltip="Copy listing link"
                    data-tooltip-side="bottom"
                  >
                    <span className="p-unskew flex items-center justify-center">
                      {copiedLink ? (
                        <GiCheckMark className="w-3.5 h-3.5 text-success" />
                      ) : (
                        <GiShare className="w-3.5 h-3.5" />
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
                    className="inline-flex items-center justify-center w-8 h-8 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white active:scale-95 transition-[transform,background-color,border-color] shrink-0 cursor-pointer ml-2 game-diamond drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f87171]"
                    aria-label="Close listing discussion"
                    data-tooltip="Close (Esc)"
                    data-tooltip-side="bottom"
                  >
                    <svg
                      className="w-4 h-4 game-undiamond"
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
                </div>
              </div>

              {isExpired && (
                <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-2 bg-muted border-b border-border-strong text-foreground text-[12px] shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rotate-45 bg-[#FAA61A] shrink-0" />
                    <span className="truncate">
                      <strong>Archived listing:</strong> Expired trade kept in
                      read-only mode.
                    </span>
                  </div>
                  <span className="p-skew font-mono text-[9.5px] uppercase font-black px-2 py-0.5 bg-card border border-border-strong text-foreground shrink-0">
                    <span className="p-unskew block">Read-Only</span>
                  </span>
                </div>
              )}

              {/* Mobile / Tablet Split Switcher */}
              <div className="flex lg:hidden items-center gap-2 px-3 py-2 bg-background p-halftone border-b border-border-strong shrink-0">
                {[
                  { id: "listing" as const, num: "01", label: "Listing" },
                  {
                    id: "comments" as const,
                    num: "02",
                    label: "Thread",
                    count: comments.length,
                  },
                ].map((tab) => {
                  const active = mobileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setMobileTab(tab.id);
                      }}
                      className={`relative flex-1 py-1.5 text-[11.5px] font-black italic uppercase tracking-wider p-skew cursor-pointer border transition-colors ${
                        active
                          ? "text-background border-foreground"
                          : "text-muted-foreground border-border-strong bg-card hover:text-foreground"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="ad-modal-mobile-tab"
                          transition={MOTION_SPRING.tabIndicator}
                          className="absolute inset-0 bg-foreground"
                        />
                      )}
                      <span className="relative z-10 p-unskew flex items-center justify-center gap-1.5">
                        <span className="font-mono text-[9.5px] opacity-70">
                          {tab.num}
                        </span>
                        <span>{tab.label}</span>
                        {typeof tab.count === "number" && (
                          <span
                            className={`px-1.5 py-[1px] text-[9.5px] font-mono tabular-nums ${
                              active
                                ? "bg-background/20 text-background"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            {tab.count}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Asymmetric 2-Column War-Room Body */}
              <div className="flex-1 flex flex-col lg:grid lg:grid-cols-[56%_44%] min-h-0 overflow-hidden">
                {/* LEFT STAGE: Trade Manifest */}
                <div
                  className={`relative min-h-0 flex-col bg-background bg-canvas-dots overflow-hidden ${
                    mobileTab === "comments" ? "hidden lg:flex" : "flex flex-1 lg:flex-none"
                  }`}
                >
                  {/* Subtle BrandLogo watermark inside stage */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 overflow-hidden pointer-events-none"
                  >
                    <BrandLogo className="absolute -bottom-16 -right-14 w-[280px] h-[280px] text-foreground/[0.035] rotate-[10deg]" />
                  </div>

                  <div className="relative z-10 flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-5 py-4 flex flex-col gap-4">
                    {/* Optional trader note */}
                    {activeAd.note && (
                      <div className="relative bg-card border border-border-strong p-cut-sm px-3.5 py-2.5 md:-rotate-[0.4deg] p-zine-hover">
                        <span className="text-[9px] font-mono font-black uppercase tracking-[0.16em] text-muted-foreground block mb-1">
                          ◆ Trader Note
                        </span>
                        <p className="italic text-[13px] font-medium text-foreground break-words leading-snug">
                          “{activeAd.note}”
                        </p>
                      </div>
                    )}

                    {/* Value Spread Readout & Balance Bar */}
                    {!isTakingOffers &&
                      !isInventory &&
                      (totalGiveVal > 0 || totalGetVal > 0) && (
                        <div className="bg-card border border-border-strong p-cut-sm p-halftone overflow-hidden md:rotate-[0.25deg] p-zine-hover">
                          <div className="flex flex-wrap items-end justify-between gap-3 px-3.5 pt-3 pb-2.5">
                            <div className="flex flex-col">
                              <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                                Offering{giveHasOC ? " (+O/C)" : ""}
                              </span>
                              <span className="text-[19px] sm:text-[21px] font-mono font-black italic text-foreground tabular-nums leading-none mt-0.5">
                                {totalGiveVal.toLocaleString()}
                              </span>
                            </div>

                            <div className="flex flex-col items-center">
                              <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                                Gap
                              </span>
                              <span
                                className={`p-skew px-2.5 py-0.5 mt-0.5 border text-[12px] font-mono font-black tabular-nums ${
                                  valDiff > 0
                                    ? "bg-card border-success/50 text-success"
                                    : valDiff < 0
                                    ? "bg-card border-destructive/50 text-destructive"
                                    : "bg-foreground border-foreground text-background"
                                }`}
                              >
                                <span className="p-unskew block">
                                  {valDiff > 0
                                    ? `+${valDiff.toLocaleString()}`
                                    : valDiff < 0
                                    ? valDiff.toLocaleString()
                                    : "EVEN"}
                                  {pctGap !== null && valDiff !== 0 && (
                                    <span className="ml-1 opacity-85 text-[10px]">
                                      {valDiff > 0 ? "+" : ""}
                                      {pctGap}%
                                    </span>
                                  )}
                                </span>
                              </span>
                            </div>

                            <div className="flex flex-col items-end">
                              <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                                Requesting{getHasOC ? " (+O/C)" : ""}
                              </span>
                              <span className="text-[19px] sm:text-[21px] font-mono font-black italic text-foreground tabular-nums leading-none mt-0.5">
                                {totalGetVal.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          {/* Sleek proportion bar */}
                          <div className="relative h-2 w-full bg-background border-y border-border-strong overflow-hidden">
                            <div
                              className="absolute inset-y-0 left-0 bg-foreground transition-[width] duration-300"
                              style={{ width: `${giveRatio}%` }}
                            />
                            <div
                              aria-hidden="true"
                              className="absolute inset-y-0 right-0 p-slash-bg"
                              style={{ left: `${giveRatio}%` }}
                            />
                            <span
                              aria-hidden="true"
                              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-card border border-foreground"
                            />
                          </div>

                          {/* 3-cell stats footer */}
                          <div className="grid grid-cols-3 divide-x divide-border text-[10.5px] font-mono tabular-nums bg-background/70">
                            <div className="px-3 py-1.5 flex flex-col min-w-0">
                              <span className="text-[8.5px] uppercase tracking-wider text-muted-foreground">
                                Avg Rarity
                              </span>
                              <span className="font-bold text-foreground truncate">
                                {giveRarity} → {getRarity}
                                {rarityDelta !== null && rarityDelta !== 0 && (
                                  <span
                                    className={`ml-1 font-normal ${
                                      rarityDelta > 0
                                        ? "text-success"
                                        : "text-destructive"
                                    }`}
                                  >
                                    ({rarityDelta > 0 ? "+" : ""}
                                    {rarityDelta.toFixed(1)})
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="px-3 py-1.5 flex flex-col min-w-0">
                              <span className="text-[8.5px] uppercase tracking-wider text-muted-foreground">
                                Liquidity
                              </span>
                              <span className="font-bold text-foreground truncate">
                                {giveLiq.label} → {getLiq.label}
                              </span>
                            </div>
                            <div className="px-3 py-1.5 flex flex-col min-w-0">
                              <span className="text-[8.5px] uppercase tracking-wider text-muted-foreground">
                                ST / LT
                              </span>
                              <span
                                className={`font-bold truncate ${
                                  !forecast.calculable
                                    ? "text-muted-foreground"
                                    : forecast.st > 0
                                    ? "text-success"
                                    : forecast.st < 0
                                    ? "text-destructive"
                                    : "text-foreground"
                                }`}
                              >
                                {forecast.calculable
                                  ? `${forecast.st > 0 ? "+" : ""}${forecast.st.toFixed(
                                      1
                                    )} / ${forecast.lt > 0 ? "+" : ""}${forecast.lt.toFixed(
                                      1
                                    )}`
                                  : "N/A"}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                    {/* Unit Rosters */}
                    {isInventory ? (
                      <div className="flex flex-col gap-2.5">
                        <div className="relative flex items-center justify-between border-b-2 border-foreground/20 pb-1.5">
                          <span className="p-skew bg-foreground text-background px-2 py-[1px] text-[10px] font-mono font-black uppercase tracking-wider">
                            <span className="p-unskew flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rotate-45 bg-success" />
                              Showcase · {totalGiveCount}
                            </span>
                          </span>
                          <span className="text-[12.5px] font-mono font-black text-foreground tabular-nums">
                            {totalGiveVal.toLocaleString()}
                            {giveHasOC ? " + O/C" : ""}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {activeAd.give_items.map((item, i) => (
                            <TradeUnitRow
                              key={`${item.id}-${i}`}
                              item={item}
                              index={i}
                              ALL_UNITS={ALL_UNITS}
                              onInspectUnit={(unitId) =>
                                openHistoryModal(unitId, "value")
                              }
                            />
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3.5">
                        {/* OFFERING */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between border-b-2 border-foreground/20 pb-1.5 gap-2">
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="p-skew inline-flex items-center px-2 py-[2px] bg-foreground text-background text-[10px] font-mono font-black uppercase tracking-wider md:-rotate-[0.6deg]">
                                <span className="p-unskew flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 bg-[#FAA61A] inline-block" />
                                  Offering
                                </span>
                              </span>
                              <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                                {totalGiveCount}{" "}
                                {totalGiveCount === 1 ? "unit" : "units"}
                              </span>
                            </span>
                            <span className="text-[13px] font-black font-mono text-foreground tabular-nums shrink-0">
                              {totalGiveVal > 0
                                ? `${totalGiveVal.toLocaleString()}${
                                    giveHasOC ? " + O/C" : ""
                                  }`
                                : giveHasOC
                                ? "O/C"
                                : "0"}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {activeAd.give_items.map((item, i) => (
                              <TradeUnitRow
                                key={`give-${item.id}-${i}`}
                                item={item}
                                index={i}
                                ALL_UNITS={ALL_UNITS}
                                onInspectUnit={(unitId) =>
                                  openHistoryModal(unitId, "value")
                                }
                              />
                            ))}
                          </div>
                        </div>

                        {/* Angled VS Rule */}
                        <div className="relative flex items-center justify-center py-0.5">
                          <div className="h-[1px] flex-1 bg-border-strong" />
                          <div className="mx-3 w-7 h-7 game-diamond bg-foreground text-background border border-foreground flex items-center justify-center shrink-0 drop-shadow-[0_2px_5px_rgba(0,0,0,0.4)]">
                            <span className="game-undiamond text-[9.5px] font-mono font-black">
                              VS
                            </span>
                          </div>
                          <div className="h-[1px] flex-1 bg-border-strong" />
                        </div>

                        {/* REQUESTING */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between border-b-2 border-foreground/20 pb-1.5 gap-2">
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="p-skew inline-flex items-center px-2 py-[2px] border border-foreground/60 bg-card text-foreground text-[10px] font-mono font-black uppercase tracking-wider md:rotate-[0.5deg]">
                                <span className="p-unskew">Requesting</span>
                              </span>
                              {!isTakingOffers && (
                                <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                                  {totalGetCount}{" "}
                                  {totalGetCount === 1 ? "unit" : "units"}
                                </span>
                              )}
                            </span>
                            <span className="text-[13px] font-black font-mono text-foreground tabular-nums shrink-0">
                              {isTakingOffers
                                ? "Offers"
                                : totalGetVal > 0
                                ? `${totalGetVal.toLocaleString()}${
                                    getHasOC ? " + O/C" : ""
                                  }`
                                : getHasOC
                                ? "O/C"
                                : "Negotiable"}
                            </span>
                          </div>

                          {isTakingOffers ? (
                            <div className="bg-card p-halftone border border-border-strong p-cut-sm px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-foreground md:-rotate-[0.35deg]">
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-9 h-9 game-diamond bg-foreground text-background flex items-center justify-center shrink-0">
                                  <GiMegaphone className="w-4 h-4 game-undiamond" />
                                </span>
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[12.5px] font-black italic uppercase tracking-wider">
                                    Open to Offers
                                  </span>
                                  <span className="text-[11.5px] text-muted-foreground">
                                    Scan your unlocked Vault to see what offers
                                    fit, or reply in the thread.
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic("medium");
                                  useTradeFinderStore
                                    .getState()
                                    .openCounterOfferFinder({
                                      targetUser: {
                                        id: activeAd.user_id,
                                        username: safeAdAuthor,
                                        avatarUrl: activeAd.profiles?.avatar_url,
                                        discordId: activeAd.profiles?.discord_id,
                                      },
                                      targetItems: activeAd.give_items,
                                      targetAdId: activeAd.id,
                                    });
                                }}
                                className="p-skew p-hard-press p-hard-shadow-sm h-8 px-3.5 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider shrink-0 cursor-pointer self-start sm:self-center"
                              >
                                <span className="p-unskew flex items-center gap-1.5 whitespace-nowrap">
                                  <GiUpgrade className="w-3.5 h-3.5" />
                                  <span>Match My Vault</span>
                                </span>
                              </button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {activeAd.get_items.map((item, i) => (
                                <TradeUnitRow
                                  key={`get-${item.id}-${i}`}
                                  item={item}
                                  index={i + 2}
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
                  </div>
                </div>

                {/* RIGHT RAIL: Full-Height Live Discussion Thread */}
                <div
                  className={`relative min-h-0 flex-col bg-card border-t lg:border-t-0 lg:border-l border-border-strong overflow-hidden ${
                    mobileTab === "listing"
                      ? "hidden lg:flex"
                      : "flex flex-1 lg:flex-none"
                  }`}
                >
                  {/* Subtle BrandLogo watermark inside thread void */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 overflow-hidden pointer-events-none"
                  >
                    <BrandLogo className="absolute -bottom-10 -right-10 w-[230px] h-[230px] text-foreground/[0.032] -rotate-[14deg]" />
                  </div>

                  {/* Thread Header */}
                  <div className="relative z-10 flex items-center justify-between px-4 sm:px-5 py-2.5 bg-background p-halftone border-b border-border-strong shrink-0">
                    <h2 className="text-[12px] font-black italic text-foreground tracking-[0.12em] uppercase flex items-center gap-2">
                      <span className="text-foreground not-italic">◆</span>
                      <span>Discussion</span>
                      <span className="p-skew bg-foreground text-background text-[10px] px-2 py-[1px] font-mono tabular-nums">
                        <span className="p-unskew block">{comments.length}</span>
                      </span>
                    </h2>

                    <div className="flex items-center gap-1.5 bg-card rounded-[2px] border border-border-strong px-2 py-1">
                      <button
                        type="button"
                        onClick={() => handleAdVoteClick(1)}
                        className={`focus-visible:outline-none transition-[transform,color] duration-150 active:scale-90 hover:text-success cursor-pointer ${
                          adVotes.userVote === 1
                            ? "text-success"
                            : "text-muted-foreground"
                        }`}
                        aria-label="Upvote listing"
                        aria-pressed={adVotes.userVote === 1}
                        data-tooltip="Upvote listing"
                      >
                        <GiUpgrade className="w-3.5 h-3.5" />
                      </button>
                      <span
                        className={`text-[11.5px] font-black font-mono min-w-[18px] text-center tabular-nums ${
                          adScore > 0
                            ? "text-success"
                            : adScore < 0
                            ? "text-destructive"
                            : "text-foreground"
                        }`}
                      >
                        {adScore}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdVoteClick(-1)}
                        className={`focus-visible:outline-none transition-[transform,color] duration-150 active:scale-90 hover:text-destructive cursor-pointer ${
                          adVotes.userVote === -1
                            ? "text-destructive"
                            : "text-muted-foreground"
                        }`}
                        aria-label="Downvote listing"
                        aria-pressed={adVotes.userVote === -1}
                        data-tooltip="Downvote listing"
                      >
                        <GiFallDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Full-height Comments Scroll */}
                  <div className="relative z-10 flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-5 py-4 flex flex-col">
                    {isLoading ? (
                      showDiscussionSkeleton ? (
                        <DiscussionThreadSkeleton />
                      ) : null
                    ) : rootComments.length === 0 ? (
                      <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 gap-3">
                        <div className="w-11 h-11 game-diamond bg-background border border-border-strong flex items-center justify-center p-hard-shadow-sm">
                          <GiChatBubble className="w-4.5 h-4.5 text-foreground game-undiamond" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[14px] font-black italic uppercase tracking-wide text-foreground">
                            No Comments Yet
                          </span>
                          <span className="text-[12px] text-muted-foreground max-w-[240px]">
                            Start the negotiation, ask about adds, or drop your
                            offer below.
                          </span>
                        </div>
                        {!profile && (
                          <button
                            type="button"
                            onClick={loginWithDiscord}
                            className="p-skew p-hard-press mt-1 px-4 py-1.5 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                          >
                            <span className="p-unskew block">Sign In</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      rootComments.map((comment, idx) => (
                        <CommentThread
                          key={comment.id}
                          comment={comment}
                          index={idx}
                          activeAdUserId={activeAd.user_id}
                          commentVotes={commentVotes}
                          collapsedThreads={collapsedThreads}
                          isExpired={isExpired}
                          canModerate={canModerate}
                          getReplies={getReplies}
                          onVote={handleCommentVoteClick}
                          onReply={handleReplyTarget}
                          onToggleCollapse={toggleCollapse}
                          onDelete={handleDeleteComment}
                          onOpenPopout={openPopout}
                        />
                      ))
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Isolated Zero-Lag Pinned Composer */}
                  <AdCommentComposer
                    profile={profile}
                    isExpired={isExpired}
                    isActionPending={isActionPending}
                    repTo={repTo}
                    focusTrigger={composerFocusTick}
                    resetTrigger={activeAdId}
                    onCancelReply={handleCancelReply}
                    onSubmitComment={submitCommentText}
                    onLogin={loginWithDiscord}
                  />
                </div>
              </div>

              {/* Atlus Keycap Footer */}
              <div className="hidden md:flex items-center justify-between px-5 py-2 bg-background border-t border-border-strong text-[10px] font-mono uppercase tracking-wider text-muted-foreground shrink-0">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                      ESC
                    </kbd>
                    Close
                  </span>
                  <span className="flex items-center gap-1.5">
                    <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                      CTRL+ENTER
                    </kbd>
                    Post
                  </span>
                  <span className="flex items-center gap-1.5">
                    <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                      CLICK
                    </kbd>
                    Unit History
                  </span>
                </div>
                <span className="tabular-nums opacity-80">
                  ID {shortAdCode} · {comments.length}{" "}
                  {comments.length === 1 ? "REPLY" : "REPLIES"}
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
