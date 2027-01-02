// ================================================
// FILE: src/app/App.tsx
// ================================================

import {
  useState,
  useEffect,
  Suspense,
  lazy,
  useCallback,
  useRef,
} from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { FilterKey } from "../types";
import { useStickyState, isBoolean } from "../hooks/useStickyState";
import { useSEO } from "../hooks/useSEO";
import { AquaGuideOverlay } from "./components/guides/AquaGuideOverlay";
import { TopBar } from "./components/layout/TopBar";
import { SyncBanner } from "./components/layout/SyncBanner";
import { SecurityBanner } from "./components/layout/SecurityBanner";
import { WelcomeModal } from "./components/WelcomeModal";
import { MarketUpdateRecapModal } from "./components/MarketUpdateRecapModal";
import { ExternalLinkModal } from "./components/layout/ExternalLinkModal";
import { SplashScreen } from "./components/layout/SplashScreen";
import { AdComposerModal } from "./components/layout/AdComposerModal";
import { AdInteractionModal } from "./components/AdInteractionModal";
import { VaultTradeFinderModal } from "./components/InventoryChannel/VaultTradeFinderModal";
import { MiniProfilePopout } from "./components/layout/MiniProfilePopout";
import { LoginRecommendationModal } from "./components/layout/LoginRecommendationModal";
import { KeyboardShortcutsModal } from "./components/layout/KeyboardShortcutsModal";
import { useTradeStore } from "../store/useTradeStore";
import { useLayoutStore } from "../store/useLayoutStore";
import { HistoryModal } from "./components/MainCanvas/HistoryModal";

import { useAppBoot } from "../hooks/useAppBoot";
import { useGuideSystem } from "../hooks/useGuideSystem";
import { useGlobalEvents } from "../hooks/useGlobalEvents";
import { useMobileSwipe } from "../hooks/useMobileSwipe";
import { useAuthStore } from "../store/useAuthStore";
import { useNotificationStore } from "../store/useNotificationStore";
import { supabase } from "../lib/supabase";
import { logger } from "../lib/logger";

import { useNetworkSync } from "../hooks/useNetworkSync";
import { useValueListNotification } from "../hooks/useValueListNotification";
import { useUnits } from "../context/UnitContext";
import { useHistoryModalStore } from "../store/useHistoryModalStore";
import { GlobalToastContainer } from "./components/layout/GlobalToastContainer";
import { GlobalTooltip } from "./components/ui/GlobalTooltip";
import { GranularErrorBoundary } from "./components/shared/GranularErrorBoundary";

import { useCrossTabSync } from "../hooks/useCrossTabSync";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";

const TradeAnalyzerPanel = lazy(() =>
  import("./components/TradeAnalyzer").then((module) => ({
    default: module.TradeAnalyzerPanel,
  }))
);
const Sidebar = lazy(() =>
  import("./components/Sidebar").then((module) => ({ default: module.Sidebar }))
);
const MainCanvas = lazy(() =>
  import("./components/MainCanvas").then((module) => ({
    default: module.MainCanvas,
  }))
);
const HomeChannel = lazy(() =>
  import("./components/HomeChannel").then((module) => ({
    default: module.HomeChannel,
  }))
);
const TutorialChannel = lazy(() =>
  import("./components/TutorialChannel").then((module) => ({
    default: module.TutorialChannel,
  }))
);
const InventoryChannel = lazy(() =>
  import("./components/InventoryChannel").then((module) => ({
    default: module.InventoryChannel,
  }))
);
const TradingAdsChannel = lazy(() =>
  import("./components/TradingAdsChannel").then((module) => ({
    default: module.TradingAdsChannel,
  }))
);
const ExtraNoticesChannel = lazy(() =>
  import("./components/ExtraNoticesChannel").then((module) => ({
    default: module.ExtraNoticesChannel,
  }))
);
const LegalChannel = lazy(() =>
  import("./components/LegalChannel").then((module) => ({
    default: module.LegalChannel,
  }))
);
const AdminChannel = lazy(() =>
  import("./components/AdminChannel").then((module) => ({
    default: module.AdminChannel,
  }))
);
const NotificationsChannel = lazy(() =>
  import("./components/NotificationsChannel").then((module) => ({
    default: module.NotificationsChannel,
  }))
);
const ProfileChannel = lazy(() =>
  import("./components/ProfileChannel").then((module) => ({
    default: module.ProfileChannel,
  }))
);
const NotFoundChannel = lazy(() =>
  import("./components/NotFoundChannel").then((module) => ({
    default: module.NotFoundChannel,
  }))
);

