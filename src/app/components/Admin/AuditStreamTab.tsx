import { useState, useMemo } from "react";
import {
  Search,
  RefreshCw,
  Download,
  ArrowUpDown,
  X,
} from "lucide-react";
import { ModLog } from "../../../hooks/useAdminIntel";
import { UserAvatar } from "../shared/UserAvatar";
import { DiscordRolePill } from "../shared/DiscordRolePill";
import { triggerHaptic } from "../../../data/helpers";

interface AuditStreamTabProps {
  logs: ModLog[];
  onInspectUser: (userId: string) => void;
  onRefresh: () => void;
}

type LogCategory = "all" | "roles" | "sanctions" | "ads" | "comments" | "master";
type LogSort = "newest" | "oldest" | "action" | "actor";
type DateRange = "all" | "24h" | "7d" | "30d";

const CATEGORY_FILTERS: { id: LogCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "roles", label: "Roles" },
  { id: "sanctions", label: "Sanctions" },
  { id: "ads", label: "Ads" },
  { id: "comments", label: "Comments" },
  { id: "master", label: "Overrides" },
];

const DATE_RANGES: { id: DateRange; label: string; ms: number | null }[] = [
  { id: "all", label: "All Time", ms: null },
  { id: "24h", label: "24h", ms: 24 * 60 * 60 * 1000 },
  { id: "7d", label: "7d", ms: 7 * 24 * 60 * 60 * 1000 },
  { id: "30d", label: "30d", ms: 30 * 24 * 60 * 60 * 1000 },
];

function getActionCategory(actionType: string): LogCategory {
  const upper = (actionType || "").toUpperCase();
  if (upper.includes("ROLE")) return "roles";
  if (
    upper.includes("BAN") ||
    upper.includes("NUKE") ||
    upper.includes("RESET PROFILE") ||
    upper.includes("WARNED")
  ) {
    return "sanctions";
  }
  if (upper.includes("AD")) return "ads";
  if (upper.includes("COMMENT")) return "comments";
  if (upper.includes("MASTER") || upper.includes("WIPED")) return "master";
  return "all";
}

