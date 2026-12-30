import { useState, useEffect } from "react";
import { useAuthStore } from "../store/useAuthStore";
import { useInventoryStore } from "../store/useInventoryStore";
import { hasAcceptedCurrentLegalVersion } from "../data/legal";
import { logger } from "../lib/logger";

export type BootStage =
  | "loading"
  | "tension"
  | "strike"
  | "fracture"
  | "complete";

function shouldSkipBootSplash(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return Boolean(
      hasAcceptedCurrentLegalVersion() ||
        localStorage.getItem("astd_welcome_completed") ||
        localStorage.getItem("astd_last_route") ||
        sessionStorage.getItem("astd_boot_seen")
    );
  } catch {
    return true;
  }
}

export function useAppBoot() {
  const [bootStage, setBootStage] = useState<BootStage>(() =>
    shouldSkipBootSplash() ? "complete" : "loading"
  );
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );

  const initializeAuth = useAuthStore((s) => s.initialize);
  const fetchInventory = useInventoryStore((s) => s.fetchInventory);
  const fetchWishlist = useInventoryStore((s) => s.fetchWishlist);
  const profile = useAuthStore((s) => s.profile);

  // Layout & Auth Initialization
  useEffect(() => {
    initializeAuth();
    const checkMobile = (width: number) => setIsMobile(width < 768);
    checkMobile(window.innerWidth);

    const observer = new ResizeObserver((entries) => {
      if (entries[0]) checkMobile(entries[0].contentRect.width);
    });
    observer.observe(document.body);

    return () => observer.disconnect();
  }, [initializeAuth]);

  const profileId = profile?.id ?? null;

  // Inventory & Wishlist Sync
  useEffect(() => {
    if (profileId) {
      void fetchInventory(profileId);
      void fetchWishlist(profileId);
    }
  }, [profileId, fetchInventory, fetchWishlist]);

  // Fast Boot & Deferred Idle Route Preloading
  useEffect(() => {
    try {
      sessionStorage.setItem("astd_boot_seen", "1");
    } catch {
      // Ignore storage access errors
    }

    const preloadCore = Promise.all([
      import("../app/components/Sidebar"),
      import("../app/components/MainCanvas"),
      import("../app/components/TradeAnalyzer"),
    ]);

    if (bootStage === "complete") {
      // Returning user: boot is already complete; warm secondary chunks during idle time
      const idleTimer = window.setTimeout(() => {
        void Promise.all([
          preloadCore,
          import("../app/components/HomeChannel"),
          import("../app/components/InventoryChannel"),
          import("../app/components/TradingAdsChannel"),
        ]).catch(() => {});
      }, 600);
      return () => window.clearTimeout(idleTimer);
    }

    let cancelled = false;
    preloadCore
      .then(() => {
        if (cancelled) return;
        setBootStage("strike");
        window.setTimeout(() => {
          if (cancelled) return;
          setBootStage("fracture");
          window.setTimeout(() => {
            if (!cancelled) setBootStage("complete");
          }, 180);
        }, 140);
      })
      .catch((err) => {
        logger.warn("ASTD-BOOT-003", "Preloading core route components failed", {
          scope: "useAppBoot",
          action: "preloadRoutes",
          error: err,
        });
        if (!cancelled) setBootStage("complete");
      });

    return () => {
      cancelled = true;
    };
  }, [bootStage]);

  return { bootStage, isMobile };
}