const CHANNEL_INFO: Record<string, { title: string; subtitle: string }> = {
  home: {
    title: "Home",
    subtitle: "Value updates, announcements, and credits",
  },
  "value-list": {
    title: "Value List",
    subtitle: "Live ASTD unit values, demand tags, and tiers",
  },
  "trading-ads": {
    title: "Trading Ads",
    subtitle: "Community trade listings and direct Discord offers",
  },
  tutorial: {
    title: "Academy",
    subtitle: "Trading guides, mock trade battles, and slang",
  },
  inventory: {
    title: "My Vault",
    subtitle: "Your owned units, total value, and wishlist",
  },
  profile: {
    title: "Trader Profile",
    subtitle: "Your profile, active ads, trade journal, and settings",
  },
  users: {
    title: "Trader Profile",
    subtitle: "Trader profile, collection, and active ads",
  },
  notifications: {
    title: "Notifications",
    subtitle: "Replies, upvotes, and value updates",
  },
  "extra-notices": {
    title: "Extra Notices",
    subtitle: "Trading rules, warnings, and staff notes",
  },
  "terms-of-service": {
    title: "Terms of Service",
    subtitle: "Site rules and usage guidelines",
  },
  "privacy-policy": {
    title: "Privacy Policy",
    subtitle: "How your account and browser data are handled",
  },
  "admin-panel": {
    title: "Admin Panel",
    subtitle: "Moderation, user management, and activity logs",
  },
};

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const path = location.pathname.replace(/^\/+/, "");
  const activeChannel =
    path === ""
      ? "home"
      : path.startsWith("unit/")
      ? "value-list"
      : path.startsWith("users/")
      ? "users"
      : path;

  const setActiveChannel = useCallback(
    (id: string) => {
      navigate(`/${id}`);
    },
    [navigate]
  );

  const giveItems = useTradeStore((s) => s.giveItems);
  const getItems = useTradeStore((s) => s.getItems);
  const { profile, isLoading: isAuthLoading } = useAuthStore();
  const { units } = useUnits();

  useCrossTabSync();
  useKeyboardShortcuts();

  useEffect(() => {
    if (!location.pathname.startsWith("/unit/")) return;
    const rawTarget = decodeURIComponent(
      location.pathname.replace(/^\/unit\/?/, "")
    ).trim();
    if (!rawTarget || units.length === 0) return;

    const normalizedTarget = rawTarget.toLowerCase().replace(/-/g, "_");
    const matched = units.find(
      (u) =>
        u.id.toLowerCase() === rawTarget.toLowerCase() ||
        u.id.toLowerCase() === normalizedTarget ||
        u.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") ===
          rawTarget.toLowerCase() ||
        u.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") === normalizedTarget
    );

    if (matched) {
      useHistoryModalStore.getState().openModal(matched.id);
    }
  }, [location.pathname, units]);

  const { subscribe: subscribeToNotifications } = useNotificationStore();

  useValueListNotification();

  const {
    globalSearchQuery,
    setGlobalSearchQuery,
    bootChannel,
    globalCompactMode,
  } = useLayoutStore();

  const [tutorialTab, setTutorialTab] = useState<
    "sandbox" | "simulator" | "theory" | "dictionary"
  >("sandbox");
  const [activeTierFilter, setActiveTierFilter] = useStickyState<FilterKey>(
    "S",
    "astd_tier"
  );
  const [scrollToSection, setScrollToSection] = useState<{
    tier: string;
    sectionId: string;
  } | null>(null);
  const [isRosterOpen, setIsRosterOpen] = useStickyState(
    window.innerWidth >= 768,
    "astd_roster",
    isBoolean
  );
  const [isAnalyzerOpen, setIsAnalyzerOpen] = useStickyState(
    false,
    "astd_analyzer",
    isBoolean
  );
  const [loginModalChannel, setLoginModalChannel] = useState<string | null>(
    null
  );

  const { bootStage, isMobile } = useAppBoot();
  const hasRoutedBootChannel = useRef(false);

  useNetworkSync();

  useEffect(() => {
    if (globalCompactMode) {
      document.documentElement.setAttribute("data-density", "compact");
    } else {
      document.documentElement.removeAttribute("data-density");
    }
  }, [globalCompactMode]);

  const {
    guideState,
    setGuideState,
    completedGuides,
    setCompletedGuides,
    startGuide,
    nextStep,
    prevStep,
    endGuide,
  } = useGuideSystem({
    setActiveChannel,
    bootStage,
  });

  useEffect(() => {
    if (bootStage === "complete" && !hasRoutedBootChannel.current) {
      hasRoutedBootChannel.current = true;
      if (location.pathname === "/" || location.pathname === "") {
        const target =
          bootChannel === "last-used"
            ? localStorage.getItem("astd_last_route") || "/value-list"
            : `/${bootChannel}`;
        navigate(target, { replace: true });
      }
    }
  }, [bootStage, bootChannel, location.pathname, navigate]);

  useEffect(() => {
    if (bootStage === "complete" && location.pathname !== "/") {
      localStorage.setItem("astd_last_route", location.pathname);
    }
  }, [location.pathname, bootStage]);

  const [dismissedLoginRecs, setDismissedLoginRecs] = useState<
    Record<string, boolean>
  >(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("astd_dismissed_login_recs") || "{}"
      );
    } catch (err) {
      logger.warn(
        "ASTD-UI-017",
        "Failed to parse dismissed login recommendations from sessionStorage",
        {
          scope: "App",
          action: "readDismissedLoginRecs",
          error: err,
        }
      );
      return {};
    }
  });

  const handleDismissLoginRec = useCallback(
    (channel?: string) => {
      const target = channel || loginModalChannel;
      setLoginModalChannel(null);
      if (target) {
        setDismissedLoginRecs((prev) => {
          const updated = { ...prev, [target]: true };
          try {
            sessionStorage.setItem(
              "astd_dismissed_login_recs",
              JSON.stringify(updated)
            );
          } catch (err) {
            logger.warn(
              "ASTD-UI-018",
              "Failed to persist dismissed login recommendations to sessionStorage",
              {
                scope: "App",
                action: "handleDismissLoginRec",
                error: err,
              }
            );
          }
          return updated;
        });
      }
    },
    [loginModalChannel]
  );

  useEffect(() => {
    if (bootStage !== "complete" || isAuthLoading) return;

    if (
      !profile &&
      (activeChannel === "inventory" || activeChannel === "trading-ads") &&
      !dismissedLoginRecs[activeChannel]
    ) {
      const timer = setTimeout(() => {
        setLoginModalChannel(activeChannel);
      }, 350);
      return () => clearTimeout(timer);
    } else {
      setLoginModalChannel(null);
    }
  }, [activeChannel, profile, isAuthLoading, bootStage, dismissedLoginRecs]);

  useEffect(() => {
    const targetId = profile?.id ?? null;
    subscribeToNotifications(targetId);

    return () => {
      useNotificationStore.getState().unsubscribe();
    };
  }, [profile?.id, subscribeToNotifications]);

  useEffect(() => {
    const handleStartGuest = () => startGuide("guest_tour", true);
    window.addEventListener("start-guest-tour", handleStartGuest);
    return () =>
      window.removeEventListener("start-guest-tour", handleStartGuest);
  }, [startGuide]);

  useEffect(() => {
    if (window.innerWidth < 768) {
      document.body.style.overflow = isRosterOpen ? "hidden" : "";
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isRosterOpen && window.innerWidth < 768) {
        setIsRosterOpen(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isRosterOpen, setIsRosterOpen]);

  const [banReason, setBanReason] = useState<string>(
    "Violation of Terms of Service."
  );
  const profileId = profile?.id ?? null;
  const profileRole = profile?.role ?? null;
  useEffect(() => {
    if (profileId && profileRole === "banned") {
      const getBanReason = async () => {
        const { data } = await supabase
          .from("moderation_logs")
          .select("reason")
          .eq("target_user_id", profileId)
          .order("created_at", { ascending: false })
          .limit(1);

        if (data && data.length > 0 && data[0].reason) {
          setBanReason(data[0].reason);
        }
      };
      void getBanReason();
    }
  }, [profileId, profileRole]);

  useGlobalEvents({
    setCompletedGuides,
    setActiveChannel,
    setIsRosterOpen,
    setIsAnalyzerOpen,
    setTutorialTab,
    setGuideState,
  });

  const { handleTouchStart, handleTouchEnd } = useMobileSwipe(
    isRosterOpen,
    setIsRosterOpen
  );

  const activeItemsCount =
    giveItems.reduce((acc, c) => acc + c.qty, 0) +
    getItems.reduce((acc, c) => acc + c.qty, 0);
  const isDictionaryActive =
    activeChannel === "tutorial" && tutorialTab === "dictionary";

  useEffect(() => {
    if (globalSearchQuery.trim().length > 0) {
      if (activeChannel !== "value-list") setActiveChannel("value-list");
      if (activeTierFilter !== "All") setActiveTierFilter("All");
      if (window.innerWidth < 768 && isRosterOpen) setIsRosterOpen(false);
    }
  }, [
    globalSearchQuery,
    activeTierFilter,
    setActiveTierFilter,
    isRosterOpen,
    setIsRosterOpen,
    activeChannel,
    setActiveChannel,
  ]);

  useEffect(() => {
    if (window.innerWidth < 768) setIsRosterOpen(false);
    const mq = window.matchMedia("(max-width: 767px)");
    const handleResize = (e: MediaQueryListEvent) => {
      if (e.matches) setIsRosterOpen(false);
    };
    mq.addEventListener("change", handleResize);
    return () => mq.removeEventListener("change", handleResize);
  }, [setIsRosterOpen]);

  const handleChannelChange = useCallback(
    (id: string) => {
      setActiveChannel(id);
      setGlobalSearchQuery("");
      if (window.innerWidth < 768) {
        setIsRosterOpen(false);
      }
      if (
        id === "value-list" &&
        guideState.type === "guest_tour" &&
        guideState.step === 1
      ) {
        setGuideState((prev) => ({ ...prev, step: 2 }));
      }
    },
    [
      setActiveChannel,
      setGlobalSearchQuery,
      guideState,
      setIsRosterOpen,
      setGuideState,
    ]
  );

  const handleThreadClick = useCallback(
    (tier: FilterKey, sectionId: string) => {
      const nextParams = new URLSearchParams(
        location.pathname === "/value-list" ? location.search : ""
      );
      if (tier === "S") {
        nextParams.delete("tier");
      } else {
        nextParams.set("tier", tier);
      }
      nextParams.delete("q");
      const queryStr = nextParams.toString();
      const targetUrl = queryStr ? `/value-list?${queryStr}` : "/value-list";

      setActiveTierFilter(tier);
      setGlobalSearchQuery("");
      if (`${location.pathname}${location.search}` !== targetUrl) {
        navigate(targetUrl);
      }
      if (window.innerWidth < 768) setIsRosterOpen(false);
      setScrollToSection({ tier, sectionId });
      setTimeout(() => setScrollToSection(null), 500);
    },
    [
      location.pathname,
      location.search,
      navigate,
      setActiveTierFilter,
      setIsRosterOpen,
      setGlobalSearchQuery,
    ]
  );

  const handleToggleAnalyzer = useCallback(() => {
    setIsAnalyzerOpen((prev) => !prev);
    if (guideState.type === "guest_tour" && guideState.step === 2) {
      setGuideState((prev) => ({ ...prev, step: 3 }));
    }
  }, [setIsAnalyzerOpen, guideState, setGuideState]);

  const channelBase = activeChannel.split("/")[0];
  const currentChannelInfo =
    CHANNEL_INFO[activeChannel] ||
    CHANNEL_INFO[channelBase === "users" ? "profile" : channelBase] || {
      title: activeChannel,
      subtitle: "",
    };

  useSEO({
    title: `ASTD Value List | ${
      currentChannelInfo.title === "Home"
        ? "All-Star Trading & Analytics"
        : currentChannelInfo.title
    }`,
    description:
      currentChannelInfo.subtitle ||
      "Calculate and analyze Roblox item trades with real-time value comparisons, live market data, demand insights, and customizable inventory management.",
  });

  const isGuestStep1 =
    guideState.type === "guest_tour" && guideState.step === 1;
  const isGuestStep2 =
    guideState.type === "guest_tour" && guideState.step === 2;
  const isGuestStep3 =
    guideState.type === "guest_tour" && guideState.step === 3;
  const isGuestStep4 =
    guideState.type === "guest_tour" && guideState.step === 4;

  const sidebarZ = isGuestStep1
    ? "!z-[100000] shadow-[15px_0_50px_rgba(0,0,0,0.8)] relative"
    : "z-[90] md:z-20";
  const mainContentZ = isGuestStep2
    ? "!z-[100000] relative shadow-[0_0_50px_rgba(0,0,0,0.8)]"
    : "z-10";
  const calcHeaderZ = isGuestStep3
    ? "!z-[99999] shadow-[0_0_50px_rgba(0,0,0,0.8)] relative"
    : "z-40";
  const analyzerZ = isGuestStep4
    ? "!z-[100000] shadow-[-20px_0_50px_rgba(0,0,0,0.8)]"
    : "z-50 xl:z-20";

  if (bootStage === "complete" && profile?.role === "banned") {
    return (
      <div className="flex flex-col items-center justify-center w-screen h-dvh bg-background text-foreground font-sans p-6 text-center select-none">
        <div className="w-16 h-16 rounded-full border-2 border-destructive/40 bg-destructive/10 text-destructive flex items-center justify-center text-2xl font-mono mb-5">
          ✕
        </div>
        <h1 className="text-[24px] font-semibold tracking-tight text-foreground mb-2">
          Account suspended
        </h1>
        <p className="text-muted-foreground text-[13.5px] max-w-md leading-relaxed mb-6">
          Your access to the ASTD Value List platform has been permanently
          revoked by the moderation team.
        </p>
        <div className="bg-card border border-border rounded-[10px] p-4 w-full max-w-md text-left mb-7">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
            Official reason
          </span>
          <p className="text-[13.5px] text-foreground font-medium leading-relaxed">
            &ldquo;{banReason}&rdquo;
          </p>
        </div>
        <a
          href="https://discord.gg/Q7JTvPUEM"
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-[13px] rounded-[6px] inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>Appeal in Discord</span>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            className="w-4 h-4 shrink-0"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 9v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h4" />
            <path d="M10 2h4v4" />
            <path d="M7 9L14 2" />
          </svg>
        </a>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @keyframes loadingBarProgress { 0% { transform: translateX(-100%); width: 30%; } 50% { transform: translateX(100%); width: 50%; } 100% { transform: translateX(350%); width: 30%; } }
        .animate-loading-bar { animation: loadingBarProgress 1.5s infinite ease-in-out; }
      `}</style>

      {bootStage !== "complete" && (
        <SplashScreen visible={bootStage === "loading"} />
      )}

      <div
        className="flex flex-col h-dvh overflow-hidden relative bg-background text-foreground"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative z-[95] shrink-0">
          <SecurityBanner />
          <SyncBanner />
        </div>

        <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <GlobalToastContainer isAnalyzerOpen={isAnalyzerOpen} />
        <GlobalTooltip />
        <WelcomeModal />
        <MarketUpdateRecapModal />
        <HistoryModal />
        <ExternalLinkModal />
        <AdComposerModal />
        <AdInteractionModal />
        <VaultTradeFinderModal />
        <KeyboardShortcutsModal />
        <LoginRecommendationModal
          isOpen={Boolean(
            loginModalChannel && bootStage === "complete" && !profile
          )}
          onClose={() => handleDismissLoginRec()}
          channelName={loginModalChannel || ""}
        />

        <AquaGuideOverlay
          guideState={guideState}
          onNext={nextStep}
          onPrev={prevStep}
          onEndGuide={endGuide}
          isAnalyzerOpen={isAnalyzerOpen}
        />

        <MiniProfilePopout />

        <Suspense fallback={null}>
          {isRosterOpen && (
            <div
              className="md:hidden absolute inset-0 bg-black/65 z-[85]"
              onClick={() => setIsRosterOpen(false)}
              aria-hidden="true"
            />
          )}

          <div
            className={`absolute md:relative top-0 bottom-0 left-0 flex-shrink-0 overflow-hidden transition-[width,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shadow-2xl md:shadow-none bg-sidebar ${
              isRosterOpen
                ? "w-[85vw] max-w-[264px] md:w-[236px] translate-x-0 border-r border-border"
                : "w-0 -translate-x-full md:translate-x-0"
            } ${sidebarZ}`}
          >
            <div className="w-[85vw] max-w-[264px] md:w-[236px] h-full">
              <Sidebar
                activeChannel={activeChannel}
                setActiveChannel={handleChannelChange}
                onThreadClick={handleThreadClick}
                onClose={() => setIsRosterOpen(false)}
                guideState={guideState}
              />
            </div>
          </div>

          <main
            className={`flex-1 flex flex-col min-w-0 bg-canvas-dots md:pb-0 pb-[84px] z-10 ${mainContentZ}`}
          >
            <div className={`relative ${calcHeaderZ}`}>
              <TopBar
                calcHeaderZ={calcHeaderZ}
                isRosterOpen={isRosterOpen}
                setIsRosterOpen={setIsRosterOpen}
                currentChannelInfo={currentChannelInfo}
                startGuide={(type) => startGuide(type, true)}
                handleToggleAnalyzer={handleToggleAnalyzer}
                isAnalyzerOpen={isAnalyzerOpen}
                isMainStep3={isGuestStep2}
                activeItemsCount={activeItemsCount}
                isDictionaryActive={isDictionaryActive}
              />
            </div>

            <div
              key={activeChannel}
              className="flex-1 flex flex-col overflow-hidden relative h-full"
            >
              <Routes>
                <Route
                  path="/home"
                  element={<HomeChannel guideState={guideState} />}
                />
                <Route
                  path="/tutorial"
                  element={
                    <TutorialChannel
                      startGuide={startGuide}
                      completedGuides={completedGuides}
                      activeTab={tutorialTab}
                      setActiveTab={setTutorialTab}
                    />
                  }
                />
                <Route
                  path="/value-list"
                  element={
                    <GranularErrorBoundary fallbackName="Live Value List">
                      <MainCanvas
                        activeTierFilter={activeTierFilter}
                        setActiveTierFilter={setActiveTierFilter}
                        searchQuery={globalSearchQuery}
                        setSearchQuery={setGlobalSearchQuery}
                        scrollToSection={scrollToSection}
                        startGuide={startGuide}
                        guideState={guideState}
                        isMobile={isMobile}
                      />
                    </GranularErrorBoundary>
                  }
                />
                <Route
                  path="/unit/:unitId"
                  element={
                    <GranularErrorBoundary fallbackName="Live Value List">
                      <MainCanvas
                        activeTierFilter={activeTierFilter}
                        setActiveTierFilter={setActiveTierFilter}
                        searchQuery={globalSearchQuery}
                        setSearchQuery={setGlobalSearchQuery}
                        scrollToSection={scrollToSection}
                        startGuide={startGuide}
                        guideState={guideState}
                        isMobile={isMobile}
                      />
                    </GranularErrorBoundary>
                  }
                />
                <Route
                  path="/inventory"
                  element={
                    <GranularErrorBoundary fallbackName="Inventory & Vault">
                      <InventoryChannel />
                    </GranularErrorBoundary>
                  }
                />
                <Route
                  path="/notifications"
                  element={<NotificationsChannel />}
                />
                <Route
                  path="/profile"
                  element={
                    <GranularErrorBoundary fallbackName="Trader Profile">
                      <ProfileChannel />
                    </GranularErrorBoundary>
                  }
                />
                <Route
                  path="/profile/:userId"
                  element={
                    <GranularErrorBoundary fallbackName="Trader Profile">
                      <ProfileChannel />
                    </GranularErrorBoundary>
                  }
                />
                <Route
                  path="/users/:userId"
                  element={
                    <GranularErrorBoundary fallbackName="Trader Profile">
                      <ProfileChannel />
                    </GranularErrorBoundary>
                  }
                />
                <Route
                  path="/users/:userId/profile"
                  element={
                    <GranularErrorBoundary fallbackName="Trader Profile">
                      <ProfileChannel />
                    </GranularErrorBoundary>
                  }
                />
                <Route
                  path="/trading-ads"
                  element={
                    <GranularErrorBoundary fallbackName="Live Trading Board">
                      <TradingAdsChannel />
                    </GranularErrorBoundary>
                  }
                />
                <Route
                  path="/extra-notices"
                  element={<ExtraNoticesChannel />}
                />
                <Route
                  path="/terms-of-service"
                  element={<LegalChannel type="tos" />}
                />
                <Route
                  path="/privacy-policy"
                  element={<LegalChannel type="privacy" />}
                />
                <Route path="/admin-panel" element={<AdminChannel />} />
                <Route path="*" element={<NotFoundChannel />} />
              </Routes>
            </div>
          </main>

          {isAnalyzerOpen && !isGuestStep4 && (
            <div
              className="hidden md:block xl:hidden absolute inset-0 bg-black/50 z-40"
              onClick={() => setIsAnalyzerOpen(false)}
              aria-hidden="true"
            />
          )}

          <GranularErrorBoundary fallbackName="Trade Analyzer">
            <TradeAnalyzerPanel
              isOpen={isAnalyzerOpen}
              onClose={() => setIsAnalyzerOpen(false)}
              guideState={guideState}
              startGuide={startGuide}
              analyzerZ={analyzerZ}
            />
          </GranularErrorBoundary>
        </Suspense>
        </div>
      </div>
    </>
  );
}