function getActionToneClass(actionType: string): string {
  const cat = getActionCategory(actionType);
  if (cat === "sanctions") return "border-destructive/40 bg-destructive/10 text-destructive";
  if (cat === "roles") return "border-[#a855f7]/40 bg-[#a855f7]/10 text-[#c084fc]";
  if (cat === "ads") return "border-[#3b82f6]/40 bg-[#3b82f6]/10 text-[#60a5fa]";
  if (cat === "comments") return "border-[#f97316]/40 bg-[#f97316]/10 text-[#fb923c]";
  if (cat === "master") return "border-[#eab308]/40 bg-[#eab308]/10 text-[#facc15]";
  return "border-border bg-popover text-foreground";
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${Math.max(1, s)}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function csvEscape(v: string | number | undefined | null): string {
  const s = String(v ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export function AuditStreamTab({
  logs,
  onInspectUser,
  onRefresh,
}: AuditStreamTabProps) {
  const [activeCategory, setActiveCategory] = useState<LogCategory>("all");
  const [selectedActor, setSelectedActor] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [sortBy, setSortBy] = useState<LogSort>("newest");
  const [searchQuery, setSearchQuery] = useState("");

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: logs.length };
    CATEGORY_FILTERS.forEach((c) => {
      if (c.id !== "all") {
        counts[c.id] = logs.filter(
          (log) => getActionCategory(log.action_type) === c.id
        ).length;
      }
    });
    return counts;
  }, [logs]);

  const uniqueActors = useMemo(() => {
    const actorsMap = new Map<string, { username: string; role?: string }>();
    logs.forEach((log) => {
      if (log.moderator_id && log.profiles?.username) {
        actorsMap.set(log.moderator_id, {
          username: log.profiles.username,
          role: log.profiles.role,
        });
      }
    });
    return Array.from(actorsMap.entries())
      .map(([id, info]) => ({ id, ...info }))
      .sort((a, b) => a.username.localeCompare(b.username));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    let result = logs;

    if (activeCategory !== "all") {
      result = result.filter(
        (log) => getActionCategory(log.action_type) === activeCategory
      );
    }

    if (selectedActor !== "all") {
      result = result.filter((log) => log.moderator_id === selectedActor);
    }

    const rangeCfg = DATE_RANGES.find((r) => r.id === dateRange);
    if (rangeCfg?.ms) {
      const cutoff = Date.now() - rangeCfg.ms;
      result = result.filter((log) => new Date(log.created_at).getTime() >= cutoff);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((log) => {
        const actorName = log.profiles?.username?.toLowerCase() || "";
        const targetName = log.target_profile?.username?.toLowerCase() || "";
        const action = log.action_type?.toLowerCase() || "";
        const reason = log.reason?.toLowerCase() || "";
        const targetId = log.target_user_id?.toLowerCase() || "";
        return (
          actorName.includes(q) ||
          targetName.includes(q) ||
          action.includes(q) ||
          reason.includes(q) ||
          targetId.includes(q)
        );
      });
    }

    const sorted = [...result];
    sorted.sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === "action") {
        return (a.action_type || "").localeCompare(b.action_type || "");
      }
      if (sortBy === "actor") {
        return (a.profiles?.username || "").localeCompare(b.profiles?.username || "");
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    return sorted;
  }, [logs, activeCategory, selectedActor, dateRange, searchQuery, sortBy]);

  const hasFilters =
    searchQuery.trim().length > 0 ||
    selectedActor !== "all" ||
    activeCategory !== "all" ||
    dateRange !== "all";

  const handleExportCsv = () => {
    const header = ["Timestamp", "Actor", "Actor Role", "Action", "Target", "Reason"];
    const rows = filteredLogs.map((l) => [
      csvEscape(l.created_at),
      csvEscape(l.profiles?.username || l.moderator_id),
      csvEscape(l.profiles?.role || ""),
      csvEscape(l.action_type),
      csvEscape(l.target_profile?.username || l.target_user_id || ""),
      csvEscape(l.reason || ""),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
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
              Audit Log
            </h2>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-[4px] bg-popover border border-border text-muted-foreground tabular-nums">
              {hasFilters ? `${filteredLogs.length} / ${logs.length}` : `${logs.length} entries`}
            </span>
          </div>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Full moderation and role-change history.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 sm:w-60 min-w-[160px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <input
              id="admin-audit-search-input"
              name="admin_audit_search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Actor, target, action, reason..."
              aria-label="Filter audit log"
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
            disabled={filteredLogs.length === 0}
            className="h-8 px-2.5 rounded-[5px] bg-popover hover:bg-accent border border-border text-[11px] font-mono text-foreground flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
            title="Export filtered logs to CSV"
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
            className="h-8 px-2.5 rounded-[5px] bg-popover hover:bg-accent border border-border text-[11px] font-mono text-foreground flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            title="Refresh logs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Category, Date, Actor & Sort Toolbar */}
      <div className="bg-card border border-border rounded-[8px] p-2.5 flex flex-col gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {CATEGORY_FILTERS.map((cat) => {
              const count = categoryCounts[cat.id] ?? 0;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setActiveCategory(cat.id);
                  }}
                  className={`h-7 px-2.5 rounded-[5px] text-[11.5px] font-medium transition-colors cursor-pointer shrink-0 border flex items-center gap-1.5 ${
                    isActive
                      ? "bg-primary text-primary-foreground border-primary font-semibold"
                      : "bg-popover/60 text-muted-foreground hover:text-foreground border-border hover:bg-accent"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] font-mono px-1 rounded tabular-nums ${
                      isActive
                        ? "bg-primary-foreground/15 text-primary-foreground"
                        : "bg-card text-muted-foreground"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {DATE_RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setDateRange(r.id);
                }}
                className={`h-7 px-2 rounded-[5px] text-[11px] font-mono border cursor-pointer transition-colors ${
                  dateRange === r.id
                    ? "bg-accent text-foreground border-border-strong font-semibold"
                    : "bg-transparent text-muted-foreground border-transparent hover:bg-popover hover:text-foreground"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
          <div className="flex items-center gap-2 flex-wrap">
            {uniqueActors.length > 0 && (
              <select
                value={selectedActor}
                onChange={(e) => {
                  triggerHaptic("light");
                  setSelectedActor(e.target.value);
                }}
                aria-label="Filter by staff member"
                className="h-7 px-2 rounded-[5px] bg-input text-foreground border border-border text-[11px] font-mono outline-none focus:border-border-strong cursor-pointer"
              >
                <option value="all" className="bg-popover text-foreground">
                  All staff ({uniqueActors.length})
                </option>
                {uniqueActors.map((actor) => (
                  <option
                    key={actor.id}
                    value={actor.id}
                    className="bg-popover text-foreground"
                  >
                    @{actor.username}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as LogSort)}
                aria-label="Sort audit logs"
                className="h-7 px-2 rounded-[5px] bg-input text-foreground border border-border text-[11px] font-mono outline-none focus:border-border-strong cursor-pointer"
              >
                <option value="newest" className="bg-popover text-foreground">
                  Newest first
                </option>
                <option value="oldest" className="bg-popover text-foreground">
                  Oldest first
                </option>
                <option value="action" className="bg-popover text-foreground">
                  Action A → Z
                </option>
                <option value="actor" className="bg-popover text-foreground">
                  Actor A → Z
                </option>
              </select>
            </div>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveCategory("all");
                setSelectedActor("all");
                setDateRange("all");
                setSearchQuery("");
              }}
              className="h-7 px-2.5 rounded-[5px] bg-popover hover:bg-accent border border-border text-[11px] font-mono text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Audit Log Entries */}
      <div className="bg-card border border-border rounded-[8px] overflow-hidden divide-y divide-border">
        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <span className="text-[12px] font-mono">
              {hasFilters ? "No audit logs match the current filters." : "No audit logs recorded."}
            </span>
          </div>
        ) : (
          filteredLogs.map((log) => {
            const dateObj = new Date(log.created_at);
            const fullStamp = `${dateObj.toLocaleDateString([], {
              month: "short",
              day: "numeric",
              year: "numeric",
            })} ${dateObj.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}`;

            const actorUsername = log.profiles?.username || "Staff";
            const actorRole = log.profiles?.role || "staff";
            const targetUsername = log.target_profile?.username;
            const targetRole = log.target_profile?.role;

            return (
              <div
                key={log.id}
                className="px-3.5 py-3 flex flex-col gap-1.5 hover:bg-accent/35 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <button
                      type="button"
                      onClick={() => log.moderator_id && onInspectUser(log.moderator_id)}
                      className="flex items-center gap-1.5 hover:underline cursor-pointer min-w-0"
                    >
                      <UserAvatar
                        avatarUrl={log.profiles?.avatar_url}
                        username={actorUsername}
                        className="w-6 h-6 rounded-full shrink-0 border border-border"
                      />
                      <span className="text-[12.5px] font-semibold text-foreground truncate">
                        {actorUsername}
                      </span>
                    </button>
                    <DiscordRolePill name={actorRole} size="xs" />

                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] border text-[10px] font-mono font-semibold ${getActionToneClass(
                        log.action_type
                      )}`}
                    >
                      {log.action_type}
                    </span>

                    {targetUsername && (
                      <button
                        type="button"
                        onClick={() =>
                          log.target_user_id && onInspectUser(log.target_user_id)
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] bg-popover hover:bg-accent border border-border text-[11px] cursor-pointer transition-colors"
                      >
                        <span className="text-muted-foreground">→</span>
                        <span className="font-semibold text-foreground">
                          @{targetUsername}
                        </span>
                        {targetRole && <DiscordRolePill name={targetRole} size="xs" />}
                      </button>
                    )}
                  </div>

                  <span
                    title={fullStamp}
                    className="text-[10.5px] font-mono text-muted-foreground shrink-0 tabular-nums"
                  >
                    {formatRelative(log.created_at)} · {dateObj.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                {log.reason && (
                  <div className="pl-8 text-[12px] text-muted-foreground break-words">
                    Reason: <span className="text-foreground/90">{log.reason}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
