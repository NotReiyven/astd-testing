import { BulkSelectionDock } from "./shared/BulkSelectionDock";
import { ViewingUserBar } from "./shared/ViewingUserBar";
import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  GiChest,
  GiPadlock,
  GiHeartInside,
  GiFairyWand,
  GiEyeTarget,
  GiHourglass,
} from "react-icons/gi";
import { useUnits } from "../../context/UnitContext";
import { useShowDelay } from "../../hooks/useShowDelay";
import { EmptyState } from "./ui/EmptyState";
import { AsyncButton } from "./ui/AsyncButton";
import { getContrastTextColor } from "./shared/DiscordRolePill";
import { useProfileStore } from "../../store/useProfileStore";
import { useHistoryModalStore } from "../../store/useHistoryModalStore";
import { UnitAvatar } from "./shared/UnitAvatar";
import { UnitImageLightbox } from "./shared/UnitImageLightbox";
import { BrandLogo } from "./shared/BrandLogo";

// Inline SVG icons
const IconSearch = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);
const IconBarChart = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);
const IconTrash = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);
const IconPlus = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);
const IconArrowUpDown = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="m21 16-4 4-4-4" />
    <path d="M17 20V4" />
    <path d="m3 8 4-4 4 4" />
    <path d="M7 4v16" />
  </svg>
);
const IconSettings = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 7h-9" />
    <path d="M14 17H5" />
    <circle cx="17" cy="17" r="3" />
    <circle cx="7" cy="7" r="3" />
  </svg>
);
const IconClose = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);
const IconUploadCloud = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 16 12 12 8 16" />
    <line x1="12" y1="12" x2="12" y2="21" />
    <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
  </svg>
);
const IconCheck = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const IconChevronDown = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);
const IconChevronUp = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="18 15 12 9 6 15" />
  </svg>
);
const IconCopy = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
const IconArrowUpCircle = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polyline points="16 12 12 8 8 12" />
    <line x1="12" y1="16" x2="12" y2="8" />
  </svg>
);
const IconArrowDownCircle = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polyline points="8 12 12 16 16 12" />
    <line x1="12" y1="8" x2="12" y2="16" />
  </svg>
);
const IconBulkSelect = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 3a2 2 0 0 0-2 2" />
    <path d="M19 3a2 2 0 0 1 2 2" />
    <path d="M21 19a2 2 0 0 1-2 2" />
    <path d="M5 21a2 2 0 0 1-2-2" />
    <path d="M9 3h1" />
    <path d="M9 21h1" />
    <path d="M14 3h1" />
    <path d="M14 21h1" />
    <path d="M3 9v1" />
    <path d="M21 9v1" />
    <path d="M3 14v1" />
    <path d="M21 14v1" />
  </svg>
);
const IconTrendingUp = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);
const IconTrendingDown = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 18 13.5 8.5 8.5 13.5 1 6" />
    <polyline points="17 18 23 18 23 12" />
  </svg>
);
const IconPin = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="17" x2="12" y2="22" />
    <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17z" />
  </svg>
);
const IconSliders = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </svg>
);
import {
  getProxyImage,
  handleImageError,
  TIER_CONFIG,
  FILTERS,
  getTier,
  GRID_STATUS_CFG,
  getObtainability,
} from "../../data";
import { getAvatarStyle, getInitials } from "./TradeAnalyzer/summaryUtils";
import { QuantitySelector } from "./ui/QuantitySelector";
import { CustomDropdown, useClickOutside } from "./MainCanvas/CustomDropdown";
import { triggerHaptic } from "../../data/helpers";
import { StatusIcon } from "./shared/Formatters";

import {
  SORT_OPTIONS,
  TIER_ORDER,
  getUnitConservativeValue,
} from "./InventoryChannel/inventoryUtils";
import { TradingCardSlot } from "./InventoryChannel/TradingCardSlot";
import { ValueBreakdownModal } from "./InventoryChannel/ValueBreakdownModal";
import { useInventoryManager } from "../../hooks/useInventoryManager";
import { useTradeStore } from "../../store/useTradeStore";
import { useInventoryStore } from "../../store/useInventoryStore";
import { useAuthStore } from "../../store/useAuthStore";
import { InventoryVaultSkeleton } from "./InventoryChannel/InventoryVaultSkeleton";

