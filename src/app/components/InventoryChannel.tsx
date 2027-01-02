import { BulkSelectionDock } from "./shared/BulkSelectionDock";
import { ViewingUserBar } from "./shared/ViewingUserBar";
import React, { useState, useMemo, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  GiChest,
  GiPadlock,
  GiHeartInside,
  GiFairyWand,
  GiEyeTarget,
  GiHourglass,
  GiUpgrade,
} from "react-icons/gi";
import {
  usePrefersReducedMotion,
  MOTION_SPRING,
  MOTION_EASING_ARRAY,
} from "../../lib/motionTokens";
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
import { useTradeFinderStore } from "../../store/useTradeFinderStore";
import { useInventoryManager } from "../../hooks/useInventoryManager";
import { useTradeStore } from "../../store/useTradeStore";
import { useInventoryStore } from "../../store/useInventoryStore";
import { useAuthStore } from "../../store/useAuthStore";
import type { UserProfileData } from "../../store/useProfileStore";
import { InventoryVaultSkeleton } from "./InventoryChannel/InventoryVaultSkeleton";

const VAULT_ROW_CHAOS = [
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.4deg]",
  "md:-rotate-[0.25deg]",
  "md:rotate-[0.5deg]",
];

const VAULT_TAB_CHAOS = [
  "md:-rotate-[0.8deg]",
  "md:rotate-[0.7deg]",
];

