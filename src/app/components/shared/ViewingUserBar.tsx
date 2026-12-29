import { ArrowLeft } from "lucide-react";
import { GiCharacter, GiChest } from "react-icons/gi";

export interface ViewingUserBarProps {
  targetUserId: string;
  targetUsername: string;
  activeTab: "profile" | "vault";
  returnChannel?: string | null;
  onSwitchTab: (tab: "profile" | "vault") => void;
  onClose: () => void;
}

export function formatViewingReturnChannel(channel?: string | null): string {
  if (!channel) return "Trading Ads";
  if (channel === "trading-ads") return "Trading Ads";
  if (channel === "value-list") return "Value List";
  if (channel === "admin-panel") return "Admin Panel";
  if (channel === "home") return "Home";
  if (channel === "notifications") return "Notifications";
  if (channel === "inventory") return "My Vault";
  return channel
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function ViewingUserBar({
  targetUserId: _targetUserId,
  targetUsername,
  activeTab,
  returnChannel,
  onSwitchTab,
  onClose,
}: ViewingUserBarProps) {
  const returnLabel = formatViewingReturnChannel(returnChannel);

  return (
    <div className="w-full bg-popover border-b border-border px-3 sm:px-4 py-2 flex items-center justify-between sticky top-0 z-50 shrink-0 min-h-[48px] overflow-x-clip gap-2">
      {/* Left: Back button */}
      <button
        type="button"
        onClick={onClose}
        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[32px] bg-card hover:bg-muted text-foreground border border-border hover:border-border-strong rounded-[6px] text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer active:scale-[0.98] shrink-0"
        title={`Back to ${returnLabel}`}
        aria-label={`Back to ${returnLabel}`}
      >
        <ArrowLeft className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Back to {returnLabel}</span>
        <span className="sm:hidden">Back</span>
      </button>

      {/* Middle: Trader Identity Context */}
      <div className="flex items-center gap-2 min-w-0 mx-1 overflow-hidden">
        <span className="bg-primary/14 text-primary border border-primary/30 text-[10.5px] font-semibold uppercase tracking-[0.04em] px-1.5 py-0.5 rounded-[4px] shrink-0 leading-none">
          Viewing
        </span>
        <span
          className="text-[13px] font-semibold text-foreground truncate max-w-[100px] sm:max-w-[280px] md:max-w-[400px]"
          title={targetUsername}
        >
          {targetUsername}
        </span>
      </div>

      {/* Right: Segmented Tab Switcher */}
      <div
        className="flex bg-input p-0.5 rounded-[7px] border border-border shrink-0"
        role="tablist"
        aria-label="Trader inspection sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "profile"}
          onClick={() => onSwitchTab("profile")}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[28px] rounded-[5px] text-[12px] font-medium transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${
            activeTab === "profile"
              ? "bg-card-elevated text-foreground border-border-strong font-semibold shadow-xs"
              : "bg-transparent border-transparent text-muted-foreground hover:text-foreground"
          }`}
          title={`View ${targetUsername}’s Profile`}
        >
          <GiCharacter className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Profile</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "vault"}
          onClick={() => onSwitchTab("vault")}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[28px] rounded-[5px] text-[12px] font-medium transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${
            activeTab === "vault"
              ? "bg-card-elevated text-foreground border-border-strong font-semibold shadow-xs"
              : "bg-transparent border-transparent text-muted-foreground hover:text-foreground"
          }`}
          title={`View ${targetUsername}’s Vault`}
        >
          <GiChest className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Vault</span>
        </button>
      </div>
    </div>
  );
}