export function InventoryChannel() {
  const { units: ALL_UNITS, isLoading: isUnitsLoading } = useUnits();
  const isInventoryLoading = useInventoryStore((s) => s.isLoading);
  const fetchInventory = useInventoryStore((s) => s.fetchInventory);
  const fetchWishlist = useInventoryStore((s) => s.fetchWishlist);
  const session = useAuthStore((s) => s.session);
  const isAuthLoading = useAuthStore((s) => s.isLoading);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const giveItems = useTradeStore((s) => s.giveItems);
  const getItems = useTradeStore((s) => s.getItems);
  const recordView = useProfileStore((s) => s.recordView);
  const fetchProfile = useProfileStore((s) => s.fetchProfile);

  const {
    vaultView,
    displayInventory,
    top3Units,
    searchQuery,
    setSearchQuery,
    activeTierFilter,
    setActiveTierFilter,
    sortMode,
    setSortMode,
    collapsedTiers,
    setCollapsedTiers,
    isSelectMode,
    setIsSelectMode,
    selectedUnits,
    setSelectedUnits,
    inspectTarget,
    setInspectTarget,
    importText,
    setImportText,
    isImporting,
    confirmClear,
    setConfirmClear,
    isReadOnly,
    viewingUserId,
    viewingUsername,
    profile,
    metrics,
    vaultTotalValue,
    tierGroupedUnits,
    unownedSearchResults,
    parsedImportItems,
    handleTabSwitch,
    handleQtyChange,
    handleTogglePin,
    handleRemove,
    handleClearAction,
    handleCopyVault,
    handleSendToAnalyzer,
    handlePostAsAd,
    handleQuickTransfer,
    toggleSelectUnit,
    handleQuickAdd,
    executeMassImport,
    handleCloseVault,
    returnChannel,
    handleSwitchToProfile,
  } = useInventoryManager(ALL_UNITS);

  const openHistoryModal = useHistoryModalStore((s) => s.openModal);
  const [isImageLightboxOpen, setIsImageLightboxOpen] = useState(false);

  useEffect(() => {
    if (!inspectTarget) setIsImageLightboxOpen(false);
  }, [inspectTarget]);

  const [isOmniboxOpen, setIsOmniboxOpen] = useState(false);
  const [omniboxIndex, setOmniboxIndex] = useState(-1);
  const [isControlsCollapsed, setIsControlsCollapsed] = useState(false);
  const [breakdownModalOpen, setBreakdownModalOpen] = useState(false);
  const [crownTab, setCrownTab] = useState<"top" | "movers">("top");

  const vaultInsights = useMemo(() => {
    let lockedCount = 0;
    let lockedValue = 0;
    let unobCount = 0;
    let raritySum = 0;
    const tierMap = new Map<string, { value: number; count: number }>();
    const movers: typeof displayInventory = [];

    for (const item of displayInventory) {
      const val = getUnitConservativeValue(item.master) * item.quantity;
      if (item.is_pinned) {
        lockedCount += item.quantity;
        lockedValue += val;
      }
      const isUnob =
        (item.master.notice || "").toLowerCase().includes("unobtainable") ||
        item.master.obtainability === "UNOB";
      if (isUnob) unobCount += item.quantity;

      raritySum += (item.master.rarity || 0) * item.quantity;

      const t = getTier(item.master);
      const prev = tierMap.get(t) || { value: 0, count: 0 };
      tierMap.set(t, { value: prev.value + val, count: prev.count + item.quantity });

      if (item.master.status === "rising" || item.master.status === "dropping") {
        movers.push(item);
      }
    }

    const totalVal = metrics.estimatedValue > 0 ? metrics.estimatedValue : 1;
    const tierBreakdown = Array.from(tierMap.entries())
      .map(([tier, data]) => ({
        tier,
        value: data.value,
        count: data.count,
        pct: (data.value / totalVal) * 100,
        color: TIER_CONFIG[tier]?.badgeColor || "#5865F2",
      }))
      .sort((a, b) => b.value - a.value);

    movers.sort((a, b) => {
      if (a.master.status !== b.master.status) {
        return a.master.status === "rising" ? -1 : 1;
      }
      return (
        getUnitConservativeValue(b.master) * b.quantity -
        getUnitConservativeValue(a.master) * a.quantity
      );
    });

    const avgRarity =
      metrics.totalQuantity > 0 ? raritySum / metrics.totalQuantity : 0;
    const avgUnitValue =
      metrics.totalQuantity > 0
        ? Math.round(metrics.estimatedValue / metrics.totalQuantity)
        : 0;

    return {
      lockedCount,
      lockedValue,
      unobCount,
      avgRarity,
      avgUnitValue,
      tierBreakdown,
      movers,
    };
  }, [displayInventory, metrics.estimatedValue, metrics.totalQuantity]);

  const [viewedProfileData, setViewedProfileData] = useState<any>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const omniboxRef = useRef<HTMLDivElement>(null);
  const omniboxDropdownRef = useRef<HTMLDivElement>(null);
  useClickOutside(omniboxRef, omniboxDropdownRef, () => setIsOmniboxOpen(false));

  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const importInputRef = useRef<HTMLTextAreaElement>(null);
  const importDialogRef = useRef<HTMLDivElement>(null);
  const inspectDialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [manageOpen, setManageOpen] = useState(false);
  const manageRef = useRef<HTMLDivElement>(null);
  useClickOutside(manageRef, null, () => {
    setManageOpen(false);
    setConfirmClear(null);
  });

  // Fetch viewed profile data for insights
  useEffect(() => {
    if (viewingUserId && isReadOnly) {
      fetchProfile(viewingUserId).then((data) => {
        if (data) setViewedProfileData(data);
      });
    }
  }, [viewingUserId, isReadOnly, fetchProfile]);

  // Track vault views
  useEffect(() => {
    if (viewingUserId && isReadOnly) {
      void recordView(viewingUserId, "vault");
    }
  }, [viewingUserId, isReadOnly, recordView]);

  useEffect(() => {
    const activeDialog = importMenuOpen
      ? importDialogRef.current
      : inspectTarget
      ? inspectDialogRef.current
      : null;

    if (!activeDialog) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (importMenuOpen) setImportMenuOpen(false);
        else if (inspectTarget) setInspectTarget(null);
        return;
      }

      if (e.key === "Tab") {
        const focusables = activeDialog.querySelectorAll<HTMLElement>(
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
      window.removeEventListener("keydown", handleKeyDown);
      if (
        previousFocusRef.current &&
        typeof previousFocusRef.current.focus === "function"
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [importMenuOpen, inspectTarget, setInspectTarget]);

  const handleOmniboxKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOmniboxIndex((prev) =>
        Math.min(prev + 1, unownedSearchResults.length - 1)
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOmniboxIndex((prev) => Math.max(prev - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (omniboxIndex >= 0 && unownedSearchResults[omniboxIndex]) {
        handleQuickAdd(unownedSearchResults[omniboxIndex]);
        setIsOmniboxOpen(false);
      } else if (unownedSearchResults.length > 0) {
        handleQuickAdd(unownedSearchResults[0]);
        setIsOmniboxOpen(false);
      }
    } else if (e.key === "Escape") {
      setIsOmniboxOpen(false);
      searchInputRef.current?.blur();
    }
  };

  const ownerUserId = profile?.id || session?.user?.id;

  useEffect(() => {
    if (!isReadOnly && ownerUserId) {
      fetchInventory(ownerUserId, false);
      fetchWishlist(ownerUserId, false);
    }
  }, [isReadOnly, ownerUserId, fetchInventory, fetchWishlist]);

  const isVaultLoading =
    isInventoryLoading ||
    isAuthLoading ||
    isUnitsLoading ||
    Boolean(!isReadOnly && session?.user?.id && !profile);

  const showVaultSkeleton = useShowDelay(isVaultLoading);

  const totalFilteredUnits = useMemo(
    () =>
      Object.values(tierGroupedUnits).reduce((sum, arr) => sum + arr.length, 0),
    [tierGroupedUnits]
  );

  const activeFilterDescription = useMemo(() => {
    const parts: string[] = [];
    if (searchQuery.trim()) {
      parts.push(`search "${searchQuery.trim()}"`);
    }
    if (activeTierFilter !== "All") {
      parts.push(
        `tier "${activeTierFilter === "Pinned" ? "Locked" : activeTierFilter}"`
      );
    }
    return parts.join(" and ");
  }, [searchQuery, activeTierFilter]);

  if (!profile && !isReadOnly && !isVaultLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-background p-6">
        <div className="w-full max-w-md">
          <EmptyState
            icon={<GiChest className="w-6 h-6" />}
            title="Sign In to Open Your Vault"
            description="Connect your Discord account to track your unit collection, net worth, and wishlist targets across devices."
            action={{
              label: "Sign In with Discord",
              onClick: loginWithDiscord,
            }}
          />
        </div>
      </div>
    );
  }

  const goalProgress =
    metrics.estimatedValue > 0
      ? Math.min(100, (vaultTotalValue / metrics.estimatedValue) * 100)
      : 0;

  return (
    <div className="flex-1 flex flex-col overflow-hidden h-full select-none font-sans relative bg-background">
      {/* Read-Only Viewing Header Bar */}
      {isReadOnly && (
        <ViewingUserBar
          targetUserId={viewingUserId || ""}
          targetUsername={viewingUsername || "Trader"}
          activeTab="vault"
          returnChannel={returnChannel}
          onSwitchTab={(tab) => {
            if (tab === "profile") {
              handleSwitchToProfile();
            }
          }}
          onClose={handleCloseVault}
        />
      )}

      {/* Master Tabs + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2.5 bg-popover/85 backdrop-blur-sm border-b border-border shrink-0 z-30 relative">
        <div className="flex items-center gap-2 px-0.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              handleTabSwitch("owned");
            }}
            className={`game-skew px-3.5 sm:px-4 py-1.5 rounded-[3px] text-xs font-black italic uppercase tracking-wider transition-[transform,background-color,color,box-shadow] duration-150 focus-visible:outline-none cursor-pointer active:scale-95 border ${
              vaultView === "owned"
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "bg-input text-muted-foreground hover:text-foreground hover:bg-muted border-border"
            }`}
          >
            <span className="game-unskew flex items-center gap-1.5 leading-none">
              <span>{isReadOnly ? "Vault" : "My Vault"}</span>
              {vaultView === "owned" && metrics.totalQuantity > 0 && (
                <span className="px-1.5 py-0.5 rounded-[2px] bg-black/25 text-[10px] font-mono not-italic leading-none">
                  {metrics.totalQuantity}
                </span>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              handleTabSwitch("wishlist");
            }}
            className={`game-skew px-3.5 sm:px-4 py-1.5 rounded-[3px] text-xs font-black italic uppercase tracking-wider transition-[transform,background-color,color,box-shadow] duration-150 focus-visible:outline-none cursor-pointer active:scale-95 border ${
              vaultView === "wishlist"
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "bg-input/60 text-muted-foreground hover:text-foreground hover:bg-muted border-transparent hover:border-border"
            }`}
          >
            <span className="game-unskew flex items-center gap-1.5 leading-none">
              <span>Wishlist</span>
              {vaultView === "wishlist" && displayInventory.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-[2px] bg-black/25 text-[10px] font-mono not-italic leading-none">
                  {displayInventory.length}
                </span>
              )}
            </span>
          </button>
        </div>

        {/* Right Quick Utility Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {!isReadOnly && vaultView !== "wishlist" && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setIsSelectMode(!isSelectMode);
                setSelectedUnits(new Set());
              }}
              className={`game-skew flex items-center justify-center px-3 h-[30px] rounded-[3px] text-[11px] font-black italic uppercase tracking-wider transition-colors shrink-0 focus-visible:outline-none border cursor-pointer shadow-xs active:scale-95 ${
                isSelectMode
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-input text-foreground border-border hover:bg-muted"
              }`}
              title="Toggle Bulk Select Mode"
            >
              <span className="game-unskew flex items-center gap-1.5">
                <IconBulkSelect className="w-3.5 h-3.5" />
                <span className="hidden sm:inline leading-none">Bulk Select</span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyVault}
            className="w-[30px] h-[30px] shrink-0 bg-input hover:bg-muted text-muted-foreground hover:text-foreground rounded-[4px] flex items-center justify-center transition-colors focus-visible:outline-none border border-border cursor-pointer shadow-xs active:scale-95"
            title={`Copy ${vaultView === "wishlist" ? "Wishlist" : "Vault"} Summary`}
          >
            <IconCopy className="w-3.5 h-3.5" />
          </button>

          {!isReadOnly && vaultView !== "wishlist" && (
            <div className="relative shrink-0" ref={manageRef}>
              <button
                type="button"
                onClick={() => setManageOpen(!manageOpen)}
                className={`w-[30px] h-[30px] shrink-0 flex items-center justify-center rounded-[4px] transition-colors focus-visible:outline-none border cursor-pointer shadow-xs active:scale-95 ${
                  manageOpen || confirmClear
                    ? "bg-card text-foreground border-primary/50"
                    : "bg-input text-muted-foreground hover:text-foreground hover:bg-muted border-border"
                }`}
                title="Inventory Options"
              >
                <IconSettings className="w-3.5 h-3.5" />
              </button>

              {manageOpen && (
                <div className="absolute top-full right-0 mt-2 w-[260px] bg-popover border border-border shadow-2xl rounded-[6px] p-1.5 z-50 flex flex-col">
                  {confirmClear ? (
                    <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-[4px] flex flex-col gap-3">
                      <span className="text-[12.5px] text-foreground font-medium leading-snug">
                        Remove{" "}
                        {confirmClear === "unpinned" ? (
                          <span className="font-bold text-destructive">
                            {metrics.unpinnedCount} unlocked
                          </span>
                        ) : (
                          <span className="font-bold text-destructive">
                            all {metrics.uniqueCount}
                          </span>
                        )}{" "}
                        units? This cannot be undone.
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setConfirmClear(null)}
                          className="flex-1 px-3 py-2 bg-muted hover:bg-card rounded-[2px] text-[12px] font-bold text-foreground transition-colors focus-visible:outline-none cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleClearAction}
                          className="flex-1 px-3 py-2 bg-destructive hover:bg-destructive/90 rounded-[2px] text-[12px] font-bold text-white transition-colors focus-visible:outline-none cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          setImportMenuOpen(true);
                          setManageOpen(false);
                          setTimeout(
                            () => importInputRef.current?.focus(),
                            100
                          );
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-[4px] text-[12.5px] font-bold text-foreground hover:bg-muted transition-colors focus-visible:outline-none flex items-center justify-between cursor-pointer"
                      >
                        Import from Text{" "}
                        <GiFairyWand className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                      <div className="w-full h-px bg-border my-1" />
                      <button
                        onClick={() => {
                          if (metrics.unpinnedCount > 0)
                            setConfirmClear("unpinned");
                        }}
                        disabled={metrics.unpinnedCount === 0}
                        className="w-full text-left px-3 py-2.5 rounded-[4px] text-[12.5px] font-bold text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-none flex items-center justify-between cursor-pointer"
                      >
                        Clear Unlocked{" "}
                        <span className="text-muted-foreground font-mono font-bold text-[11px]">
                          {metrics.unpinnedCount}
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          if (metrics.uniqueCount > 0)
                            setConfirmClear("all");
                        }}
                        disabled={metrics.uniqueCount === 0}
                        className="w-full text-left px-3 py-2.5 rounded-[4px] text-[12.5px] font-bold text-destructive hover:bg-destructive/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-none flex items-center justify-between cursor-pointer"
                      >
                        Clear Entire Vault{" "}
                        <span className="text-destructive opacity-70 font-mono font-bold text-[11px]">
                          {metrics.uniqueCount}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setIsControlsCollapsed(!isControlsCollapsed);
            }}
            className="md:hidden flex items-center gap-1 px-2.5 h-[30px] rounded-[4px] bg-muted border border-border text-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer active:scale-95 shadow-xs"
          >
            <IconSliders className="w-3.5 h-3.5 shrink-0" />
            <span className="leading-none">
              {isControlsCollapsed ? "Filters" : "Hide"}
            </span>
            {isControlsCollapsed ? (
              <IconChevronDown className="w-3 h-3 shrink-0" />
            ) : (
              <IconChevronUp className="w-3 h-3 shrink-0" />
            )}
          </button>
        </div>
      </div>

      {/* Header Controls Bar (Collapsible on Mobile, Responsive 2-Group Layout) */}
      <div
        className={`flex-shrink-0 flex flex-col bg-card border-b border-border shadow-sm z-20 relative overflow-visible ${
          importMenuOpen ? "opacity-30 pointer-events-none" : ""
        }`}
      >
        <div
          className={`flex flex-col xl:flex-row xl:items-center justify-between px-3 sm:px-6 py-2.5 gap-2.5 transition-[max-height,opacity,padding] duration-300 min-w-0 ${
            isControlsCollapsed
              ? "max-h-0 opacity-0 overflow-hidden py-0 pointer-events-none md:max-h-none md:opacity-100 md:overflow-visible md:py-2.5 md:pointer-events-auto"
              : "max-h-none opacity-100 overflow-visible"
          }`}
        >
          {/* Filter Toggles Row */}
          <div className="flex gap-1.5 w-full xl:flex-1 overflow-x-auto hide-scrollbar items-center min-w-0 overscroll-x-contain touch-pan-x px-0.5 py-0.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveTierFilter("All");
              }}
              className={`game-skew flex-shrink-0 px-3 h-[30px] rounded-[3px] text-[11px] font-black italic uppercase tracking-wider transition-[transform,background-color,color,box-shadow] duration-150 focus-visible:outline-none cursor-pointer active:scale-95 flex items-center justify-center border ${
                activeTierFilter === "All"
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-input text-muted-foreground border-border hover:text-foreground hover:bg-muted"
              }`}
            >
              <span className="game-unskew leading-none">All</span>
            </button>
            {vaultView !== "wishlist" && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setActiveTierFilter("Pinned");
                }}
                className={`game-skew flex-shrink-0 flex items-center px-3 h-[30px] rounded-[3px] text-[11px] font-black italic uppercase tracking-wider transition-[transform,background-color,color,box-shadow] duration-150 focus-visible:outline-none cursor-pointer active:scale-95 justify-center border ${
                  activeTierFilter === "Pinned"
                    ? "bg-[#FAA61A] text-black border-[#FAA61A] shadow-sm"
                    : "bg-input text-muted-foreground border-border hover:text-foreground hover:bg-muted"
                }`}
              >
                <span className="game-unskew flex items-center gap-1.5">
                  <GiPadlock
                    className={`w-3 h-3 fill-current shrink-0 ${
                      activeTierFilter === "Pinned"
                        ? "text-black"
                        : "text-[#FAA61A]"
                    }`}
                  />{" "}
                  <span className="leading-none">Locked</span>
                </span>
              </button>
            )}
            {FILTERS.filter(
              (f) =>
                f !== "All" &&
                (f !== "New" || ALL_UNITS.some((u) => getTier(u) === "New"))
            ).map((f) => {
              const isActive = activeTierFilter === f;
              const pillColor = TIER_CONFIG[f]?.badgeColor || "var(--primary)";
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setActiveTierFilter(f);
                  }}
                  className={`game-skew flex-shrink-0 px-3 h-[30px] rounded-[3px] text-[11px] font-black italic uppercase tracking-wider transition-[transform,background-color,color,box-shadow] duration-150 focus-visible:outline-none cursor-pointer active:scale-95 flex items-center justify-center border ${
                    isActive
                      ? "text-white shadow-sm"
                      : "bg-input text-muted-foreground border-border hover:text-foreground hover:bg-muted"
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: pillColor,
                          borderColor: pillColor,
                          boxShadow: `0 2px 10px color-mix(in srgb, ${pillColor} 35%, transparent)`,
                        }
                      : undefined
                  }
                >
                  <span className={`game-unskew leading-none ${isActive ? "game-text-outline" : ""}`}>
                    {f}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Sort Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_205px] xl:flex xl:items-center gap-2 w-full xl:w-auto shrink-0 min-w-0">
            {/* Search Input */}
            <div
              className="relative w-full xl:w-[250px] min-w-0 flex items-center"
              ref={omniboxRef}
            >
              <div className="relative w-full">
                <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                <input
                  id="inventory-vault-search"
                  name="inventory_search"
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsOmniboxOpen(true);
                    setOmniboxIndex(-1);
                  }}
                  onFocus={() => setIsOmniboxOpen(true)}
                  onKeyDown={handleOmniboxKeyDown}
                  placeholder={
                    isReadOnly
                      ? `Search ${
                          vaultView === "wishlist" ? "wishlist" : "vault"
                        }...`
                      : vaultView === "wishlist"
                      ? "Search wishlist..."
                      : "Search units..."
                  }
                  className="w-full bg-input border border-border rounded-[4px] pl-9 pr-8 py-1 text-[13px] text-foreground outline-none placeholder-muted-foreground focus:border-foreground transition-colors h-[34px] sm:h-[32px]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setIsOmniboxOpen(false);
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-[2px] text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                    aria-label="Clear search"
                  >
                    <IconClose className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Omnibox Dropdown */}
              {!isReadOnly && isOmniboxOpen && searchQuery.trim() && (
                <div
                  id="omnibox-dropdown"
                  ref={omniboxDropdownRef}
                  role="listbox"
                  aria-label="Unit search results"
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="absolute top-full left-0 sm:left-0 sm:right-auto max-w-[calc(100vw-24px)] w-[min(380px,calc(100vw-24px))] sm:w-[380px] mt-1.5 max-h-[380px] overflow-y-auto custom-scrollbar bg-popover border border-border rounded-[8px] shadow-2xl z-[100] flex flex-col p-1.5 text-left"
                >
                  <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/50 mb-1 flex items-center justify-between shrink-0 select-none">
                    <span>
                      Quick Add to {vaultView === "wishlist" ? "Wishlist" : "Vault"}
                    </span>
                    <span className="text-[9px] font-mono opacity-70">
                      ↑↓ navigate · ↵ add
                    </span>
                  </div>

                  {unownedSearchResults.length === 0 ? (
                    <div className="px-3 py-6 text-center text-[12px] text-muted-foreground flex flex-col items-center gap-1.5 select-none">
                      <IconSearch className="w-5 h-5 opacity-40" />
                      <span>No units match "{searchQuery.trim()}"</span>
                    </div>
                  ) : (
                    unownedSearchResults.map((u, i) => {
                      const isSelected = i === omniboxIndex;
                      const ownedItem = displayInventory.find(
                        (item) => item.unit_id === u.id
                      );
                      const ownedQty = ownedItem ? ownedItem.quantity : 0;
                      const tier = getTier(u);
                      const tierColor =
                        TIER_CONFIG[tier]?.badgeColor || "#5865F2";
                      const unitVal = getUnitConservativeValue(u);

                      return (
                        <div
                          key={u.id}
                          role="option"
                          aria-selected={isSelected}
                          tabIndex={0}
                          onClick={() => {
                            void handleQuickAdd(u, false);
                            setIsOmniboxOpen(false);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              void handleQuickAdd(u, false);
                              setIsOmniboxOpen(false);
                            }
                          }}
                          onMouseEnter={() => setOmniboxIndex(i)}
                          className={`flex items-center gap-2.5 w-full p-2 rounded-[6px] transition-[background-color,color] duration-150 focus-visible:outline-none cursor-pointer text-left select-none ${
                            isSelected
                              ? "bg-muted text-foreground"
                              : "bg-transparent hover:bg-muted text-foreground"
                          }`}
                        >
                          <div className="w-8 h-8 rounded-[4px] bg-muted/70 flex items-center justify-center shrink-0 border border-border overflow-hidden relative">
                            {getProxyImage(u.id, u.imageUrl) ? (
                              <img
                                src={getProxyImage(u.id, u.imageUrl)!}
                                alt=""
                                width={32}
                                height={32}
                                className="w-full h-full object-cover"
                                onError={(e) => handleImageError(e, u.id)}
                              />
                            ) : (
                              <span
                                className="text-[8px] font-bold z-0"
                                style={getAvatarStyle(u.name)}
                              >
                                {getInitials(u.name)}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="text-[13px] font-bold truncate leading-tight">
                              {u.name}
                            </span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[11px] font-mono text-muted-foreground font-semibold tabular-nums">
                                {unitVal > 0 ? unitVal.toLocaleString() : "-"} Val
                              </span>
                              <span className="text-border text-[10px]">·</span>
                              <span
                                className="text-[10px] font-bold px-1.5 py-0.2 rounded-[3px] border shadow-xs"
                                style={{
                                  backgroundColor: tierColor,
                                  color: getContrastTextColor(tierColor),
                                  borderColor:
                                    getContrastTextColor(tierColor) === "#000000"
                                      ? "rgba(0, 0, 0, 0.25)"
                                      : "rgba(255, 255, 255, 0.2)",
                                }}
                              >
                                {tier}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 flex items-center pl-1">
                            {vaultView === "wishlist" ? (
                              ownedQty > 0 ? (
                                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-[4px] border border-emerald-500/20 select-none">
                                  Saved
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleQuickAdd(u, true);
                                  }}
                                  aria-label={`Add ${u.name} to Wishlist`}
                                  className="text-[11px] font-bold text-foreground bg-foreground/10 hover:bg-foreground hover:text-background px-2.5 py-1 rounded-[4px] transition-colors flex items-center gap-1 active:scale-95 cursor-pointer min-h-[28px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                  <IconPlus className="w-3 h-3" /> Wishlist
                                </button>
                              )
                            ) : ownedQty > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleQuickAdd(u, true);
                                }}
                                aria-label={`Add another ${u.name} (currently ${ownedQty})`}
                                className="text-[11px] font-bold text-foreground bg-muted hover:bg-foreground hover:text-background px-2 py-1 rounded-[4px] border border-border flex items-center gap-1 active:scale-95 transition-colors cursor-pointer min-h-[28px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                <span className="text-[10px] font-mono opacity-80 tabular-nums">
                                  {ownedQty}x
                                </span>
                                <IconPlus className="w-3 h-3" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleQuickAdd(u, true);
                                }}
                                aria-label={`Add ${u.name} to Vault`}
                                className="text-[11px] font-bold text-background bg-foreground hover:opacity-90 px-2.5 py-1 rounded-[4px] transition-opacity flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer min-h-[28px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              >
                                <IconPlus className="w-3 h-3" /> Add
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Sort Dropdown */}
            <div className="w-full sm:w-[205px] shrink-0">
              <CustomDropdown
                icon={IconArrowUpDown}
                value={sortMode}
                options={SORT_OPTIONS}
                onChange={setSortMode}
                defaultLabel="Sort By"
                className="w-full"
              />
            </div>
          </div>
        </div>
      </div>

      <div
        className={`flex-1 overflow-y-auto custom-scrollbar relative z-0 transition-opacity duration-150 ${
          importMenuOpen ? "opacity-30 pointer-events-none" : ""
        }`}
      >
        <div className="p-3 sm:p-6 md:p-8 pb-32">
          {isVaultLoading ? (
            showVaultSkeleton ? (
              <InventoryVaultSkeleton />
            ) : null
          ) : displayInventory.length === 0 ? (
            <div className="py-12 max-w-lg mx-auto">
              {searchQuery.trim() ? (
                <EmptyState
                  icon={<IconSearch className="w-5 h-5" />}
                  title="No Matching Units Found"
                  description={`No units in this ${
                    vaultView === "wishlist" ? "wishlist" : "vault"
                  } match "${searchQuery.trim()}".`}
                  action={{
                    label: "Clear Search",
                    onClick: () => setSearchQuery(""),
                  }}
                />
              ) : vaultView === "wishlist" ? (
                <EmptyState
                  icon={<GiHeartInside className="w-6 h-6" />}
                  title={
                    isReadOnly
                      ? `${viewingUsername || "Trader"}'s Wishlist Is Empty`
                      : "Your Wishlist Is Empty"
                  }
                  description={
                    isReadOnly
                      ? "This trader has not added any target units to their wishlist yet."
                      : "Search for units using the bar above to set your trading targets and track your goal progress automatically."
                  }
                  action={
                    !isReadOnly
                      ? {
                          label: "Search Units to Add",
                          onClick: () => searchInputRef.current?.focus(),
                        }
                      : undefined
                  }
                />
              ) : metrics.uniqueCount === 0 ? (
                <EmptyState
                  icon={<GiChest className="w-6 h-6" />}
                  title={
                    isReadOnly
                      ? `${viewingUsername || "Trader"}'s Vault Is Empty`
                      : "Your Vault Is Empty"
                  }
                  description={
                    isReadOnly
                      ? "This trader has not added any units to their collection yet."
                      : "Search for your first unit to start tracking your net worth, or import your entire list from text at once."
                  }
                  action={
                    !isReadOnly
                      ? {
                          label: "Search Units to Add",
                          onClick: () => searchInputRef.current?.focus(),
                        }
                      : undefined
                  }
                  secondaryAction={
                    !isReadOnly
                      ? {
                          label: "Import from Text...",
                          variant: "outline",
                          onClick: () => {
                            setImportMenuOpen(true);
                            setTimeout(
                              () => importInputRef.current?.focus(),
                              100
                            );
                          },
                        }
                      : undefined
                  }
                />
              ) : null}
            </div>
          ) : (
            <>
              {/* Vault Insights Dashboard */}
              {!isReadOnly && viewedProfileData?.vault_view_count > 0 && (
                <div className="bg-card border border-border rounded-[8px] p-4 flex flex-col gap-3 mb-8 shadow-sm">
                  <div className="flex items-center gap-2 border-b border-border pb-2.5">
                    <GiEyeTarget className="w-4 h-4 text-primary" />
                    <h3 className="text-[13px] font-bold text-foreground uppercase tracking-wider">
                      Vault Insights
                    </h3>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <p className="text-[13px] text-foreground">
                        Your Vault was inspected <strong className="font-bold">{viewedProfileData.vault_view_count.toLocaleString()}</strong> times this week.
                      </p>
                      <p className="text-[12px] text-muted-foreground leading-relaxed">
                        People are looking at your units. Consider posting a Trade Ad for them to capitalize on this interest.
                      </p>
                    </div>

                    {viewedProfileData.vault_view_stats && Object.keys(viewedProfileData.vault_view_stats).length > 0 && (
                      <div className="bg-popover rounded-[6px] border border-border p-3 flex flex-col gap-1 min-w-[220px] shrink-0">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
                          Most Inspected Units
                        </span>
                        {Object.entries(viewedProfileData.vault_view_stats)
                          .sort(([, a]: any, [, b]: any) => b - a)
                          .slice(0, 3)
                          .map(([unitId, count]: any) => {
                            const master = ALL_UNITS.find(u => u.id === unitId);
                            if (!master) return null;
                            return (
                              <div key={unitId} className="flex items-center justify-between text-[11px] py-1.5 border-t border-border/50 first:border-0">
                                <div className="flex items-center gap-2">
                                  <div className="w-5 h-5 rounded-[2px] overflow-hidden bg-muted border border-border relative shrink-0">
                                    <UnitAvatar unitId={master.id} unitName={master.name} imageUrl={master.imageUrl} />
                                  </div>
                                  <span className="text-foreground font-bold truncate max-w-[120px]">{master.name}</span>
                                </div>
                                <span className="text-primary font-mono font-bold">{count} views</span>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Portfolio Dashboard */}
              {!searchQuery &&
                activeTierFilter === "All" &&
                (vaultView === "wishlist" ? (
                  <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 mb-8">
                    <div className="bg-card border border-border rounded-[8px] p-5 sm:p-6 flex flex-col justify-center relative shadow-sm">
                      <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-4">
                        {isReadOnly && viewingUsername
                          ? `${viewingUsername}'s Wishlist Progress`
                          : "Wishlist Goal Progress"}
                      </h3>
                      <div className="flex justify-between items-end mb-3">
                        <div className="flex flex-col">
                          <span className="text-[28px] md:text-[36px] font-black text-foreground font-mono leading-none">
                            {vaultTotalValue.toLocaleString()}{" "}
                            <span className="text-muted-foreground text-[16px] md:text-[20px]">
                              / {metrics.estimatedValue.toLocaleString()}
                            </span>
                          </span>
                          <span className="text-[12px] text-muted-foreground mt-2 font-medium">
                            Vault Net Worth vs Wishlist Target Value
                          </span>
                        </div>
                        <span className="text-[24px] font-black text-foreground">
                          {goalProgress.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full h-3 bg-muted rounded-[2px] overflow-hidden border border-border">
                        <div
                          className="h-full bg-foreground transition-[width] duration-1000 ease-out"
                          style={{ width: `${goalProgress}%` }}
                        />
                      </div>
                    </div>
                    <div className="bg-card border border-border rounded-[8px] p-5 sm:p-6 flex flex-col shadow-sm">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-4">
                        Most Expensive Targets
                      </span>
                      <div className="flex flex-col gap-3 flex-1 justify-center">
                        {top3Units.map((item, idx) => {
                          const proxyUrl = getProxyImage(
                            item.master.id,
                            item.master.imageUrl
                          );
                          const unitVal = getUnitConservativeValue(item.master);
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between p-3 rounded-[4px] bg-muted border border-border"
                            >
                              <div className="flex items-center gap-3 min-w-0 pr-2">
                                <span className="font-mono font-black text-[12px] text-muted-foreground w-6 text-center shrink-0 py-0.5">
                                  #{idx + 1}
                                </span>
                                <div className="w-8 h-8 rounded-[2px] bg-popover border border-border overflow-hidden shrink-0 flex items-center justify-center relative">
                                  <span
                                    className="text-[9px] font-bold text-white z-0"
                                    style={getAvatarStyle(item.master.name)}
                                  >
                                    {getInitials(item.master.name)}
                                  </span>
                                  {proxyUrl && (
                                    <img
                                      src={proxyUrl}
                                      alt={item.master.name}
                                      className="absolute inset-0 w-full h-full object-cover z-10"
                                      style={{ objectPosition: "center 15%" }}
                                      onError={(e) =>
                                        handleImageError(e, item.master.id)
                                      }
                                    />
                                  )}
                                </div>
                                <span className="text-[13px] font-bold text-foreground truncate leading-tight">
                                  {item.master.name}
                                </span>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-[13px] font-mono font-bold text-foreground">
                                  {unitVal.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4 mb-6">
                    {/* Left Panel: Net Worth & Breakdown */}
                    <div className="flex flex-col">
                      <div className="flex items-center justify-between mb-[-1px] px-1">
                        <div className="game-skew bg-primary px-3.5 py-1 rounded-t-[2px] shadow-xs">
                          <span className="game-unskew block text-[10px] font-black italic uppercase tracking-widest text-primary-foreground leading-none">
                            {isReadOnly && viewingUsername
                              ? `${viewingUsername}'s Vault`
                              : "My Vault"}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-muted-foreground pb-1">
                          {metrics.totalQuantity} units · {metrics.uniqueCount} unique
                        </span>
                      </div>

                      <div className="game-chamfer bg-card border-2 border-border overflow-hidden shadow-md relative p-4 sm:p-5 flex flex-col justify-between gap-4 flex-1">
                        {/* Top Accent Stripe */}
                        <div className="absolute top-0 left-0 right-0 h-[2px] bg-primary/70 pointer-events-none z-10" />

                        {/* Subtle halftone backdrop behind hero */}
                        <div className="game-halftone pointer-events-none absolute top-0 left-0 right-0 h-28 opacity-40" />

                        {/* Hero Net Worth Row */}
                        <div className="relative z-10 flex items-start justify-between gap-3 flex-wrap">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-black italic uppercase tracking-widest text-muted-foreground">
                                Net Worth
                              </span>
                              {metrics.marketMomentum.net > 0 ? (
                                <span className="game-skew bg-[#34a853] text-white flex items-center px-2 py-0.5 rounded-[2px] font-mono font-bold text-[9px] uppercase select-none">
                                  <span className="game-unskew flex items-center gap-1 leading-none">
                                    <IconTrendingUp className="w-2.5 h-2.5 shrink-0" />
                                    +{metrics.marketMomentum.net} Rising
                                  </span>
                                </span>
                              ) : metrics.marketMomentum.net < 0 ? (
                                <span className="game-skew bg-[#ff0000] text-white flex items-center px-2 py-0.5 rounded-[2px] font-mono font-bold text-[9px] uppercase select-none">
                                  <span className="game-unskew flex items-center gap-1 leading-none">
                                    <IconTrendingDown className="w-2.5 h-2.5 shrink-0" />
                                    {Math.abs(metrics.marketMomentum.net)} Dropping
                                  </span>
                                </span>
                              ) : (
                                <span className="game-skew bg-[#ffe599] text-white px-2 py-0.5 rounded-[2px] uppercase font-mono font-bold text-[9px] select-none">
                                  <span className="game-unskew block leading-none game-text-outline">Stable</span>
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => setBreakdownModalOpen(true)}
                              className="text-left group cursor-pointer focus-visible:outline-none"
                              title="Open Wealth Distribution"
                            >
                              <h2 className="text-[36px] sm:text-[44px] font-black italic text-foreground tracking-tight leading-none font-mono group-hover:text-primary transition-all duration-200 group-hover:translate-x-0.5">
                                {metrics.estimatedValue.toLocaleString()}
                              </h2>
                            </button>
                            <div className="mt-1 text-[11px] font-mono text-muted-foreground">
                              Avg{" "}
                              <span className="text-foreground font-bold">
                                {vaultInsights.avgUnitValue.toLocaleString()}
                              </span>
                              /unit
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setBreakdownModalOpen(true);
                            }}
                            className="game-skew game-sheen px-3.5 py-2 rounded-[2px] bg-primary text-primary-foreground text-[10px] font-black italic uppercase tracking-wider transition-transform duration-150 cursor-pointer active:scale-95 hover:-translate-y-0.5 shadow-sm"
                          >
                            <span className="game-unskew flex items-center gap-1.5 leading-none">
                              <IconBarChart className="w-3.5 h-3.5" />
                              Breakdown
                            </span>
                          </button>
                        </div>

                        {/* Horizontal 4-Stat Strip */}
                        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 border-y-2 border-border/60 py-3 gap-3">
                          <div className="sm:pr-3 flex flex-col transition-transform duration-150 hover:-translate-y-0.5">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                              Liquid
                            </span>
                            <span className="text-[14px] font-black text-foreground font-mono mt-0.5 leading-tight">
                              {metrics.liquidValue.toLocaleString()}
                            </span>
                          </div>

                          <div className="sm:px-3 flex flex-col transition-transform duration-150 hover:-translate-y-0.5">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                              Unobtainable
                            </span>
                            <span className="text-[14px] font-black text-foreground font-mono mt-0.5 leading-tight">
                              {metrics.unobPercentage.toFixed(0)}%
                              <span className="text-[10px] font-normal text-muted-foreground ml-1">
                                ({vaultInsights.unobCount})
                              </span>
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setActiveTierFilter("Pinned");
                            }}
                            className="text-left sm:px-3 flex flex-col group cursor-pointer transition-transform duration-150 hover:-translate-y-0.5"
                            title="Filter locked units"
                          >
                            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground group-hover:text-[#FAA61A] transition-colors flex items-center gap-1">
                              <GiPadlock className="w-2.5 h-2.5 text-[#FAA61A]" />
                              Locked
                            </span>
                            <span className="text-[14px] font-black text-foreground font-mono mt-0.5 leading-tight group-hover:text-[#FAA61A] transition-colors">
                              {vaultInsights.lockedValue.toLocaleString()}
                              <span className="text-[10px] font-normal text-muted-foreground ml-1">
                                ({vaultInsights.lockedCount})
                              </span>
                            </span>
                          </button>

                          <div className="sm:pl-3 flex flex-col transition-transform duration-150 hover:-translate-y-0.5">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                              Avg Rarity
                            </span>
                            <span className="text-[14px] font-black text-foreground font-mono mt-0.5 leading-tight">
                              {vaultInsights.avgRarity.toFixed(1)}
                              <span className="text-[10px] font-normal text-muted-foreground">
                                /20
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* Angled Tier & Demand Bars */}
                        <div className="relative z-10 flex flex-col gap-3">
                          {vaultInsights.tierBreakdown.length > 0 && (
                            <div className="flex flex-col gap-1.5">
                              <div className="w-full h-2.5 -skew-x-12 bg-muted overflow-hidden flex gap-[2px] px-[1px]">
                                {vaultInsights.tierBreakdown.map((t) => (
                                  <div
                                    key={t.tier}
                                    className="h-full transition-[width,filter,transform] duration-300 cursor-pointer hover:brightness-125"
                                    style={{
                                      width: `${Math.max(t.pct, 2)}%`,
                                      backgroundColor: t.color,
                                    }}
                                    title={`${t.tier}: ${t.value.toLocaleString()} (${t.pct.toFixed(1)}%)`}
                                    onClick={() => {
                                      triggerHaptic("light");
                                      setActiveTierFilter(
                                        (activeTierFilter === t.tier
                                          ? "All"
                                          : t.tier) as Parameters<typeof setActiveTierFilter>[0]
                                      );
                                    }}
                                  />
                                ))}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono">
                                {vaultInsights.tierBreakdown.slice(0, 5).map((t) => (
                                  <button
                                    key={t.tier}
                                    type="button"
                                    onClick={() => {
                                      triggerHaptic("light");
                                      setActiveTierFilter(
                                        (activeTierFilter === t.tier
                                          ? "All"
                                          : t.tier) as Parameters<typeof setActiveTierFilter>[0]
                                      );
                                    }}
                                    className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer group"
                                  >
                                    <span
                                      className="w-2 h-2 -skew-x-12 shrink-0 transition-transform group-hover:scale-125"
                                      style={{ backgroundColor: t.color }}
                                    />
                                    <span className="font-bold text-foreground">
                                      {t.tier}
                                    </span>
                                    <span>{t.pct.toFixed(0)}%</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-col gap-1.5">
                            <div className="w-full h-1.5 -skew-x-12 bg-muted overflow-hidden flex gap-[2px]">
                              <div
                                className="h-full bg-[#4DB6AC] transition-[width] duration-500"
                                style={{ width: `${metrics.highPct}%` }}
                                title={`High Demand: ${metrics.highPct.toFixed(0)}%`}
                              />
                              <div
                                className="h-full bg-foreground/75 transition-[width] duration-500"
                                style={{ width: `${metrics.avgPct}%` }}
                                title={`Average Demand: ${metrics.avgPct.toFixed(0)}%`}
                              />
                              <div
                                className="h-full bg-destructive transition-[width] duration-500"
                                style={{ width: `${metrics.lowPct}%` }}
                                title={`Low Demand: ${metrics.lowPct.toFixed(0)}%`}
                              />
                            </div>
                            <div className="flex justify-between items-center text-[10px] font-mono text-muted-foreground">
                              <span>Demand</span>
                              <div className="flex items-center gap-3">
                                <span className="flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 -skew-x-12 bg-[#4DB6AC]" />
                                  High {metrics.highPct.toFixed(0)}%
                                </span>
                                <span className="flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 -skew-x-12 bg-foreground/75" />
                                  Avg {metrics.avgPct.toFixed(0)}%
                                </span>
                                <span className="flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 -skew-x-12 bg-destructive" />
                                  Low {metrics.lowPct.toFixed(0)}%
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Panel: Crown Assets & Market Movers */}
                    <div className="flex flex-col">
                      <div className="flex items-center justify-between mb-[-1px] px-1">
                        <div className="game-skew bg-popover border border-b-0 border-border px-3.5 py-1 rounded-t-[2px]">
                          <span className="game-unskew block text-[10px] font-black italic uppercase tracking-widest text-foreground leading-none">
                            {crownTab === "top" ? "Top Units" : "Movers"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 pb-1">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setCrownTab("top");
                            }}
                            className={`game-skew px-2.5 py-1 rounded-[2px] text-[10px] font-black italic uppercase tracking-wider transition-colors cursor-pointer border ${
                              crownTab === "top"
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-input text-muted-foreground border-border hover:text-foreground"
                            }`}
                          >
                            <span className="game-unskew block leading-none">Top 3</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setCrownTab("movers");
                            }}
                            className={`game-skew px-2.5 py-1 rounded-[2px] text-[10px] font-black italic uppercase tracking-wider transition-colors cursor-pointer border ${
                              crownTab === "movers"
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-input text-muted-foreground border-border hover:text-foreground"
                            }`}
                          >
                            <span className="game-unskew block leading-none">
                              Movers ({vaultInsights.movers.length})
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="game-chamfer bg-card border-2 border-border overflow-hidden shadow-md relative flex-1 flex flex-col justify-center">
                        <div className="absolute top-0 left-0 right-0 h-[2px] bg-border pointer-events-none z-10" />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none select-none absolute right-4 top-1/2 -translate-y-1/2 opacity-[0.15] -rotate-12 z-0"
                          style={{
                            color: top3Units[0]
                              ? TIER_CONFIG[getTier(top3Units[0].master)]?.badgeColor || "var(--primary)"
                              : "var(--primary)",
                          }}
                        >
                          <BrandLogo className="w-40 h-40" />
                        </div>

                        <div
                          key={crownTab}
                          className="relative z-10 p-2 flex flex-col justify-center gap-1 flex-1"
                        >
                          {crownTab === "top" ? (
                            top3Units.map((item, idx) => {
                              const proxyUrl = getProxyImage(
                                item.master.id,
                                item.master.imageUrl
                              );
                              const unitVal =
                                getUnitConservativeValue(item.master) *
                                item.quantity;
                              const share =
                                metrics.estimatedValue > 0
                                  ? (unitVal / metrics.estimatedValue) * 100
                                  : 0;
                              const tier = getTier(item.master);
                              const tierColor =
                                TIER_CONFIG[tier]?.badgeColor || "#5865F2";

                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic("light");
                                    setInspectTarget({ item, master: item.master });
                                  }}
                                  style={{ animationDelay: `${idx * 55}ms` }}
                                  className="game-stagger-in game-sheen w-full text-left flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-muted/45 transition-all duration-200 cursor-pointer group relative"
                                >
                                  <span
                                    className="absolute left-0 top-2 bottom-2 w-[3px] opacity-60 group-hover:opacity-100 group-hover:w-[4px] transition-all"
                                    style={{ backgroundColor: tierColor }}
                                  />
                                  <div className="flex items-center gap-3 min-w-0 transition-transform duration-200 group-hover:translate-x-1">
                                    <div className="game-chamfer-sm w-10 h-10 bg-popover border border-border overflow-hidden shrink-0 flex items-center justify-center relative">
                                      <span
                                        className="text-[9px] font-bold text-white z-0"
                                        style={getAvatarStyle(item.master.name)}
                                      >
                                        {getInitials(item.master.name)}
                                      </span>
                                      {proxyUrl && (
                                        <img
                                          src={proxyUrl}
                                          alt={item.master.name}
                                          className="absolute inset-0 w-full h-full object-cover z-10 group-hover:scale-110 transition-transform duration-300"
                                          style={{ objectPosition: "center 15%" }}
                                          onError={(e) =>
                                            handleImageError(e, item.master.id)
                                          }
                                        />
                                      )}
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-[13px] font-black italic uppercase text-foreground truncate leading-tight group-hover:text-primary transition-colors">
                                          {item.master.name}
                                        </span>
                                        {item.quantity > 1 && (
                                          <span className="text-[10px] font-mono font-black text-primary shrink-0">
                                            ×{item.quantity}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-mono text-muted-foreground">
                                        <span
                                          className="font-bold"
                                          style={{ color: tierColor }}
                                        >
                                          {tier}
                                        </span>
                                        <span>·</span>
                                        <span>{share.toFixed(1)}% share</span>
                                      </div>
                                    </div>
                                  </div>

                                  <span className="text-[14px] font-mono font-black text-foreground shrink-0">
                                    {unitVal.toLocaleString()}
                                  </span>
                                </button>
                              );
                            })
                          ) : vaultInsights.movers.length === 0 ? (
                            <div className="py-8 px-4 text-center flex flex-col items-center gap-1 text-muted-foreground">
                              <span className="text-[12px] font-black italic uppercase text-foreground">
                                All Units Stable
                              </span>
                              <span className="text-[11px]">
                                No rising or dropping units in this vault.
                              </span>
                            </div>
                          ) : (
                            vaultInsights.movers.slice(0, 3).map((item, idx) => {
                              const unitVal =
                                getUnitConservativeValue(item.master) *
                                item.quantity;
                              const isRising = item.master.status === "rising";
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic("light");
                                    setInspectTarget({ item, master: item.master });
                                  }}
                                  style={{ animationDelay: `${idx * 55}ms` }}
                                  className="game-stagger-in game-sheen w-full text-left flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-muted/45 transition-all duration-200 cursor-pointer group"
                                >
                                  <div className="flex items-center gap-3 min-w-0 transition-transform duration-200 group-hover:translate-x-1">
                                    <div className="game-chamfer-sm w-10 h-10 border border-border shrink-0 relative overflow-hidden bg-popover">
                                      <UnitAvatar
                                        unitId={item.master.id}
                                        unitName={item.master.name}
                                        imageUrl={item.master.imageUrl}
                                      />
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                      <span className="text-[13px] font-black italic uppercase text-foreground truncate leading-tight group-hover:text-primary transition-colors">
                                        {item.master.name}
                                      </span>
                                      <span
                                        className={`text-[10px] font-mono font-bold uppercase flex items-center gap-1 mt-0.5 ${
                                          isRising
                                            ? "text-[#34a853]"
                                            : "text-destructive"
                                        }`}
                                      >
                                        {isRising ? (
                                          <IconTrendingUp className="w-3 h-3" />
                                        ) : (
                                          <IconTrendingDown className="w-3 h-3" />
                                        )}
                                        {item.master.status}
                                      </span>
                                    </div>
                                  </div>
                                  <span className="text-[14px] font-mono font-black text-foreground shrink-0">
                                    {unitVal.toLocaleString()}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

              {/* Unit Cards Grid with Sticky Tier Headers */}
              {totalFilteredUnits === 0 ? (
                <div className="py-12 max-w-lg mx-auto">
                  <EmptyState
                    icon={<IconSearch className="w-5 h-5" />}
                    title="No Units Match Your Active Filters"
                    description={
                      activeFilterDescription
                        ? `No units in your ${
                            vaultView === "wishlist" ? "wishlist" : "vault"
                          } match ${activeFilterDescription}.`
                        : `No units match the current filter selection.`
                    }
                    action={{
                      label: "Clear Filters",
                      onClick: () => {
                        setSearchQuery("");
                        setActiveTierFilter("All");
                      },
                    }}
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-10">
                  {TIER_ORDER.map((tier) => {
                    const tierItems = tierGroupedUnits[tier] || [];
                    if (tierItems.length === 0) return null;
                    const isCollapsed = collapsedTiers[tier];
                    const tierCfg = TIER_CONFIG[tier] || {
                      badgeColor: "#5865F2",
                      label: tier,
                    };

                    const totalInTier = ALL_UNITS.filter(
                      (u) => getTier(u) === tier
                    ).length;
                    const uniqueCollected = new Set(
                      tierItems.map((i) => i.unit_id)
                    ).size;
                    const progressPct =
                      totalInTier > 0 ? (uniqueCollected / totalInTier) * 100 : 0;

                    return (
                      <div key={tier} className="flex flex-col relative">
                        {/* Sticky Tier Header */}
                        <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm pt-4 pb-2.5 -mx-3 px-3 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8 border-b border-border/60">
                          <div className="flex items-center gap-3 flex-wrap">
                            <div
                              className="w-[4px] h-[20px] rounded-full shrink-0"
                              style={{ backgroundColor: tierCfg.badgeColor }}
                            />
                            <h3 className="text-[17px] font-black italic uppercase tracking-wider text-foreground leading-none">
                              {tierCfg.label}
                            </h3>
                            <span className="game-skew bg-muted px-2.5 py-0.5 rounded-[3px] border border-border ml-0.5">
                              <span className="game-unskew block text-[11px] font-black italic font-mono text-muted-foreground tabular-nums">
                                {tierItems.reduce((s, i) => s + i.quantity, 0)} Units
                              </span>
                            </span>

                            {vaultView !== "wishlist" && (
                              <div className="hidden md:flex items-center gap-3 ml-4">
                                <span className="text-[11px] font-mono font-bold text-muted-foreground tabular-nums">
                                  {uniqueCollected} / {totalInTier} Collected
                                </span>
                                <div className="w-24 h-2 bg-muted rounded-[2px] overflow-hidden border border-border">
                                  <div
                                    className="h-full"
                                    style={{
                                      width: `${progressPct}%`,
                                      backgroundColor: tierCfg.badgeColor,
                                    }}
                                  />
                                </div>
                              </div>
                            )}

                            <div className="flex-1" />
                            <button
                              onClick={() =>
                                setCollapsedTiers((prev) => ({
                                  ...prev,
                                  [tier]: !prev[tier],
                                }))
                              }
                              aria-label={isCollapsed ? "Expand tier" : "Collapse tier"}
                              className="p-1.5 rounded-[4px] hover:bg-muted text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none cursor-pointer bg-card border border-border"
                            >
                              <IconChevronDown
                                className={`w-5 h-5 transition-transform duration-200 ${
                                  isCollapsed ? "-rotate-90" : ""
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        {/* Grid Content */}
                        {!isCollapsed && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6 pt-4">
                            {tierItems.map((item, idx) => {
                              const stagedGive =
                                giveItems.find((g) => g.id === item.unit_id)
                                  ?.qty || 0;
                              const stagedGet =
                                getItems.find((g) => g.id === item.unit_id)
                                  ?.qty || 0;

                              return (
                                <TradingCardSlot
                                  key={`${item.unit_id}-${idx}`}
                                  item={item}
                                  master={item.master}
                                  onInspect={(it, mst) =>
                                    setInspectTarget({ item: it, master: mst })
                                  }
                                  isSelectMode={isSelectMode}
                                  isSelected={selectedUnits.has(item.id)}
                                  toggleSelect={toggleSelectUnit}
                                  stagedGiveQty={stagedGive}
                                  stagedGetQty={stagedGet}
                                  onQtyChange={handleQtyChange}
                                  isReadOnly={isReadOnly}
                                  isWishlist={vaultView === "wishlist"}
                                  onQuickTransfer={handleQuickTransfer}
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Persistent Action Dock for Selection Mode */}
      {isSelectMode && selectedUnits.size > 0 && (
        <BulkSelectionDock
          selectedCount={selectedUnits.size}
          onClearSelection={() => {
            setIsSelectMode(false);
            setSelectedUnits(new Set());
          }}
          onPostAsAd={handlePostAsAd}
          onSendToGive={() => handleSendToAnalyzer("give")}
          onSendToGet={() => handleSendToAnalyzer("get")}
        />
      )}

      {/* Mass Import Modal */}
      {importMenuOpen && !isReadOnly && (
        <div className="absolute inset-0 z-[100000] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-background"
            onClick={() => setImportMenuOpen(false)}
          />
          <div
            ref={importDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Mass Import Inventory"
            className="bg-popover border border-border rounded-[8px] w-full max-w-lg shadow-[0_20px_60px_rgba(0,0,0,0.8)] relative z-10 flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-card">
              <div className="flex items-center gap-2 text-foreground">
                <IconUploadCloud className="w-5 h-5 text-foreground" />
                <h3 className="text-[15px] font-bold tracking-tight">
                  Mass Import
                </h3>
              </div>
              <button
                onClick={() => setImportMenuOpen(false)}
                aria-label="Close Mass Import modal"
                className="text-muted-foreground hover:text-foreground p-1 focus-visible:outline-none cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              <p className="text-[13px] text-muted-foreground leading-relaxed">
                Paste your inventory text below. The parser automatically
                detects unit names and quantities (e.g.{" "}
                <strong className="text-foreground">
                  "3x Koku Drip, 1 Death"
                </strong>
                ).
              </p>

              <textarea
                ref={importInputRef}
                id="inventory-mass-import-textarea"
                name="inventory_import_text"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    (e.metaKey || e.ctrlKey) &&
                    e.key === "Enter" &&
                    parsedImportItems.length > 0 &&
                    !isImporting
                  ) {
                    e.preventDefault();
                    void executeMassImport();
                  }
                }}
                placeholder="Paste items here..."
                aria-label="Inventory text to import"
                className="w-full h-[120px] bg-input border border-border rounded-[4px] p-3 text-base sm:text-[13px] text-foreground outline-none focus:border-foreground resize-none custom-scrollbar"
              />

              <div className="min-h-[60px] bg-muted rounded-[4px] p-3 border border-border flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    Live Parser Output
                  </span>
                  <span className="text-[12px] font-mono font-bold text-foreground tabular-nums">
                    {parsedImportItems.length} Found
                  </span>
                </div>
                {parsedImportItems.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {parsedImportItems.map((item, i) => (
                      <span
                        key={i}
                        className="text-[10px] font-bold bg-card text-foreground border border-border px-2 py-0.5 rounded-[2px] truncate max-w-[120px]"
                      >
                        x{item.qty} {item.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] text-muted-foreground italic mt-1">
                    Waiting for valid input...
                  </span>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-border bg-card flex justify-end gap-2">
              <button
                onClick={() => setImportMenuOpen(false)}
                className="px-4 py-2 rounded-[4px] text-[12px] font-bold text-foreground hover:bg-muted border border-transparent focus-visible:outline-none cursor-pointer"
              >
                Cancel
              </button>
              <AsyncButton
                onClick={executeMassImport}
                isLoading={isImporting}
                loadingAnnouncement="Importing..."
                disabled={parsedImportItems.length === 0 || isImporting}
                className="px-5 py-2 rounded-[4px] text-[12px] font-bold text-background bg-foreground hover:bg-foreground/90 disabled:bg-muted disabled:text-muted-foreground shadow-sm flex items-center gap-2 focus-visible:outline-none cursor-pointer"
              >
                <IconCheck className="w-3.5 h-3.5" /> Import Items
              </AsyncButton>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Modal */}
      {inspectTarget && (() => {
        const inspectTier = getTier(inspectTarget.master);
        const inspectTierColor =
          TIER_CONFIG[inspectTier]?.badgeColor || "var(--primary)";
        const inspectStatusCfg = inspectTarget.master.status
          ? GRID_STATUS_CFG[
              inspectTarget.master.status as keyof typeof GRID_STATUS_CFG
            ]
          : undefined;
        const inspectValLabel =
          inspectTarget.master.valueDisplay ||
          (typeof inspectTarget.master.value === "number"
            ? inspectTarget.master.value.toLocaleString()
            : String(inspectTarget.master.value));
        const inspectProxyUrl = getProxyImage(
          inspectTarget.master.id,
          inspectTarget.master.imageUrl
        );

        return (
          <div className="fixed inset-0 z-[100000] flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4 animate-fade-in">
            <div
              className="absolute inset-0 bg-black/85"
              onClick={() => setInspectTarget(null)}
            />
            <div
              ref={inspectDialogRef}
              role="dialog"
              aria-modal="true"
              aria-label={`Inspect ${inspectTarget.master.name}`}
              className="relative w-full md:max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar bg-card rounded-t-[10px] md:rounded-[10px] shadow-[0_24px_80px_rgba(0,0,0,0.85)] border-t md:border border-border z-10 flex flex-col overflow-hidden animate-slide-up"
            >
              {/* Blended Tier-Tinted Halftone Header */}
              <div
                className="relative px-5 py-4 shrink-0 overflow-hidden flex items-center justify-between gap-4 border-b border-border/60"
                style={{
                  background: `linear-gradient(180deg, color-mix(in srgb, ${inspectTierColor} 22%, transparent) 0%, color-mix(in srgb, ${inspectTierColor} 6%, transparent) 70%, transparent 100%)`,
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
                <div className="relative z-10 flex flex-col min-w-0 gap-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-foreground text-[18px] sm:text-[22px] font-black italic uppercase tracking-tight truncate leading-none">
                      {inspectTarget.master.name}
                    </h2>
                    {inspectStatusCfg && (
                      <span
                        className="game-skew text-[10px] font-mono font-black italic uppercase px-2 py-0.5 rounded-[3px] border tracking-wider inline-flex items-center shadow-xs select-none"
                        style={{
                          backgroundColor: inspectStatusCfg.bg,
                          color: inspectStatusCfg.color,
                          borderColor: inspectStatusCfg.border,
                        }}
                      >
                        <span className="game-unskew flex items-center gap-1 leading-none">
                          <StatusIcon status={inspectTarget.master.status} />
                          <span>{inspectStatusCfg.label}</span>
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <span className="truncate">
                      {inspectTarget.master.subtitle || "Official Unit"}
                    </span>
                    <span className="text-border">•</span>
                    <span style={{ color: inspectTierColor }}>
                      Tier {inspectTier}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectTarget(null)}
                  aria-label="Close inspect modal"
                  className="relative z-10 inline-flex items-center justify-center w-8 h-8 rounded-[3px] bg-destructive text-destructive-foreground border-2 border-white/75 hover:brightness-110 active:scale-95 transition-[transform,filter] shrink-0 cursor-pointer game-diamond shadow-sm focus-visible:outline-none"
                >
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    className="w-4 h-4 game-undiamond"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  >
                    <path d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5" />
                  </svg>
                </button>
              </div>

              {/* Split-Showcase Body */}
              <div className="p-5 grid grid-cols-1 sm:grid-cols-[175px_1fr] gap-5 items-start">
                {/* Left Column: Clickable Portrait Showcase */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setIsImageLightboxOpen(true);
                  }}
                  title="Inspect full unit image"
                  aria-label={`Inspect full image for ${inspectTarget.master.name}`}
                  className="group relative w-full max-w-[200px] mx-auto sm:mx-0 aspect-square rounded-[8px] overflow-hidden bg-[#0b0c0e] border-2 shadow-lg cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  style={{ borderColor: inspectTierColor }}
                >
                  <div
                    className="absolute inset-0 flex items-center justify-center text-white font-black text-4xl z-0"
                    style={getAvatarStyle(inspectTarget.master.name)}
                  >
                    {getInitials(inspectTarget.master.name)}
                  </div>
                  {inspectProxyUrl && (
                    <img
                      src={inspectProxyUrl}
                      alt={inspectTarget.master.name}
                      className="absolute inset-0 w-full h-full object-cover z-10 transition-transform duration-300 group-hover:scale-105"
                      style={{ objectPosition: "center 15%" }}
                      onError={(e) =>
                        handleImageError(e, inspectTarget.master.id)
                      }
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/85 to-transparent z-20 pointer-events-none" />
                  <div className="absolute bottom-2 inset-x-2 z-30 flex items-center justify-between text-[10px] font-black italic uppercase tracking-wider text-white/90 pointer-events-none">
                    <span>View Full</span>
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-3.5 h-3.5"
                    >
                      <path d="M10 2h4v4M14 2l-4.5 4.5M6 14H2v-4M2 14l4.5-4.5" />
                    </svg>
                  </div>
                </button>

                {/* Right Column: Stats + Quantity + Actions */}
                <div className="flex flex-col gap-3.5 min-w-0">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-popover border border-border rounded-[5px] p-2.5 flex flex-col min-w-0">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                        Unit Value
                      </span>
                      <span className="text-[15px] font-black font-mono text-foreground mt-0.5 tabular-nums truncate">
                        {inspectValLabel}
                      </span>
                      {vaultView !== "wishlist" && (
                        <span className="text-[10px] text-muted-foreground font-mono tabular-nums truncate">
                          Sum:{" "}
                          {(
                            getUnitConservativeValue(inspectTarget.master) *
                            inspectTarget.item.quantity
                          ).toLocaleString()}
                        </span>
                      )}
                    </div>

                    <div className="bg-popover border border-border rounded-[5px] p-2.5 flex flex-col min-w-0">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                        Rarity
                      </span>
                      <span className="text-[15px] font-black font-mono text-foreground mt-0.5 tabular-nums">
                        {inspectTarget.master.rarity ?? "N/A"}
                        <span className="text-[11px] text-muted-foreground font-normal">
                          /20
                        </span>
                      </span>
                    </div>

                    <div className="bg-popover border border-border rounded-[5px] p-2.5 flex flex-col min-w-0">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                        Liquidity
                      </span>
                      <span className="text-[13px] font-black font-mono text-foreground mt-0.5 uppercase truncate">
                        {inspectTarget.master.liquidity ?? "Average"}
                      </span>
                    </div>
                  </div>

                  {vaultView !== "wishlist" && (
                    <div className="flex items-center justify-between bg-popover px-3.5 py-2.5 rounded-[5px] border border-border">
                      <span className="text-[11px] font-black italic text-muted-foreground uppercase tracking-wider">
                        Vault Quantity
                      </span>
                      {!isReadOnly ? (
                        <QuantitySelector
                          qty={inspectTarget.item.quantity}
                          onChange={(newQty) =>
                            handleQtyChange(
                              inspectTarget.item.unit_id,
                              newQty - inspectTarget.item.quantity
                            )
                          }
                          minQty={0}
                        />
                      ) : (
                        <span className="font-mono font-bold text-foreground tabular-nums">
                          x{inspectTarget.item.quantity}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={inspectTarget.item.is_pinned}
                      onClick={() => handleSendToAnalyzer("give")}
                      className="game-skew flex items-center justify-center py-2 rounded-[3px] text-[11.5px] font-black italic uppercase tracking-wider text-black bg-[#FAA61A] hover:bg-[#d98b14] disabled:bg-muted disabled:text-muted-foreground transition-colors focus-visible:outline-none cursor-pointer border border-transparent"
                    >
                      <span className="game-unskew flex items-center gap-1.5">
                        <IconArrowUpCircle className="w-4 h-4" /> To Give
                      </span>
                    </button>
                    <button
                      disabled={inspectTarget.item.is_pinned}
                      onClick={() => handleSendToAnalyzer("get")}
                      className="game-skew flex items-center justify-center py-2 rounded-[3px] text-[11.5px] font-black italic uppercase tracking-wider text-primary-foreground bg-primary hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground transition-colors focus-visible:outline-none cursor-pointer border border-transparent"
                    >
                      <span className="game-unskew flex items-center gap-1.5">
                        <IconArrowDownCircle className="w-4 h-4" /> To Get
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      const targetId = inspectTarget.master.id;
                      setInspectTarget(null);
                      openHistoryModal(targetId, "value");
                    }}
                    className="game-skew w-full flex items-center justify-center py-2 rounded-[3px] text-[11.5px] font-black italic uppercase tracking-wider text-foreground bg-popover hover:bg-muted border border-border transition-colors focus-visible:outline-none cursor-pointer"
                  >
                    <span className="game-unskew flex items-center gap-1.5">
                      <GiHourglass className="w-3.5 h-3.5 text-primary" /> Unit History & Analytics
                    </span>
                  </button>

                  {!isReadOnly &&
                    (vaultView === "wishlist" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={async () => {
                            await handleQuickTransfer(inspectTarget.master.id);
                            setInspectTarget(null);
                          }}
                          className="game-skew flex items-center justify-center py-2 rounded-[3px] text-[11.5px] font-black italic uppercase tracking-wider text-background bg-foreground hover:bg-foreground/90 transition-colors focus-visible:outline-none cursor-pointer"
                        >
                          <span className="game-unskew flex items-center gap-1.5">
                            <GiChest className="w-3.5 h-3.5" /> Move to Vault
                          </span>
                        </button>
                        <button
                          onClick={() =>
                            handleRemove(inspectTarget.item, inspectTarget.master)
                          }
                          className="game-skew flex items-center justify-center py-2 rounded-[3px] text-[11.5px] font-black italic uppercase tracking-wider text-muted-foreground hover:text-destructive bg-muted hover:bg-destructive/10 border border-border hover:border-destructive transition-colors focus-visible:outline-none cursor-pointer"
                        >
                          <span className="game-unskew flex items-center gap-1.5">
                            <IconTrash className="w-3.5 h-3.5" /> Remove
                          </span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() =>
                            handleTogglePin(
                              inspectTarget.item.unit_id,
                              inspectTarget.item.is_pinned
                            )
                          }
                          className={`game-skew flex items-center justify-center py-2 rounded-[3px] text-[11.5px] font-black italic uppercase tracking-wider border focus-visible:outline-none cursor-pointer transition-colors ${
                            inspectTarget.item.is_pinned
                              ? "bg-destructive/10 text-destructive border-destructive"
                              : "bg-muted text-foreground border-border hover:bg-popover hover:border-muted-foreground"
                          }`}
                        >
                          <span className="game-unskew flex items-center gap-1.5">
                            {inspectTarget.item.is_pinned ? (
                              <GiPadlock className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <IconPin className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {inspectTarget.item.is_pinned ? "Locked" : "Lock"}
                            </span>
                          </span>
                        </button>
                        <button
                          onClick={() =>
                            handleRemove(inspectTarget.item, inspectTarget.master)
                          }
                          className="game-skew flex items-center justify-center py-2 rounded-[3px] text-[11.5px] font-black italic uppercase tracking-wider text-muted-foreground hover:text-destructive bg-muted hover:bg-destructive/10 border border-border hover:border-destructive transition-colors focus-visible:outline-none cursor-pointer"
                        >
                          <span className="game-unskew flex items-center gap-1.5">
                            <IconTrash className="w-3.5 h-3.5" /> Remove
                          </span>
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              <div className="w-full h-[env(safe-area-inset-bottom)] md:hidden" />
            </div>
          </div>
        );
      })()}

      {inspectTarget && (
        <UnitImageLightbox
          isOpen={isImageLightboxOpen}
          onClose={() => setIsImageLightboxOpen(false)}
          unitId={inspectTarget.master.id}
          unitName={inspectTarget.master.name}
          imageUrl={inspectTarget.master.imageUrl}
          tierKey={getTier(inspectTarget.master)}
          tierColor={
            TIER_CONFIG[getTier(inspectTarget.master)]?.badgeColor ||
            "var(--primary)"
          }
          status={inspectTarget.master.status}
          valueLabel={
            inspectTarget.master.valueDisplay ||
            (typeof inspectTarget.master.value === "number"
              ? inspectTarget.master.value.toLocaleString()
              : String(inspectTarget.master.value))
          }
          obtainability={getObtainability(inspectTarget.master)}
        />
      )}

      <ValueBreakdownModal
        isOpen={breakdownModalOpen}
        onClose={() => setBreakdownModalOpen(false)}
        items={Object.values(tierGroupedUnits).flat()}
        onSelectTier={(tier) =>
          setActiveTierFilter(tier as Parameters<typeof setActiveTierFilter>[0])
        }
        onInspectItem={(item) =>
          setInspectTarget({ item, master: item.master })
        }
      />
    </div>
  );
}