export function InventoryChannel() {
  const prefersReduced = usePrefersReducedMotion();
  const { units: ALL_UNITS, isLoading: isUnitsLoading } = useUnits();
  const isInventoryLoading = useInventoryStore((s) => s.isLoading);
  const viewedVaultItems = useInventoryStore((s) => s.viewedItems);
  const fetchInventory = useInventoryStore((s) => s.fetchInventory);
  const fetchWishlist = useInventoryStore((s) => s.fetchWishlist);
  const openSelfVaultFinder = useTradeFinderStore((s) => s.openSelfVaultFinder);
  const openOtherVaultFinder = useTradeFinderStore(
    (s) => s.openOtherVaultFinder
  );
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
        color: TIER_CONFIG[tier]?.badgeColor || "#71717a",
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

  const [viewedProfileData, setViewedProfileData] =
    useState<UserProfileData | null>(null);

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
    <div className="flex-1 flex flex-col overflow-hidden h-full select-none font-sans relative bg-canvas-dots">
      {/* Ambient BrandLogo star watermarks */}
      <BrandLogo className="pointer-events-none absolute -bottom-24 -right-20 w-[520px] h-[520px] text-foreground/[0.032] -rotate-[14deg] z-0" />
      <BrandLogo className="pointer-events-none hidden lg:block absolute top-28 -left-16 w-[250px] h-[250px] text-foreground/[0.022] rotate-[12deg] z-0" />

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
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2.5 bg-background/95 p-halftone border-b border-border-strong shrink-0 z-30 relative">
        <div className="flex items-center gap-2 px-1">
          {[
            {
              id: "owned" as const,
              label: isReadOnly ? "Vault" : "My Vault",
              count: vaultView === "owned" ? metrics.totalQuantity : 0,
            },
            {
              id: "wishlist" as const,
              label: "Wishlist",
              count: vaultView === "wishlist" ? displayInventory.length : 0,
            },
          ].map((tab, idx) => {
            const active = vaultView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  handleTabSwitch(tab.id);
                }}
                className={`relative p-skew overflow-hidden px-3.5 sm:px-4 py-1.5 text-[11.5px] font-black italic uppercase tracking-wider focus-visible:outline-none cursor-pointer border transition-[transform,color,border-color,box-shadow] duration-150 ${
                  VAULT_TAB_CHAOS[idx % VAULT_TAB_CHAOS.length]
                } ${
                  active
                    ? "text-background border-foreground p-hard-shadow-sm"
                    : "bg-card text-muted-foreground hover:text-foreground hover:border-foreground border-border-strong hover:-translate-y-[1px]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="vault-master-tab-plate"
                    transition={MOTION_SPRING.tabIndicator}
                    className="absolute inset-0 bg-foreground z-0"
                  />
                )}
                <span className="relative z-10 p-unskew flex items-center gap-1.5 leading-none">
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-mono not-italic leading-none tabular-nums ${
                        active ? "bg-background/20" : "bg-muted text-foreground"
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

        {/* Right Quick Utility Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 px-1">
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new Event("open-market-recap"));
              }}
              className="p-skew p-hard-press flex items-center justify-center px-2.5 h-[30px] text-[10.5px] font-black italic uppercase tracking-wider shrink-0 focus-visible:outline-none border bg-card text-foreground border-border-strong hover:border-foreground cursor-pointer"
              title="See value and status changes affecting your Vault and Wishlist"
            >
              <span className="p-unskew leading-none">Recap</span>
            </button>
          )}

          {!isReadOnly && vaultView !== "wishlist" && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("medium");
                const seeded = displayInventory
                  .filter((i) => selectedUnits.has(i.id))
                  .map((i) => i.unit_id);
                openSelfVaultFinder(seeded);
              }}
              className="p-skew p-hard-press p-hard-shadow-sm flex items-center justify-center px-3 h-[30px] text-[10.5px] font-black italic uppercase tracking-wider shrink-0 focus-visible:outline-none border bg-foreground text-background border-foreground cursor-pointer"
              title="Put Vault units on the Trade Block and cycle through real trade offers"
            >
              <span className="p-unskew flex items-center gap-1.5">
                <GiUpgrade className="w-3.5 h-3.5" />
                <span className="leading-none">Trade Finder</span>
              </span>
            </button>
          )}

          {isReadOnly && vaultView !== "wishlist" && viewingUserId && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("medium");
                openOtherVaultFinder({
                  targetUser: {
                    id: viewingUserId,
                    username:
                      viewingUsername ||
                      viewedProfileData?.username ||
                      "Trader",
                    avatarUrl: viewedProfileData?.avatar_url,
                    discordId: viewedProfileData?.discord_id,
                  },
                  otherVaultItems: viewedVaultItems,
                });
              }}
              className="p-skew p-hard-press p-hard-shadow-sm flex items-center justify-center px-3 h-[30px] text-[10.5px] font-black italic uppercase tracking-wider shrink-0 focus-visible:outline-none border bg-foreground text-background border-foreground cursor-pointer"
              title="Pick units from this Vault and build counter-offers using your own inventory"
            >
              <span className="p-unskew flex items-center gap-1.5">
                <GiUpgrade className="w-3.5 h-3.5" />
                <span className="leading-none">Make Offer</span>
              </span>
            </button>
          )}

          {!isReadOnly && vaultView !== "wishlist" && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setIsSelectMode(!isSelectMode);
                setSelectedUnits(new Set());
              }}
              className={`p-skew p-hard-press flex items-center justify-center px-3 h-[30px] text-[10.5px] font-black italic uppercase tracking-wider shrink-0 focus-visible:outline-none border cursor-pointer ${
                isSelectMode
                  ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                  : "bg-card text-foreground border-border-strong hover:border-foreground"
              }`}
              title="Toggle Bulk Select Mode"
            >
              <span className="p-unskew flex items-center gap-1.5">
                <IconBulkSelect className="w-3.5 h-3.5" />
                <span className="hidden sm:inline leading-none">Bulk Select</span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyVault}
            className="p-skew p-hard-press w-[30px] h-[30px] shrink-0 bg-card hover:bg-foreground text-foreground hover:text-background flex items-center justify-center focus-visible:outline-none border border-border-strong hover:border-foreground cursor-pointer"
            title={`Copy ${vaultView === "wishlist" ? "Wishlist" : "Vault"} Summary`}
          >
            <IconCopy className="w-3.5 h-3.5 p-unskew" />
          </button>

          {!isReadOnly && vaultView !== "wishlist" && (
            <div className="relative shrink-0" ref={manageRef}>
              <button
                type="button"
                onClick={() => setManageOpen(!manageOpen)}
                className={`p-skew p-hard-press w-[30px] h-[30px] shrink-0 flex items-center justify-center focus-visible:outline-none border cursor-pointer ${
                  manageOpen || confirmClear
                    ? "bg-foreground text-background border-foreground"
                    : "bg-card text-foreground border-border-strong hover:border-foreground"
                }`}
                title="Inventory Options"
              >
                <IconSettings className="w-3.5 h-3.5 p-unskew" />
              </button>

              {manageOpen && (
                <div className="absolute top-full right-0 mt-2 w-[260px] bg-popover border border-border-strong p-hard-shadow-sm p-cut-sm p-1.5 z-50 flex flex-col">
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
        className={`flex-shrink-0 flex flex-col bg-card/95 border-b border-border-strong z-20 relative overflow-visible ${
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
          <div className="flex gap-1.5 w-full xl:flex-1 overflow-x-auto hide-scrollbar items-center min-w-0 overscroll-x-contain touch-pan-x px-1 py-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setActiveTierFilter("All");
              }}
              className={`p-skew p-hard-press flex-shrink-0 px-3 h-[28px] text-[10.5px] font-black italic uppercase tracking-wider focus-visible:outline-none cursor-pointer flex items-center justify-center border md:-rotate-[0.6deg] ${
                activeTierFilter === "All"
                  ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                  : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
              }`}
            >
              <span className="p-unskew leading-none">All</span>
            </button>
            {vaultView !== "wishlist" && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setActiveTierFilter("Pinned");
                }}
                className={`p-skew p-hard-press flex-shrink-0 flex items-center px-3 h-[28px] text-[10.5px] font-black italic uppercase tracking-wider focus-visible:outline-none cursor-pointer justify-center border md:rotate-[0.5deg] ${
                  activeTierFilter === "Pinned"
                    ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                    : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                }`}
              >
                <span className="p-unskew flex items-center gap-1.5">
                  <GiPadlock className="w-3 h-3 fill-current shrink-0 text-[#FAA61A]" />
                  <span className="leading-none">Locked</span>
                </span>
              </button>
            )}
            {FILTERS.filter(
              (f) =>
                f !== "All" &&
                (f !== "New" || ALL_UNITS.some((u) => getTier(u) === "New"))
            ).map((f, fIdx) => {
              const isActive = activeTierFilter === f;
              const pillColor = TIER_CONFIG[f]?.badgeColor || "#71717a";
              const contrast = getContrastTextColor(pillColor);
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setActiveTierFilter(f);
                  }}
                  className={`p-skew p-hard-press flex-shrink-0 px-3 h-[28px] text-[10.5px] font-black italic uppercase tracking-wider focus-visible:outline-none cursor-pointer flex items-center justify-center border ${
                    fIdx % 2 === 0 ? "md:-rotate-[0.55deg]" : "md:rotate-[0.5deg]"
                  } ${
                    isActive
                      ? "p-hard-shadow-sm border-transparent"
                      : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: pillColor,
                          color: contrast,
                          borderColor:
                            contrast === "#000000"
                              ? "rgba(0,0,0,0.3)"
                              : "rgba(255,255,255,0.28)",
                        }
                      : undefined
                  }
                >
                  <span className="p-unskew flex items-center gap-1.5 leading-none">
                    {!isActive && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rotate-45 shrink-0"
                        style={{ backgroundColor: pillColor }}
                      />
                    )}
                    <span>{f}</span>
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
                  className="w-full bg-input border border-border-strong rounded-[2px] pl-9 pr-8 py-1 text-[13px] text-foreground outline-none placeholder-muted-foreground focus:border-foreground focus:shadow-[3px_3px_0_color-mix(in_srgb,var(--foreground)_14%,transparent)] transition-[border-color,box-shadow] h-[34px] sm:h-[32px]"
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
                  className="absolute top-full left-0 sm:left-0 sm:right-auto max-w-[calc(100vw-24px)] w-[min(380px,calc(100vw-24px))] sm:w-[380px] mt-1.5 max-h-[380px] overflow-y-auto custom-scrollbar bg-popover border border-border-strong p-cut-sm p-hard-shadow z-[100] flex flex-col p-1.5 text-left"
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
                        TIER_CONFIG[tier]?.badgeColor || "#71717a";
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
              {!isReadOnly &&
                viewedProfileData &&
                (viewedProfileData.vault_view_count ?? 0) > 0 && (
                <div className="relative bg-card border border-border-strong p-cut-sm p-4 sm:p-5 flex flex-col gap-3 mb-8 p-zine-hover md:-rotate-[0.25deg] overflow-hidden">
                  <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-[160px] h-[160px] text-foreground/[0.035] -rotate-[12deg]" />
                  <div className="relative z-10 flex items-center gap-2 border-b border-border-strong pb-2.5">
                    <GiEyeTarget className="w-4 h-4 text-foreground" />
                    <h3 className="text-[12px] font-black italic text-foreground uppercase tracking-[0.14em]">
                      Vault Insights
                    </h3>
                  </div>

                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <p className="text-[13px] text-foreground">
                        Your Vault was inspected{" "}
                        <strong className="font-mono font-black tabular-nums">
                          {(
                            viewedProfileData.vault_view_count ?? 0
                          ).toLocaleString()}
                        </strong>{" "}
                        times this week.
                      </p>
                      <p className="text-[12px] text-muted-foreground leading-relaxed">
                        Traders are checking your units. Post a Trade Ad to put
                        them on the board.
                      </p>
                    </div>

                    {viewedProfileData.vault_view_stats &&
                      Object.keys(viewedProfileData.vault_view_stats).length >
                        0 && (
                        <div className="bg-background p-halftone rounded-[2px] border border-border-strong p-3 flex flex-col gap-1 min-w-[220px] shrink-0">
                          <span className="text-[9.5px] font-mono font-black text-muted-foreground uppercase tracking-[0.16em] mb-1">
                            Most Inspected
                          </span>
                          {(
                            Object.entries(
                              viewedProfileData.vault_view_stats
                            ) as [string, number][]
                          )
                            .sort(([, a], [, b]) => b - a)
                            .slice(0, 3)
                            .map(([unitId, count]) => {
                              const master = ALL_UNITS.find(
                                (u) => u.id === unitId
                              );
                              if (!master) return null;
                              return (
                                <div
                                  key={unitId}
                                  className="flex items-center justify-between text-[11px] py-1.5 border-t border-border first:border-0"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div className="w-5 h-5 rounded-[2px] overflow-hidden bg-muted border border-border-strong relative shrink-0">
                                      <UnitAvatar
                                        unitId={master.id}
                                        unitName={master.name}
                                        imageUrl={master.imageUrl}
                                      />
                                    </div>
                                    <span className="text-foreground font-black italic uppercase truncate max-w-[120px]">
                                      {master.name}
                                    </span>
                                  </div>
                                  <span className="text-foreground font-mono font-bold tabular-nums shrink-0">
                                    {count}
                                  </span>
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
                  <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 mb-8">
                    <div className="relative flex flex-col md:-rotate-[0.45deg]">
                      <div
                        aria-hidden="true"
                        className="hidden sm:block absolute inset-0 translate-x-[5px] translate-y-[5px] bg-foreground/12 border border-foreground/25 p-cut-sm pointer-events-none"
                      />
                      <div className="relative bg-card border border-border-strong p-cut-sm p-5 sm:p-6 flex flex-col justify-center overflow-hidden p-zine-hover flex-1">
                        <div className="p-halftone pointer-events-none absolute top-0 left-0 right-0 h-24 opacity-80" />
                        <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-[180px] h-[180px] text-foreground/[0.04] -rotate-[12deg]" />
                        <div className="relative z-10 flex items-center gap-2 mb-3">
                          <h3 className="text-[11px] font-black italic uppercase tracking-[0.16em] text-muted-foreground">
                            {isReadOnly && viewingUsername
                              ? `${viewingUsername}'s Goal`
                              : "Wishlist Goal Progress"}
                          </h3>
                        </div>
                        <div className="relative z-10 flex justify-between items-end gap-3 mb-3 flex-wrap">
                          <div className="flex flex-col">
                            <span className="text-[28px] md:text-[36px] font-black italic text-foreground font-mono leading-none tabular-nums">
                              {vaultTotalValue.toLocaleString()}{" "}
                              <span className="text-muted-foreground text-[15px] md:text-[18px] not-italic">
                                / {metrics.estimatedValue.toLocaleString()}
                              </span>
                            </span>
                            <span className="text-[11px] font-mono text-muted-foreground mt-2">
                              Vault Net Worth vs Target Value
                            </span>
                          </div>
                          <span className="p-skew px-2.5 py-1 bg-foreground text-background text-[18px] font-mono font-black italic tabular-nums">
                            <span className="p-unskew block leading-none">
                              {goalProgress.toFixed(1)}%
                            </span>
                          </span>
                        </div>
                        <div className="relative z-10 w-full h-3 p-skew bg-background overflow-hidden border border-border-strong">
                          <div
                            className="h-full bg-foreground transition-[width] duration-700 ease-out"
                            style={{ width: `${goalProgress}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="relative flex flex-col md:rotate-[0.45deg]">
                      <div
                        aria-hidden="true"
                        className="hidden sm:block absolute inset-0 translate-x-[5px] translate-y-[5px] bg-foreground/12 border border-foreground/25 p-cut-sm pointer-events-none"
                      />
                      <div className="relative bg-card border border-border-strong p-cut-sm p-4 sm:p-5 flex flex-col overflow-hidden flex-1">
                        <div className="flex items-center gap-2 mb-3 border-b border-border-strong pb-2">
                          <span className="text-[11px] font-black italic uppercase tracking-[0.16em] text-muted-foreground">
                            Top Targets
                          </span>
                        </div>
                        <div className="flex flex-col gap-2 flex-1 justify-center">
                          {top3Units.map((item, idx) => {
                            const proxyUrl = getProxyImage(
                              item.master.id,
                              item.master.imageUrl
                            );
                            const unitVal = getUnitConservativeValue(item.master);
                            return (
                              <div
                                key={item.id}
                                className={`flex items-center justify-between p-2.5 p-cut-sm bg-background border border-border-strong p-zine-hover ${
                                  VAULT_ROW_CHAOS[idx % VAULT_ROW_CHAOS.length]
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0 pr-2">
                                  <span className="font-mono font-black italic text-[14px] text-muted-foreground w-6 text-center shrink-0 tabular-nums">
                                    {String(idx + 1).padStart(2, "0")}
                                  </span>
                                  <div className="w-9 h-9 rounded-[2px] bg-popover border border-border-strong overflow-hidden shrink-0 flex items-center justify-center relative">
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
                                  <span className="text-[12.5px] font-black italic uppercase text-foreground truncate leading-tight">
                                    {item.master.name}
                                  </span>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="text-[13px] font-mono font-black italic text-foreground tabular-nums">
                                    {unitVal.toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-5 mb-7">
                    {/* Left Panel: Net Worth & Breakdown */}
                    <div className="relative flex flex-col md:-rotate-[0.4deg]">
                      <div className="relative z-10 flex items-center justify-between mb-[-1px] px-1">
                        <div className="p-skew bg-foreground px-3.5 py-1 md:-rotate-[0.8deg]">
                          <span className="p-unskew block text-[10px] font-mono font-black uppercase tracking-widest text-background leading-none">
                            {isReadOnly && viewingUsername
                              ? `${viewingUsername}'s Vault`
                              : "My Vault"}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-muted-foreground pb-1 tabular-nums">
                          {metrics.totalQuantity} units · {metrics.uniqueCount}{" "}
                          unique
                        </span>
                      </div>

                      <div className="relative flex-1 flex flex-col">
                        <div
                          aria-hidden="true"
                          className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/14 border border-foreground/28 p-cut-sm pointer-events-none"
                        />
                        <div className="relative z-10 p-cut-sm bg-card border border-border-strong overflow-hidden p-4 sm:p-5 flex flex-col justify-between gap-4 flex-1 p-zine-hover">
                          {/* Crisp 2px monochrome top edge */}
                          <div className="absolute top-0 left-0 right-0 h-[2px] bg-foreground pointer-events-none z-10" />

                          {/* Subtle halftone + BrandLogo watermark behind hero */}
                          <div className="p-halftone pointer-events-none absolute top-0 left-0 right-0 h-28 opacity-85" />
                          <BrandLogo className="pointer-events-none absolute -right-10 -bottom-12 w-[210px] h-[210px] text-foreground/[0.04] -rotate-[12deg] z-0" />

                          {/* Hero Net Worth Row */}
                          <div className="relative z-10 flex items-start justify-between gap-3 flex-wrap">
                            <div>
                              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                <span className="text-[10px] font-mono font-black uppercase tracking-[0.16em] text-muted-foreground">
                                  ◆ Net Worth
                                </span>
                                {metrics.marketMomentum.net > 0 ? (
                                  <span className="p-skew bg-background border border-success/55 text-success flex items-center px-2 py-0.5 font-mono font-bold text-[9px] uppercase select-none">
                                    <span className="p-unskew flex items-center gap-1 leading-none">
                                      <IconTrendingUp className="w-2.5 h-2.5 shrink-0" />
                                      +{metrics.marketMomentum.net} Rising
                                    </span>
                                  </span>
                                ) : metrics.marketMomentum.net < 0 ? (
                                  <span className="p-skew bg-background border border-destructive/55 text-destructive flex items-center px-2 py-0.5 font-mono font-bold text-[9px] uppercase select-none">
                                    <span className="p-unskew flex items-center gap-1 leading-none">
                                      <IconTrendingDown className="w-2.5 h-2.5 shrink-0" />
                                      {Math.abs(metrics.marketMomentum.net)}{" "}
                                      Dropping
                                    </span>
                                  </span>
                                ) : (
                                  <span className="p-skew bg-background border border-border-strong text-muted-foreground px-2 py-0.5 uppercase font-mono font-bold text-[9px] select-none">
                                    <span className="p-unskew block leading-none">
                                      Stable
                                    </span>
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => setBreakdownModalOpen(true)}
                                className="text-left group cursor-pointer focus-visible:outline-none"
                                title="Open Wealth Distribution"
                              >
                                <h2 className="text-[36px] sm:text-[46px] font-black italic text-foreground tracking-tight leading-none font-mono transition-transform duration-150 group-hover:translate-x-1 tabular-nums">
                                  {metrics.estimatedValue.toLocaleString()}
                                </h2>
                              </button>
                              <div className="mt-1.5 text-[11px] font-mono text-muted-foreground">
                                Avg{" "}
                                <span className="text-foreground font-bold tabular-nums">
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
                              className="p-skew p-hard-press p-hard-shadow-sm px-4 py-2 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer md:rotate-[0.8deg]"
                            >
                              <span className="p-unskew flex items-center gap-1.5 leading-none">
                                <IconBarChart className="w-3.5 h-3.5" />
                                Breakdown
                              </span>
                            </button>
                          </div>

                          {/* Horizontal 4-Stat Strip */}
                          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 border-y border-border-strong py-3 gap-3">
                            <div className="sm:pr-3 flex flex-col">
                              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                                Liquid
                              </span>
                              <span className="text-[14.5px] font-black italic text-foreground font-mono mt-0.5 leading-tight tabular-nums">
                                {metrics.liquidValue.toLocaleString()}
                              </span>
                            </div>

                            <div className="sm:px-3 flex flex-col">
                              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                                Unobtainable
                              </span>
                              <span className="text-[14.5px] font-black italic text-foreground font-mono mt-0.5 leading-tight tabular-nums">
                                {metrics.unobPercentage.toFixed(0)}%
                                <span className="text-[10px] font-normal not-italic text-muted-foreground ml-1">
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
                              className="text-left sm:px-3 flex flex-col group cursor-pointer"
                              title="Filter locked units"
                            >
                              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground group-hover:text-foreground transition-colors flex items-center gap-1">
                                <GiPadlock className="w-2.5 h-2.5 text-[#FAA61A]" />
                                Locked
                              </span>
                              <span className="text-[14.5px] font-black italic text-foreground font-mono mt-0.5 leading-tight tabular-nums">
                                {vaultInsights.lockedValue.toLocaleString()}
                                <span className="text-[10px] font-normal not-italic text-muted-foreground ml-1">
                                  ({vaultInsights.lockedCount})
                                </span>
                              </span>
                            </button>

                            <div className="sm:pl-3 flex flex-col">
                              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                                Avg Rarity
                              </span>
                              <span className="text-[14.5px] font-black italic text-foreground font-mono mt-0.5 leading-tight tabular-nums">
                                {vaultInsights.avgRarity.toFixed(1)}
                                <span className="text-[10px] font-normal not-italic text-muted-foreground">
                                  /20
                                </span>
                              </span>
                            </div>
                          </div>

                          {/* Angled Tier & Demand Bars */}
                          <div className="relative z-10 flex flex-col gap-3">
                            {vaultInsights.tierBreakdown.length > 0 && (
                              <div className="flex flex-col gap-1.5">
                                <div className="w-full h-2.5 p-skew bg-muted overflow-hidden flex gap-[2px] px-[1px] border border-border">
                                  {vaultInsights.tierBreakdown.map((t) => (
                                    <div
                                      key={t.tier}
                                      className="h-full transition-[width,filter] duration-300 cursor-pointer hover:brightness-125"
                                      style={{
                                        width: `${Math.max(t.pct, 2)}%`,
                                        backgroundColor: t.color,
                                      }}
                                      title={`${t.tier}: ${t.value.toLocaleString()} (${t.pct.toFixed(
                                        1
                                      )}%)`}
                                      onClick={() => {
                                        triggerHaptic("light");
                                        setActiveTierFilter(
                                          (activeTierFilter === t.tier
                                            ? "All"
                                            : t.tier) as Parameters<
                                            typeof setActiveTierFilter
                                          >[0]
                                        );
                                      }}
                                    />
                                  ))}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono">
                                  {vaultInsights.tierBreakdown
                                    .slice(0, 5)
                                    .map((t) => (
                                      <button
                                        key={t.tier}
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic("light");
                                          setActiveTierFilter(
                                            (activeTierFilter === t.tier
                                              ? "All"
                                              : t.tier) as Parameters<
                                              typeof setActiveTierFilter
                                            >[0]
                                          );
                                        }}
                                        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer group"
                                      >
                                        <span
                                          className="w-2 h-2 rotate-45 shrink-0 transition-transform group-hover:scale-125"
                                          style={{ backgroundColor: t.color }}
                                        />
                                        <span className="font-bold text-foreground">
                                          {t.tier}
                                        </span>
                                        <span className="tabular-nums">
                                          {t.pct.toFixed(0)}%
                                        </span>
                                      </button>
                                    ))}
                                </div>
                              </div>
                            )}

                            <div className="flex flex-col gap-1.5">
                              <div className="w-full h-1.5 p-skew bg-muted overflow-hidden flex gap-[2px]">
                                <div
                                  className="h-full bg-[#4DB6AC] transition-[width] duration-500"
                                  style={{ width: `${metrics.highPct}%` }}
                                  title={`High Demand: ${metrics.highPct.toFixed(
                                    0
                                  )}%`}
                                />
                                <div
                                  className="h-full bg-foreground/75 transition-[width] duration-500"
                                  style={{ width: `${metrics.avgPct}%` }}
                                  title={`Average Demand: ${metrics.avgPct.toFixed(
                                    0
                                  )}%`}
                                />
                                <div
                                  className="h-full bg-destructive transition-[width] duration-500"
                                  style={{ width: `${metrics.lowPct}%` }}
                                  title={`Low Demand: ${metrics.lowPct.toFixed(
                                    0
                                  )}%`}
                                />
                              </div>
                              <div className="flex justify-between items-center text-[10px] font-mono text-muted-foreground">
                                <span>Demand</span>
                                <div className="flex items-center gap-3 tabular-nums">
                                  <span className="flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rotate-45 bg-[#4DB6AC]" />
                                    High {metrics.highPct.toFixed(0)}%
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rotate-45 bg-foreground/75" />
                                    Avg {metrics.avgPct.toFixed(0)}%
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rotate-45 bg-destructive" />
                                    Low {metrics.lowPct.toFixed(0)}%
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Panel: Top Units & Market Movers */}
                    <div className="relative flex flex-col md:rotate-[0.45deg]">
                      <div className="relative z-10 flex items-center justify-between mb-[-1px] px-1">
                        <div className="p-skew bg-background border border-b-0 border-border-strong px-3.5 py-1 md:-rotate-[0.6deg]">
                          <span className="p-unskew block text-[10px] font-mono font-black uppercase tracking-widest text-foreground leading-none">
                            {crownTab === "top" ? "02 / Top Units" : "02 / Movers"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 pb-1">
                          {(
                            [
                              { id: "top", label: "Top 3", tilt: "md:-rotate-[0.8deg]" },
                              {
                                id: "movers",
                                label: `Movers (${vaultInsights.movers.length})`,
                                tilt: "md:rotate-[0.8deg]",
                              },
                            ] as const
                          ).map((tab) => {
                            const active = crownTab === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                  triggerHaptic("light");
                                  setCrownTab(tab.id);
                                }}
                                className={`relative p-skew overflow-hidden px-2.5 py-1 text-[9.5px] font-black italic uppercase tracking-wider cursor-pointer border transition-[transform,color,border-color] ${tab.tilt} ${
                                  active
                                    ? "text-background border-foreground"
                                    : "bg-card text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="vault-crown-tab-plate"
                                    transition={MOTION_SPRING.tabIndicator}
                                    className="absolute inset-0 bg-foreground z-0"
                                  />
                                )}
                                <span className="relative z-10 p-unskew block leading-none">
                                  {tab.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="relative flex-1 flex flex-col">
                        <div
                          aria-hidden="true"
                          className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/12 border border-foreground/25 p-cut-sm pointer-events-none"
                        />
                        <div className="relative z-10 p-cut-sm bg-card border border-border-strong overflow-hidden flex-1 flex flex-col justify-center">
                          <div className="absolute top-0 left-0 right-0 h-[2px] bg-foreground pointer-events-none z-10" />
                          <BrandLogo className="pointer-events-none select-none absolute -right-6 top-1/2 -translate-y-1/2 w-40 h-40 text-foreground/[0.045] -rotate-12 z-0" />

                          <div
                            key={crownTab}
                            className="relative z-10 p-3 flex flex-col justify-center gap-2 flex-1"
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
                                  TIER_CONFIG[tier]?.badgeColor || "#71717a";

                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                      triggerHaptic("light");
                                      setInspectTarget({ item, master: item.master });
                                    }}
                                    style={{ animationDelay: `${idx * 45}ms` }}
                                    className={`game-stagger-in w-full text-left flex items-center justify-between gap-3 px-3 py-2.5 bg-background border border-border-strong p-cut-sm p-zine-hover cursor-pointer group relative ${
                                      VAULT_ROW_CHAOS[idx % VAULT_ROW_CHAOS.length]
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="font-mono font-black italic text-[16px] text-muted-foreground/70 group-hover:text-foreground w-6 shrink-0 tabular-nums leading-none">
                                        {String(idx + 1).padStart(2, "0")}
                                      </span>
                                      <div className="relative w-10 h-10 shrink-0">
                                        <span
                                          aria-hidden="true"
                                          className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/20 border border-foreground/30 rounded-[2px] pointer-events-none"
                                        />
                                        <div className="relative z-10 w-10 h-10 rounded-[2px] bg-popover border border-border-strong overflow-hidden flex items-center justify-center">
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
                                              className="absolute inset-0 w-full h-full object-cover z-10 group-hover:scale-105 transition-transform duration-200"
                                              style={{ objectPosition: "center 15%" }}
                                              onError={(e) =>
                                                handleImageError(e, item.master.id)
                                              }
                                            />
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex flex-col min-w-0">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <span className="text-[12.5px] font-black italic uppercase text-foreground truncate leading-tight">
                                            {item.master.name}
                                          </span>
                                          {item.quantity > 1 && (
                                            <span className="p-skew px-1.5 py-[1px] bg-foreground text-background text-[8.5px] font-mono font-black shrink-0 tabular-nums">
                                              <span className="p-unskew block leading-none">
                                                ×{item.quantity}
                                              </span>
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-1.5 mt-0.5 text-[9.5px] font-mono text-muted-foreground">
                                          <span className="inline-flex items-center gap-1 font-bold text-foreground/85">
                                            <span
                                              aria-hidden="true"
                                              className="w-1.5 h-1.5 rotate-45 inline-block"
                                              style={{ backgroundColor: tierColor }}
                                            />
                                            {tier}
                                          </span>
                                          <span>/</span>
                                          <span className="tabular-nums">
                                            {share.toFixed(1)}%
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    <span className="text-[13.5px] font-mono font-black italic text-foreground shrink-0 tabular-nums">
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
                                    style={{ animationDelay: `${idx * 45}ms` }}
                                    className={`game-stagger-in w-full text-left flex items-center justify-between gap-3 px-3 py-2.5 bg-background border border-border-strong p-cut-sm p-zine-hover cursor-pointer group ${
                                      VAULT_ROW_CHAOS[idx % VAULT_ROW_CHAOS.length]
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="font-mono font-black italic text-[16px] text-muted-foreground/70 group-hover:text-foreground w-6 shrink-0 tabular-nums leading-none">
                                        {String(idx + 1).padStart(2, "0")}
                                      </span>
                                      <div className="relative w-10 h-10 shrink-0">
                                        <span
                                          aria-hidden="true"
                                          className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/20 border border-foreground/30 rounded-[2px] pointer-events-none"
                                        />
                                        <div className="relative z-10 w-10 h-10 rounded-[2px] border border-border-strong overflow-hidden bg-popover">
                                          <UnitAvatar
                                            unitId={item.master.id}
                                            unitName={item.master.name}
                                            imageUrl={item.master.imageUrl}
                                          />
                                        </div>
                                      </div>
                                      <div className="flex flex-col min-w-0">
                                        <span className="text-[12.5px] font-black italic uppercase text-foreground truncate leading-tight">
                                          {item.master.name}
                                        </span>
                                        <span
                                          className={`text-[9.5px] font-mono font-bold uppercase flex items-center gap-1 mt-0.5 ${
                                            isRising
                                              ? "text-success"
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
                                    <span className="text-[13.5px] font-mono font-black italic text-foreground shrink-0 tabular-nums">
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
                      badgeColor: "#71717a",
                      label: tier,
                    };
                    const tierContrast = getContrastTextColor(tierCfg.badgeColor);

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
                        {/* Sticky Editorial Tier Header */}
                        <div className="sticky top-0 z-20 bg-background pt-3.5 pb-2.5 -mx-3 px-3 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8 border-b-2 border-foreground/20 p-halftone">
                          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                            <span
                              className="p-skew px-3 py-1 text-[12px] sm:text-[13px] font-black italic uppercase tracking-wider leading-none shrink-0 border p-hard-shadow-sm md:-rotate-[0.7deg]"
                              style={{
                                backgroundColor: tierCfg.badgeColor,
                                color: tierContrast,
                                borderColor:
                                  tierContrast === "#000000"
                                    ? "rgba(0,0,0,0.3)"
                                    : "rgba(255,255,255,0.28)",
                              }}
                            >
                              <span className="p-unskew block leading-none">
                                {tierCfg.label}
                              </span>
                            </span>
                            <span className="p-skew bg-card px-2.5 py-0.5 border border-border-strong md:rotate-[0.5deg]">
                              <span className="p-unskew block text-[10.5px] font-black italic font-mono text-muted-foreground tabular-nums leading-none">
                                {tierItems.reduce((s, i) => s + i.quantity, 0)}{" "}
                                units
                              </span>
                            </span>

                            {vaultView !== "wishlist" && (
                              <div className="hidden md:flex items-center gap-2.5 ml-3">
                                <span className="text-[10.5px] font-mono font-bold text-muted-foreground tabular-nums">
                                  {uniqueCollected}/{totalInTier}
                                </span>
                                <div className="w-24 h-2 p-skew bg-muted overflow-hidden border border-border-strong">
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
                              type="button"
                              onClick={() =>
                                setCollapsedTiers((prev) => ({
                                  ...prev,
                                  [tier]: !prev[tier],
                                }))
                              }
                              aria-label={isCollapsed ? "Expand tier" : "Collapse tier"}
                              className="p-skew p-hard-press p-1.5 bg-card hover:bg-foreground text-muted-foreground hover:text-background border border-border-strong hover:border-foreground focus-visible:outline-none cursor-pointer"
                            >
                              <span className="p-unskew block">
                                <IconChevronDown
                                  className={`w-4 h-4 transition-transform duration-200 ${
                                    isCollapsed ? "-rotate-90" : ""
                                  }`}
                                />
                              </span>
                            </button>
                          </div>
                        </div>

                        {/* Grid Content */}
                        {!isCollapsed && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-5 pt-5">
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
                                  index={idx}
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
          onTradeFinder={
            !isReadOnly && vaultView !== "wishlist"
              ? () => {
                  triggerHaptic("medium");
                  const seeded = displayInventory
                    .filter((i) => selectedUnits.has(i.id))
                    .map((i) => i.unit_id);
                  openSelfVaultFinder(seeded);
                }
              : undefined
          }
          onPostAsAd={handlePostAsAd}
          onSendToGive={() => handleSendToAnalyzer("give")}
          onSendToGet={() => handleSendToAnalyzer("get")}
        />
      )}

      {/* Mass Import Modal */}
      <AnimatePresence>
        {importMenuOpen && !isReadOnly && (
          <motion.div
            key="vault-import-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, pointerEvents: "auto" }}
            exit={{ opacity: 0, pointerEvents: "none" }}
            transition={{ duration: prefersReduced ? 0.01 : 0.15 }}
            className="fixed inset-0 z-[100000] flex items-center justify-center p-4"
          >
            <div
              className="absolute inset-0 bg-black/82 p-slash-bg"
              onClick={() => setImportMenuOpen(false)}
            />
            <motion.div
              initial={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: 14, scale: 0.97, rotate: -0.4 }
              }
              animate={
                prefersReduced
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0, scale: 1, rotate: 0 }
              }
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: 10, scale: 0.98 }
              }
              transition={{
                duration: prefersReduced ? 0.01 : 0.2,
                ease: MOTION_EASING_ARRAY.easeOut,
              }}
              className="relative z-10 w-full max-w-lg"
            >
              <div
                aria-hidden="true"
                className="hidden sm:block absolute inset-0 translate-x-[7px] translate-y-[7px] bg-foreground/15 border border-foreground/30 p-panel pointer-events-none"
              />
              <div
                ref={importDialogRef}
                role="dialog"
                aria-modal="true"
                aria-label="Mass Import Inventory"
                className="relative bg-card border border-border-strong p-cut-sm sm:p-panel w-full flex flex-col overflow-hidden"
              >
                <div className="relative flex items-center justify-between px-5 py-4 border-b border-border-strong bg-background p-halftone overflow-hidden">
                  <BrandLogo className="pointer-events-none absolute -right-4 -top-6 w-28 h-28 text-foreground/[0.045] -rotate-[12deg]" />
                  <div className="relative z-10 flex items-center gap-2.5 text-foreground">
                    <IconUploadCloud className="w-5 h-5 text-foreground" />
                    <h3 className="text-[16px] font-black italic uppercase tracking-tight">
                      Mass Import
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setImportMenuOpen(false)}
                    aria-label="Close Mass Import modal"
                    className="relative z-10 inline-flex items-center justify-center w-8 h-8 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white game-diamond drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] active:scale-95 transition-[transform,background-color] cursor-pointer"
                  >
                    <IconClose className="w-4 h-4 game-undiamond" />
                  </button>
                </div>

                <div className="p-5 flex flex-col gap-4">
                  <p className="text-[13px] text-muted-foreground leading-relaxed">
                    Paste your unit list below. We&apos;ll automatically match
                    unit names and amounts (e.g.{" "}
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
                    className="w-full h-[120px] bg-input border border-border-strong rounded-[2px] p-3 text-base sm:text-[13px] text-foreground outline-none focus:border-foreground focus:shadow-[3px_3px_0_color-mix(in_srgb,var(--foreground)_14%,transparent)] resize-none custom-scrollbar transition-[border-color,box-shadow]"
                  />

                  <div className="min-h-[60px] bg-background p-halftone rounded-[2px] p-3 border border-border-strong flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-black text-muted-foreground uppercase tracking-[0.16em]">
                        ◆ Detected Units
                      </span>
                      <span className="p-skew px-2 py-0.5 bg-foreground text-background text-[10px] font-mono font-black tabular-nums">
                        <span className="p-unskew block leading-none">
                          {parsedImportItems.length} Found
                        </span>
                      </span>
                    </div>
                    {parsedImportItems.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {parsedImportItems.map((item, i) => (
                          <span
                            key={i}
                            className="p-skew text-[10px] font-mono font-black bg-card text-foreground border border-border-strong px-2 py-0.5 truncate max-w-[140px]"
                          >
                            <span className="p-unskew block leading-none">
                              ×{item.qty} {item.name}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] font-mono text-muted-foreground italic mt-1">
                        Paste or type units above to preview...
                      </span>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-border-strong bg-background flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setImportMenuOpen(false)}
                    className="p-skew p-hard-press px-4 py-2 text-[11px] font-black italic uppercase tracking-wider text-foreground bg-card hover:bg-muted border border-border-strong focus-visible:outline-none cursor-pointer"
                  >
                    <span className="p-unskew block">Cancel</span>
                  </button>
                  <AsyncButton
                    preserveTransform
                    onClick={executeMassImport}
                    isLoading={isImporting}
                    loadingAnnouncement="Importing..."
                    disabled={parsedImportItems.length === 0 || isImporting}
                    className="p-skew p-hard-press p-hard-shadow-sm px-5 h-9 rounded-[1px] text-[11px] font-black italic uppercase tracking-wider text-background bg-foreground border border-foreground disabled:bg-muted disabled:text-muted-foreground disabled:border-border-strong flex items-center gap-2 focus-visible:outline-none cursor-pointer"
                  >
                    <span className="p-unskew flex items-center gap-1.5">
                      <IconCheck className="w-3.5 h-3.5" /> Import Items
                    </span>
                  </AsyncButton>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inspect Modal */}
      <AnimatePresence>
        {inspectTarget && (() => {
          const inspectTier = getTier(inspectTarget.master);
          const inspectTierColor =
            TIER_CONFIG[inspectTier]?.badgeColor || "#71717a";
          const inspectContrast = getContrastTextColor(inspectTierColor);
          const inspectStatusCfg = inspectTarget.master.status
            ? GRID_STATUS_CFG[
                inspectTarget.master.status as keyof typeof GRID_STATUS_CFG
              ]
            : undefined;
          const isOC =
            inspectTarget.master.value === "owner" ||
            inspectTarget.master.valueDisplay === "Owner's Choice" ||
            inspectTarget.master.valueDisplay === "O/C";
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
            <motion.div
              key="vault-inspect-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, pointerEvents: "auto" }}
              exit={{ opacity: 0, pointerEvents: "none" }}
              transition={{ duration: prefersReduced ? 0.01 : 0.15 }}
              className="fixed inset-0 z-[100000] flex flex-col justify-end md:justify-center md:items-center p-0 md:p-5"
            >
              <div
                className="absolute inset-0 bg-black/84 p-slash-bg"
                onClick={() => setInspectTarget(null)}
              />
              <motion.div
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, y: 18, scale: 0.97, rotate: -0.35 }
                }
                animate={
                  prefersReduced
                    ? { opacity: 1 }
                    : { opacity: 1, y: 0, scale: 1, rotate: 0 }
                }
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, y: 12, scale: 0.98 }
                }
                transition={{
                  duration: prefersReduced ? 0.01 : 0.22,
                  ease: MOTION_EASING_ARRAY.easeOut,
                }}
                className="relative z-10 w-full md:max-w-[720px] max-h-[92dvh] flex flex-col"
              >
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute inset-0 translate-x-[8px] translate-y-[8px] bg-foreground/15 border border-foreground/30 p-panel pointer-events-none"
                />
                <div
                  ref={inspectDialogRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label={`Inspect ${inspectTarget.master.name}`}
                  className="relative w-full max-h-[92dvh] overflow-y-auto custom-scrollbar bg-card md:p-panel border-t md:border border-border-strong flex flex-col"
                >
                  <div
                    aria-hidden="true"
                    className="hidden md:block h-[2px] w-full bg-foreground shrink-0"
                  />

                  {/* Halftone Monochrome Header */}
                  <div className="relative px-5 py-4 shrink-0 flex items-center justify-between gap-4 border-b border-border-strong bg-background p-halftone">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 overflow-hidden pointer-events-none"
                    >
                      <BrandLogo className="absolute right-10 -top-8 w-36 h-36 text-foreground/[0.045] -rotate-[12deg]" />
                    </div>

                    <div className="relative z-10 flex flex-col min-w-0 gap-1">
                      <div className="flex items-center gap-2 text-[9.5px] font-mono uppercase tracking-[0.16em] text-muted-foreground">
                        <span className="text-foreground">◆</span>
                        <span>Inspect Unit</span>
                        <span className="opacity-40">/</span>
                        <span
                          className="p-skew px-1.5 py-[1px] font-black text-[9px]"
                          style={{
                            backgroundColor: inspectTierColor,
                            color: inspectContrast,
                          }}
                        >
                          <span className="p-unskew block leading-none">
                            {inspectTier}
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-foreground text-[19px] sm:text-[23px] font-black italic uppercase tracking-tight truncate leading-none">
                          {inspectTarget.master.name}
                        </h2>
                        {inspectStatusCfg && (
                          <span
                            className="game-skew game-sheen text-[9.5px] font-mono font-bold uppercase px-2 py-0.5 rounded-[2px] tracking-wider inline-flex items-center select-none"
                            style={{
                              background: inspectStatusCfg.bg,
                              color: "#ffffff",
                              border: `1px solid ${inspectStatusCfg.border}`,
                              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 6px color-mix(in srgb, ${inspectStatusCfg.bg} 32%, transparent)`,
                            }}
                          >
                            <span className="game-unskew flex items-center gap-1 leading-none game-text-outline">
                              <StatusIcon status={inspectTarget.master.status} />
                              <span>{inspectStatusCfg.label}</span>
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground truncate">
                        {inspectTarget.master.subtitle || "Official Unit"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setInspectTarget(null)}
                      aria-label="Close inspect modal"
                      className="relative z-10 inline-flex items-center justify-center w-8 h-8 bg-[#b91c1c] hover:bg-[#dc2626] text-white border border-[#f87171]/60 active:scale-95 transition-[transform,background-color] shrink-0 cursor-pointer game-diamond drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] focus-visible:outline-none ml-2"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="w-4 h-4 game-undiamond"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                      >
                        <path d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5" />
                      </svg>
                    </button>
                  </div>

                  {/* Split-Showcase Body */}
                  <div className="relative p-5 grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-5 items-start bg-card">
                    {/* Left Column: Tilted Cutout Portrait Showcase */}
                    <div className="relative w-full max-w-[205px] mx-auto sm:mx-0 sm:-rotate-[2deg]">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 translate-x-[5px] translate-y-[5px] bg-foreground/18 border border-foreground/30 p-cut-sm pointer-events-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setIsImageLightboxOpen(true);
                        }}
                        title="Inspect full unit image"
                        aria-label={`Inspect full image for ${inspectTarget.master.name}`}
                        className="group relative z-10 w-full aspect-square p-cut-sm overflow-hidden bg-[#0b0c0e] border-2 border-border-strong p-zine-hover cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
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
                        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/88 to-transparent z-20 pointer-events-none" />
                        <div className="absolute bottom-2 inset-x-2.5 z-30 flex items-center justify-between text-[9.5px] font-mono font-black italic uppercase tracking-wider text-white/95 pointer-events-none">
                          <span>View Full</span>
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-3.5 h-3.5"
                          >
                            <path d="M10 2h4v4M14 2l-4.5 4.5M6 14H2v-4M2 14l4.5-4.5" />
                          </svg>
                        </div>
                      </button>
                    </div>

                    {/* Right Column: Stats + Quantity + Actions */}
                    <div className="flex flex-col gap-3 min-w-0">
                      <div className="grid grid-cols-3 gap-px bg-border-strong border border-border-strong p-cut-sm overflow-hidden">
                        <div className="bg-background p-halftone p-2.5 flex flex-col min-w-0">
                          <span className="text-[8.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground truncate">
                            Unit Value
                          </span>
                          <span
                            className={`text-[14px] font-black font-mono mt-0.5 tabular-nums truncate ${
                              isOC
                                ? "bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent italic"
                                : "text-foreground italic"
                            }`}
                          >
                            {isOC ? "O/C" : inspectValLabel}
                          </span>
                          {vaultView !== "wishlist" && !isOC && (
                            <span className="text-[9.5px] text-muted-foreground font-mono tabular-nums truncate">
                              Sum{" "}
                              {(
                                getUnitConservativeValue(inspectTarget.master) *
                                inspectTarget.item.quantity
                              ).toLocaleString()}
                            </span>
                          )}
                        </div>

                        <div className="bg-background p-halftone p-2.5 flex flex-col min-w-0">
                          <span className="text-[8.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground truncate">
                            Rarity
                          </span>
                          <span className="text-[15px] font-black italic font-mono text-foreground mt-0.5 tabular-nums">
                            {inspectTarget.master.rarity ?? "N/A"}
                            <span className="text-[10.5px] text-muted-foreground not-italic font-normal">
                              /20
                            </span>
                          </span>
                        </div>

                        <div className="bg-background p-halftone p-2.5 flex flex-col min-w-0">
                          <span className="text-[8.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground truncate">
                            Liquidity
                          </span>
                          <span className="text-[13px] font-black italic font-mono text-foreground mt-0.5 uppercase truncate">
                            {inspectTarget.master.liquidity ?? "Average"}
                          </span>
                        </div>
                      </div>

                      {vaultView !== "wishlist" && (
                        <div className="flex items-center justify-between bg-background px-3.5 py-2.5 border border-border-strong p-cut-sm md:rotate-[0.25deg]">
                          <span className="text-[10.5px] font-mono font-black uppercase tracking-wider text-muted-foreground">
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
                            <span className="font-mono font-black text-foreground tabular-nums">
                              ×{inspectTarget.item.quantity}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={inspectTarget.item.is_pinned}
                          onClick={() => handleSendToAnalyzer("give")}
                          className="p-skew p-hard-press p-hard-shadow-sm flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider text-background bg-foreground border border-foreground disabled:bg-muted disabled:text-muted-foreground disabled:border-border-strong focus-visible:outline-none cursor-pointer"
                        >
                          <span className="p-unskew flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-[#FAA61A] inline-block shrink-0" />
                            <IconArrowUpCircle className="w-3.5 h-3.5" /> To Give
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={inspectTarget.item.is_pinned}
                          onClick={() => handleSendToAnalyzer("get")}
                          className="p-skew p-hard-press flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider text-foreground bg-background hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground disabled:bg-muted disabled:text-muted-foreground focus-visible:outline-none cursor-pointer"
                        >
                          <span className="p-unskew flex items-center gap-1.5">
                            <IconArrowDownCircle className="w-3.5 h-3.5" /> To Get
                          </span>
                        </button>
                      </div>

                      {!isReadOnly && vaultView !== "wishlist" && !inspectTarget.item.is_pinned && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("medium");
                            const targetId = inspectTarget.master.id;
                            setInspectTarget(null);
                            openSelfVaultFinder([targetId]);
                          }}
                          className="p-skew p-hard-press w-full flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider text-foreground bg-background hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground focus-visible:outline-none cursor-pointer"
                        >
                          <span className="p-unskew flex items-center gap-1.5">
                            <GiUpgrade className="w-3.5 h-3.5" /> Open In Trade
                            Finder
                          </span>
                        </button>
                      )}

                      {isReadOnly &&
                        vaultView !== "wishlist" &&
                        !inspectTarget.item.is_pinned &&
                        viewingUserId && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("medium");
                              const targetId = inspectTarget.master.id;
                              setInspectTarget(null);
                              openOtherVaultFinder({
                                targetUser: {
                                  id: viewingUserId,
                                  username:
                                    viewingUsername ||
                                    viewedProfileData?.username ||
                                    "Trader",
                                  avatarUrl: viewedProfileData?.avatar_url,
                                  discordId: viewedProfileData?.discord_id,
                                },
                                otherVaultItems: viewedVaultItems,
                                seedUnitIds: [targetId],
                              });
                            }}
                            className="p-skew p-hard-press p-hard-shadow-sm w-full flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider text-background bg-foreground border border-foreground focus-visible:outline-none cursor-pointer"
                          >
                            <span className="p-unskew flex items-center gap-1.5">
                              <GiUpgrade className="w-3.5 h-3.5" /> Make Offer
                              From My Vault
                            </span>
                          </button>
                        )}

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          const targetId = inspectTarget.master.id;
                          setInspectTarget(null);
                          openHistoryModal(targetId, "value");
                        }}
                        className="p-skew p-hard-press w-full flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider text-foreground bg-background hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground focus-visible:outline-none cursor-pointer"
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          <GiHourglass className="w-3.5 h-3.5" /> Unit History &
                          Analytics
                        </span>
                      </button>

                      {!isReadOnly &&
                        (vaultView === "wishlist" ? (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await handleQuickTransfer(inspectTarget.master.id);
                                setInspectTarget(null);
                              }}
                              className="p-skew p-hard-press p-hard-shadow-sm flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider text-background bg-foreground border border-foreground focus-visible:outline-none cursor-pointer"
                            >
                              <span className="p-unskew flex items-center gap-1.5">
                                <GiChest className="w-3.5 h-3.5" /> Move to Vault
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleRemove(inspectTarget.item, inspectTarget.master)
                              }
                              className="p-skew p-hard-press flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider text-muted-foreground hover:text-white bg-background hover:bg-[#b91c1c] border border-border-strong hover:border-[#b91c1c] focus-visible:outline-none cursor-pointer"
                            >
                              <span className="p-unskew flex items-center gap-1.5">
                                <IconTrash className="w-3.5 h-3.5" /> Remove
                              </span>
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleTogglePin(
                                  inspectTarget.item.unit_id,
                                  inspectTarget.item.is_pinned
                                )
                              }
                              className={`p-skew p-hard-press flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider border focus-visible:outline-none cursor-pointer ${
                                inspectTarget.item.is_pinned
                                  ? "bg-background text-[#FAA61A] border-[#FAA61A]/70"
                                  : "bg-background text-foreground border-border-strong hover:bg-foreground hover:text-background hover:border-foreground"
                              }`}
                            >
                              <span className="p-unskew flex items-center gap-1.5">
                                {inspectTarget.item.is_pinned ? (
                                  <GiPadlock className="w-3.5 h-3.5 fill-current" />
                                ) : (
                                  <IconPin className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {inspectTarget.item.is_pinned
                                    ? "Locked"
                                    : "Lock"}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleRemove(inspectTarget.item, inspectTarget.master)
                              }
                              className="p-skew p-hard-press flex items-center justify-center py-2 text-[11px] font-black italic uppercase tracking-wider text-muted-foreground hover:text-white bg-background hover:bg-[#b91c1c] border border-border-strong hover:border-[#b91c1c] focus-visible:outline-none cursor-pointer"
                            >
                              <span className="p-unskew flex items-center gap-1.5">
                                <IconTrash className="w-3.5 h-3.5" /> Remove
                              </span>
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div className="w-full h-[env(safe-area-inset-bottom)] md:hidden" />
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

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