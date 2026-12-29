import { useState, useMemo } from "react";
import {
  Search,
  RefreshCw,
  Trash2,
  AlertTriangle,
  Download,
  ArrowUpDown,
  X,
} from "lucide-react";
import { AdminComment } from "../../../hooks/useAdminIntel";
import { UserAvatar } from "../shared/UserAvatar";
import { DiscordRolePill } from "../shared/DiscordRolePill";
import { triggerHaptic, resolveSafeUsername } from "../../../data/helpers";

interface CommentsStreamTabProps {
  comments: AdminComment[];
  isLoading: boolean;
  onDeleteComment: (
    commentId: string,
    authorId: string,
    authorUsername: string,
    reason: string
  ) => Promise<boolean>;
  onWarnUser: (
    userId: string,
    username: string,
    reason: string,
    context?: { commentId?: string; adId?: string }
  ) => Promise<boolean>;
  onInspectUser: (userId: string) => void;
  onRefresh: () => void;
}

type CommentFilter = "all" | "staff" | "users" | "long";
type CommentSort = "newest" | "oldest" | "author" | "longest" | "ad";

const REASON_PRESETS = [
  "Spam",
  "Scam link",
  "Harassment",
  "Off-topic",
  "Lowball bait",
];

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function csvEscape(v: string | number | undefined | null): string {
  const s = String(v ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export function CommentsStreamTab({
  comments,
  isLoading,
  onDeleteComment,
  onWarnUser,
  onInspectUser,
  onRefresh,
}: CommentsStreamTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBy, setFilterBy] = useState<CommentFilter>("all");
  const [sortBy, setSortBy] = useState<CommentSort>("newest");
  const [actingComment, setActingComment] = useState<{
    type: "delete" | "warn";
    comment: AdminComment;
  } | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isStaffRole = (role?: string) =>
    ["master", "admin", "mod"].includes((role || "").toLowerCase());

  const filteredComments = useMemo(() => {
    let result = comments;

    if (filterBy === "staff") {
      result = result.filter((c) => isStaffRole(c.profiles?.role));
    } else if (filterBy === "users") {
      result = result.filter((c) => !isStaffRole(c.profiles?.role));
    } else if (filterBy === "long") {
      result = result.filter((c) => (c.content || "").length >= 120);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((c) => {
        const username = c.profiles?.username?.toLowerCase() || "";
        const content = c.content?.toLowerCase() || "";
        const adId = c.ad_id?.toLowerCase() || "";
        return username.includes(q) || content.includes(q) || adId.includes(q);
      });
    }

    const sorted = [...result];
    sorted.sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === "author") {
        return (a.profiles?.username || "").localeCompare(b.profiles?.username || "");
      }
      if (sortBy === "longest") {
        return (b.content || "").length - (a.content || "").length;
      }
      if (sortBy === "ad") {
        return (a.ad_id || "").localeCompare(b.ad_id || "");
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    return sorted;
  }, [comments, filterBy, searchQuery, sortBy]);

  const handleExecuteAction = async () => {
    if (!actingComment || !actionReason.trim()) return;
    setIsSubmitting(true);
    triggerHaptic("heavy");

    const authorName = resolveSafeUsername(actingComment.comment.profiles?.username, {
      discordId: actingComment.comment.profiles?.discord_id,
      userId: actingComment.comment.user_id,
    });
    if (actingComment.type === "delete") {
      await onDeleteComment(
        actingComment.comment.id,
        actingComment.comment.user_id,
        authorName,
        actionReason.trim()
      );
    } else {
      await onWarnUser(
        actingComment.comment.user_id,
        authorName,
        actionReason.trim(),
        {
          commentId: actingComment.comment.id,
          adId: actingComment.comment.ad_id,
        }
      );
    }

    setIsSubmitting(false);
    setActingComment(null);
    setActionReason("");
  };

  const handleExportCsv = () => {
    const header = ["Timestamp", "Author", "Role", "Ad ID", "Content"];
    const rows = filteredComments.map((c) => [
      csvEscape(c.created_at),
      csvEscape(c.profiles?.username || c.user_id),
      csvEscape(c.profiles?.role || "user"),
      csvEscape(c.ad_id || ""),
      csvEscape(c.content || ""),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `comments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerHaptic("light");
  };

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-5 animate-fade-in flex flex-col gap-3.5 max-w-6xl mx-auto w-full">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border rounded-[8px] p-4">
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-bold text-foreground tracking-tight">
              Comments
            </h2>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-[4px] bg-popover border border-border text-muted-foreground tabular-nums">
              {filteredComments.length === comments.length
                ? `${comments.length} loaded`
                : `${filteredComments.length} / ${comments.length}`}
            </span>
          </div>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Recent trade comments across all listings.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 sm:w-60 min-w-[160px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <input
              id="admin-comments-search-input"
              name="admin_comments_search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search author, text, or ad ID..."
              aria-label="Search comments"
              className="w-full h-8 pl-8 pr-7 bg-input border border-border rounded-[5px] text-[12px] font-mono text-foreground placeholder:text-muted-foreground focus:border-border-strong outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredComments.length === 0}
            className="h-8 px-2.5 rounded-[5px] bg-popover hover:bg-accent border border-border text-[11px] font-mono text-foreground flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
            title="Export filtered comments to CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              onRefresh();
            }}
            disabled={isLoading}
            className="h-8 px-2.5 rounded-[5px] bg-popover hover:bg-accent border border-border text-[11px] font-mono text-foreground flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            title="Refresh comments"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter & Sort Bar */}
      <div className="bg-card border border-border rounded-[8px] p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: "all", label: "All" },
              { id: "users", label: "Members" },
              { id: "staff", label: "Staff" },
              { id: "long", label: "Long (120+ chars)" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setFilterBy(f.id);
              }}
              className={`h-7 px-2.5 rounded-[5px] text-[11.5px] font-medium border cursor-pointer transition-colors ${
                filterBy === f.id
                  ? "bg-primary text-primary-foreground border-primary font-semibold"
                  : "bg-popover/60 text-muted-foreground hover:text-foreground border-border hover:bg-accent"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as CommentSort)}
            aria-label="Sort comments"
            className="h-7 px-2 rounded-[5px] bg-input text-foreground border border-border text-[11px] font-mono outline-none focus:border-border-strong cursor-pointer"
          >
            <option value="newest" className="bg-popover text-foreground">
              Newest first
            </option>
            <option value="oldest" className="bg-popover text-foreground">
              Oldest first
            </option>
            <option value="author" className="bg-popover text-foreground">
              Author A → Z
            </option>
            <option value="longest" className="bg-popover text-foreground">
              Longest first
            </option>
            <option value="ad" className="bg-popover text-foreground">
              Group by Ad ID
            </option>
          </select>
        </div>
      </div>

      {/* Inline Action Confirmation */}
      {actingComment && (
        <div className="bg-card border border-destructive/50 rounded-[8px] p-4 flex flex-col gap-3 animate-fade-in shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-foreground font-semibold text-[13px]">
              {actingComment.type === "delete" ? (
                <>
                  <Trash2 className="w-4 h-4 text-destructive" />
                  <span>
                    Delete comment by @{actingComment.comment.profiles?.username || "User"}
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-[#f59e0b]" />
                  <span>
                    Warn @{actingComment.comment.profiles?.username || "User"}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActingComment(null)}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-popover p-2.5 rounded-[5px] border border-border text-[12px] text-foreground break-words">
            &ldquo;{actingComment.comment.content}&rdquo;
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10.5px] font-mono text-muted-foreground uppercase mr-1">
                Presets:
              </span>
              {REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setActionReason(preset)}
                  className={`px-2 py-0.5 rounded-[4px] border text-[11px] font-mono cursor-pointer transition-colors ${
                    actionReason === preset
                      ? "bg-foreground text-background border-foreground"
                      : "bg-popover text-muted-foreground border-border hover:text-foreground hover:border-border-strong"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              id="admin-action-reason-input"
              name="action_reason"
              type="text"
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="Reason for this action..."
              autoFocus
              className="h-8 px-2.5 bg-input border border-border rounded-[5px] text-[12px] text-foreground focus:border-border-strong outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setActingComment(null)}
              className="h-7 px-3 rounded-[5px] bg-popover hover:bg-accent border border-border text-muted-foreground hover:text-foreground text-[11px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExecuteAction}
              disabled={!actionReason.trim() || isSubmitting}
              className={`h-7 px-3.5 rounded-[5px] text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                actingComment.type === "delete"
                  ? "bg-destructive hover:brightness-110"
                  : "bg-[#d97706] hover:brightness-110"
              }`}
            >
              {isSubmitting ? "Saving..." : "Confirm"}
            </button>
          </div>
        </div>
      )}

      {/* Comments List */}
      <div className="bg-card border border-border rounded-[8px] overflow-hidden divide-y divide-border">
        {filteredComments.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <span className="text-[12px] font-mono">
              {searchQuery || filterBy !== "all"
                ? "No comments match the current filters."
                : "No trade comments recorded."}
            </span>
          </div>
        ) : (
          filteredComments.map((comment) => {
            const dateObj = new Date(comment.created_at);
            const authorName = resolveSafeUsername(comment.profiles?.username, {
              discordId: comment.profiles?.discord_id,
              userId: comment.user_id,
            });
            const authorRole = comment.profiles?.role || "user";

            return (
              <div
                key={comment.id}
                className="px-3.5 py-3 flex flex-col gap-2 hover:bg-accent/30 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <button
                      type="button"
                      onClick={() => onInspectUser(comment.user_id)}
                      className="flex items-center gap-2 hover:underline cursor-pointer min-w-0"
                    >
                      <UserAvatar
                        avatarUrl={comment.profiles?.avatar_url}
                        username={authorName}
                        discordId={comment.profiles?.discord_id}
                        className="w-6 h-6 rounded-full shrink-0 border border-border"
                      />
                      <span className="text-[12.5px] font-semibold text-foreground truncate">
                        {authorName}
                      </span>
                    </button>

                    <DiscordRolePill name={authorRole} size="xs" />

                    <span className="text-[10.5px] font-mono text-muted-foreground bg-popover px-1.5 py-0.5 rounded-[4px] border border-border">
                      Ad #{comment.ad_id ? comment.ad_id.slice(0, 8) : "N/A"}
                    </span>
                  </div>

                  <span
                    title={dateObj.toLocaleString()}
                    className="text-[10.5px] font-mono text-muted-foreground shrink-0 tabular-nums"
                  >
                    {formatRelative(comment.created_at)}
                  </span>
                </div>

                <div className="pl-8 text-[12.5px] text-foreground/90 leading-relaxed break-words">
                  {comment.content}
                </div>

                <div className="pl-8 flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("medium");
                      setActingComment({ type: "delete", comment });
                      setActionReason("");
                    }}
                    className="h-6 px-2 rounded-[4px] bg-destructive/12 hover:bg-destructive text-destructive hover:text-white border border-destructive/30 text-[10.5px] font-mono font-medium flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("medium");
                      setActingComment({ type: "warn", comment });
                      setActionReason("");
                    }}
                    className="h-6 px-2 rounded-[4px] bg-[#f59e0b]/12 hover:bg-[#d97706] text-[#f59e0b] hover:text-white border border-[#f59e0b]/30 text-[10.5px] font-mono font-medium flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    Warn
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      onInspectUser(comment.user_id);
                    }}
                    className="h-6 px-2 rounded-[4px] bg-popover hover:bg-accent text-muted-foreground hover:text-foreground border border-border text-[10.5px] font-mono cursor-pointer transition-colors"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
