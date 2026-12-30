import { create } from "zustand";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { isSupabaseCircuitOpen, supabase } from "../lib/supabase";
import { TradeCard } from "../types";
import DOMPurify from "dompurify";
import { get as getIdb, set as setIdb } from "idb-keyval";
import { useToastStore } from "./useToastStore";
import { useProfileStore } from "./useProfileStore";
import { useAuthStore } from "./useAuthStore";
import { logger } from "../lib/logger";

export interface TradingAd {
  id: string;
  user_id: string;
  ad_type: "standard" | "lf_offers" | "inventory";
  give_items: TradeCard[];
  get_items: TradeCard[];
  note: string;
  created_at: string;
  expires_at: string;
  profiles?: {
    username: string;
    avatar_url: string;
    role: string;
    discord_id: string;
    status: "online" | "dnd" | "invisible" | "offline";
  };
}

interface FetchHistoryOptions {
  isOwner: boolean;
  adHistoryPublic?: boolean;
  privateAdIds?: string[];
}

export interface CreateAdInput {
  user_id?: string;
  userId?: string;
  ad_type?: "standard" | "lf_offers" | "inventory" | string;
  adType?: "standard" | "lf_offers" | "inventory" | string;
  give_items?: TradeCard[];
  giveItems?: TradeCard[];
  get_items?: TradeCard[];
  getItems?: TradeCard[];
  note?: string;
  expires_at?: string;
  expiresAt?: string;
  ttlHours?: number;
  ttl?: number;
}

interface CreateAdResult {
  error: unknown;
  queued?: boolean;
}

interface TradingAdsState {
  ads: TradingAd[];
  userAdHistory: TradingAd[];
  isLoading: boolean;
  isLoadingHistory: boolean;
  fetchAds: (options?: { force?: boolean }) => Promise<void>;
  fetchUserAdHistory: (
    userId: string,
    options: FetchHistoryOptions
  ) => Promise<void>;
  subscribeToAds: () => () => void;
  deleteAd: (id: string) => Promise<boolean>;
  restoreDeletedAd: (ad: TradingAd) => Promise<boolean>;
  repostAd: (ad: TradingAd) => Promise<boolean>;
  createAd: (adData: CreateAdInput) => Promise<CreateAdResult>;
  fetchAdById: (id: string) => Promise<TradingAd | null>;
}

const MAX_ACTIVE_ADS_REGULAR = 3;
const AD_POST_COOLDOWN_MS = 15 * 60 * 1000;

const containsPhishingOrLink = (text: string) => {
  const normalized = text.normalize("NFKD").toLowerCase();
  const stripped = normalized
    .replace(/[\u200B-\u200D\uFEFF\u200E\u200F\u202A-\u202E]/g, "")
    .replace(/(\s|\[|\]|\(|\)|\{|\}|\*|_|-|~|`|\||\\|\/)+/g, "")
    .replace(/[аа]/g, "a")
    .replace(/[оо]/g, "o")
    .replace(/[ее]/g, "e")
    .replace(/[сс]/g, "c")
    .replace(/dot/g, ".");

  const aggressivePattern =
    /(https?:|www\.|[a-z0-9]+\.(com|net|org|gg|ru|io|me|co|xyz|to|link|tk)|discord\.gg|discordgg|t\.me|bit\.ly)/i;

  return aggressivePattern.test(stripped);
};

let tradingAdsChannelToken = 0;
let inFlightAdsFetch: Promise<void> | null = null;
let lastAdsFetchedAt = 0;
let adsErrorCooldownUntil = 0;

const ADS_FETCH_TTL_MS = 20_000;
const ADS_ERROR_COOLDOWN_MS = 30_000;

export const useTradingAdsStore = create<TradingAdsState>((set, get) => ({
  ads: [],
  userAdHistory: [],
  isLoading: true,
  isLoadingHistory: false,

  fetchAds: async (options) => {
    const force = Boolean(options?.force);
    if (
      isSupabaseCircuitOpen() ||
      (!force && Date.now() < adsErrorCooldownUntil)
    ) {
      set({ isLoading: false });
      return;
    }

    if (
      !force &&
      lastAdsFetchedAt > 0 &&
      Date.now() - lastAdsFetchedAt < ADS_FETCH_TTL_MS
    ) {
      set({ isLoading: false });
      return;
    }

    if (!force && inFlightAdsFetch) {
      return inFlightAdsFetch;
    }

    const task = (async () => {
      set({ isLoading: true });
      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from("trading_ads")
        .select(
          `
          *,
          profiles!trading_ads_user_id_fkey(username, avatar_url, role, discord_id, status)
        `
        )
        .gt("expires_at", now)
        .order("created_at", { ascending: false });

      if (error) {
        adsErrorCooldownUntil = Date.now() + ADS_ERROR_COOLDOWN_MS;
        logger.error("ASTD-ADS-001", "Error fetching ads from database", {
          scope: "useTradingAdsStore",
          action: "fetchAds",
          error,
        });
        set({ isLoading: false });
        return;
      }

      if (data) {
        lastAdsFetchedAt = Date.now();
        adsErrorCooldownUntil = 0;
        set({ ads: data as TradingAd[], isLoading: false });
      } else {
        set({ isLoading: false });
      }
    })().finally(() => {
      inFlightAdsFetch = null;
    });

    inFlightAdsFetch = task;
    return task;
  },

  fetchUserAdHistory: async (userId: string, options: FetchHistoryOptions) => {
    if (
      !userId ||
      (!options.isOwner && options.adHistoryPublic === false) ||
      isSupabaseCircuitOpen() ||
      Date.now() < adsErrorCooldownUntil
    ) {
      set({ userAdHistory: [], isLoadingHistory: false });
      return;
    }

    set({ isLoadingHistory: true });

    const { data, error } = await supabase
      .from("trading_ads")
      .select(
        `
        *,
        profiles!trading_ads_user_id_fkey(username, avatar_url, role, discord_id, status)
      `
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      logger.error("ASTD-ADS-002", "Error fetching user ad history", {
        scope: "useTradingAdsStore",
        action: "fetchUserAdHistory",
        metadata: { userId },
        error,
      });
      set({ userAdHistory: [], isLoadingHistory: false });
      return;
    }

    let records = (data || []) as TradingAd[];

    if (!options.isOwner && Array.isArray(options.privateAdIds) && options.privateAdIds.length > 0) {
      const hiddenSet = new Set(options.privateAdIds);
      records = records.filter((ad) => !hiddenSet.has(ad.id));
    }

    set({ userAdHistory: records, isLoadingHistory: false });
  },

  subscribeToAds: () => {
    tradingAdsChannelToken += 1;
    const currentToken = tradingAdsChannelToken;

    try {
      for (const ch of supabase.getChannels()) {
        if (
          ch.topic.startsWith("realtime:trading-ads-") ||
          ch.topic.startsWith("realtime:profiles-status-")
        ) {
          void supabase.removeChannel(ch);
        }
      }
    } catch {}

    let adsChannel: RealtimeChannel | null = null;
    let profilesChannel: RealtimeChannel | null = null;

    if (isSupabaseCircuitOpen()) {
      return () => {};
    }

    const handleRestricted = () => {
      if (adsChannel) {
        const ch = adsChannel;
        adsChannel = null;
        void supabase.removeChannel(ch);
      }
      if (profilesChannel) {
        const ch = profilesChannel;
        profilesChannel = null;
        void supabase.removeChannel(ch);
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("supabase-project-restricted", handleRestricted);
    }

    try {
      adsChannel = supabase
        .channel(`trading-ads-${currentToken}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "trading_ads" },
          (payload) => {
            const { eventType, new: newRecord, old: oldRecord } = payload;

            if (eventType === "INSERT") {
              supabase
                .from("trading_ads")
                .select(
                  `*, profiles!trading_ads_user_id_fkey(username, avatar_url, role, discord_id, status)`
                )
                .eq("id", newRecord.id)
                .single()
                .then(({ data, error }) => {
                  if (!error && data) {
                    set((state) => ({ ads: [data as TradingAd, ...state.ads] }));
                  }
                });
            } else if (eventType === "DELETE") {
              set((state) => ({
                ads: state.ads.filter((ad) => ad.id !== oldRecord.id),
                userAdHistory: state.userAdHistory.filter(
                  (ad) => ad.id !== oldRecord.id
                ),
              }));
            } else if (eventType === "UPDATE") {
              set((state) => ({
                ads: state.ads.map((ad) =>
                  ad.id === newRecord.id ? { ...ad, ...newRecord } : ad
                ),
                userAdHistory: state.userAdHistory.map((ad) =>
                  ad.id === newRecord.id ? { ...ad, ...newRecord } : ad
                ),
              }));
            }
          }
        )
        .subscribe();
    } catch {}

    try {
      profilesChannel = supabase
        .channel(`profiles-status-${currentToken}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "profiles" },
          (payload) => {
            if (payload.new?.id) {
              useProfileStore
                .getState()
                .updateLocalProfile(payload.new.id, {
                  status: payload.new.status,
                });
            }
            set((state) => ({
              ads: state.ads.map((ad) =>
                ad.user_id === payload.new.id && ad.profiles
                  ? {
                      ...ad,
                      profiles: { ...ad.profiles, status: payload.new.status },
                    }
                  : ad
              ),
              userAdHistory: state.userAdHistory.map((ad) =>
                ad.user_id === payload.new.id && ad.profiles
                  ? {
                      ...ad,
                      profiles: { ...ad.profiles, status: payload.new.status },
                    }
                  : ad
              ),
            }));
          }
        )
        .subscribe();
    } catch {}

    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener(
          "supabase-project-restricted",
          handleRestricted
        );
      }
      if (adsChannel) void supabase.removeChannel(adsChannel);
      if (profilesChannel) void supabase.removeChannel(profilesChannel);
    };
  },

  createAd: async (adData: CreateAdInput) => {
    const rawNote = String(adData.note || "").slice(0, 500);
    if (containsPhishingOrLink(rawNote)) {
      useToastStore
        .getState()
        .addToast(
          "External links and invite URLs are strictly prohibited in trade notes.",
          "error"
        );
      return { error: new Error("Phishing or external link detected in note.") };
    }

    const payload: {
      user_id?: string;
      ad_type: "standard" | "lf_offers" | "inventory";
      give_items: TradeCard[];
      get_items: TradeCard[];
      note: string;
      expires_at: string;
    } = {
      ad_type: "standard",
      give_items: [],
      get_items: [],
      note: "",
      expires_at: "",
    };
    const {
      data: { session },
    } = await supabase.auth.getSession();
    payload.user_id = session?.user?.id || adData.user_id || adData.userId;

    if (!payload.user_id) {
      useToastStore
        .getState()
        .addToast("Sign in with Discord to publish a trade listing.", "warning");
      return { error: new Error("Authentication required.") };
    }

    const callerProfile = useAuthStore.getState().profile;
    const isStaff = Boolean(
      callerProfile?.role &&
        ["mod", "admin", "master"].includes(callerProfile.role.toLowerCase())
    );

    if (!isStaff) {
      let localPendingCount = 0;
      try {
        const offlineQueue =
          ((await getIdb("astd_offline_ads")) as Array<{
            user_id?: string;
          }> | null) || [];
        if (Array.isArray(offlineQueue)) {
          localPendingCount = offlineQueue.filter(
            (item) =>
              item && typeof item === "object" && item.user_id === payload.user_id
          ).length;
        }
      } catch {}

      let serverActiveCount = 0;
      if (navigator.onLine) {
        const { count } = await supabase
          .from("trading_ads")
          .select("id", { count: "exact", head: true })
          .eq("user_id", payload.user_id)
          .gt("expires_at", new Date().toISOString());

        if (typeof count === "number") {
          serverActiveCount = count;
        }
      }

      if (serverActiveCount + localPendingCount >= MAX_ACTIVE_ADS_REGULAR) {
        const msg =
          localPendingCount > 0
            ? `Listing limit reached: ${serverActiveCount} active + ${localPendingCount} queued = ${MAX_ACTIVE_ADS_REGULAR} max.`
            : "Listing limit reached: Regular users can have at most 3 active listings simultaneously.";
        useToastStore.getState().addToast(msg, "warning");
        return { error: new Error(msg) };
      }

      let lastTime = 0;
      try {
        const localTime = Number(
          localStorage.getItem(`astd_last_ad_posted_${payload.user_id}`) || 0
        );
        if (!isNaN(localTime) && localTime > 0) {
          lastTime = localTime;
        }
      } catch {}

      if (navigator.onLine) {
        const { data: recentAds } = await supabase
          .from("trading_ads")
          .select("created_at")
          .eq("user_id", payload.user_id)
          .order("created_at", { ascending: false })
          .limit(1);

        if (recentAds && recentAds.length > 0) {
          const dbTime = new Date(recentAds[0].created_at).getTime();
          if (dbTime > lastTime) {
            lastTime = dbTime;
          }
        }
      }

      if (lastTime > 0) {
        const timeDiff = Date.now() - lastTime;
        if (timeDiff < AD_POST_COOLDOWN_MS) {
          const remainingMs = AD_POST_COOLDOWN_MS - timeDiff;
          const totalSecs = Math.ceil(remainingMs / 1000);
          const mins = Math.floor(totalSecs / 60);
          const secs = totalSecs % 60;
          const timerStr = `${mins}m ${secs}s`;
          useToastStore
            .getState()
            .addToast(
              `Listing cooldown active. Please wait ${timerStr} before posting another ad.`,
              "warning"
            );
          return {
            error: new Error(
              `Listing cooldown active. Wait ${timerStr} before posting.`
            ),
          };
        }
      }
    }

    const validTypes = ["standard", "lf_offers", "inventory"] as const;
    const requestedType = adData.ad_type || adData.adType || "standard";
    payload.ad_type = (validTypes as readonly string[]).includes(requestedType)
      ? (requestedType as "standard" | "lf_offers" | "inventory")
      : "standard";

    const rawGive: TradeCard[] = Array.isArray(adData.give_items)
      ? adData.give_items
      : Array.isArray(adData.giveItems)
        ? adData.giveItems
        : [];
    const rawGet: TradeCard[] = Array.isArray(adData.get_items)
      ? adData.get_items
      : Array.isArray(adData.getItems)
        ? adData.getItems
        : [];

    payload.give_items = rawGive.slice(0, 20);
    payload.get_items = rawGet.slice(0, 20);

    payload.note = DOMPurify.sanitize(rawNote, {
      ALLOWED_TAGS: [],
      ALLOWED_ATTR: [],
    });

    const rawExpires = adData.expires_at || adData.expiresAt;
    if (rawExpires) {
      payload.expires_at = rawExpires;
    } else {
      const hours = Math.min(24, Math.max(1, Number(adData.ttlHours || adData.ttl || 24)));
      const exp = new Date();
      exp.setHours(exp.getHours() + hours);
      payload.expires_at = exp.toISOString();
    }

    if (!navigator.onLine) {
      try {
        const queue: Array<Record<string, unknown>> =
          ((await getIdb("astd_offline_ads")) as Array<
            Record<string, unknown>
          > | null) || [];
        queue.push({ ...payload, _queuedAt: Date.now() });
        await setIdb("astd_offline_ads", queue);

        try {
          localStorage.setItem(
            `astd_last_ad_posted_${payload.user_id}`,
            Date.now().toString()
          );
        } catch {}

        useToastStore
          .getState()
          .addToast(
            "Offline. Your listing is queued and will publish automatically when you reconnect.",
            "info"
          );
        return { error: null, queued: true };
      } catch (queueErr) {
        return { error: queueErr as Error };
      }
    }

    // CHANGED: Use RPC instead of direct INSERT to bypass RLS
    const { error } = await supabase.rpc("create_trading_ad", {
      p_ad_type: payload.ad_type,
      p_give_items: payload.give_items,
      p_get_items: payload.get_items,
      p_note: payload.note,
      p_expires_at: payload.expires_at,
    });

    if (error) {
      logger.error("ASTD-ADS-007", "Error posting ad to database", {
        scope: "useTradingAdsStore",
        action: "createAd",
        metadata: { userId: payload.user_id },
        error,
      });
      return { error };
    }

    try {
      localStorage.setItem(
        `astd_last_ad_posted_${payload.user_id}`,
        Date.now().toString()
      );
    } catch {}

    return { error: null, queued: false };
  },

  fetchAdById: async (id: string) => {
    if (!id) return null;
    const inAds = get().ads.find((a) => a.id === id);
    if (inAds) return inAds;
    const inHistory = get().userAdHistory.find((a) => a.id === id);
    if (inHistory) return inHistory;

    const { data, error } = await supabase
      .from("trading_ads")
      .select(
        `
        *,
        profiles!trading_ads_user_id_fkey(username, avatar_url, role, discord_id, status)
      `
      )
      .eq("id", id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }
    return data as TradingAd;
  },

  deleteAd: async (id: string) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      useToastStore
        .getState()
        .addToast("You must be signed in to delete an ad.", "error");
      return false;
    }

    const deletedAd = get().ads.find(a => a.id === id) || get().userAdHistory.find(a => a.id === id);
    const currentAds = get().ads;
    const currentHistory = get().userAdHistory;
    
    set({
      ads: currentAds.filter((ad) => ad.id !== id),
      userAdHistory: currentHistory.filter((ad) => ad.id !== id),
    });

    const { error } = await supabase
      .from("trading_ads")
      .delete()
      .eq("id", id);

    if (error) {
      logger.error("ASTD-ADS-009", "Error deleting ad from database", {
        scope: "useTradingAdsStore",
        action: "deleteAd",
        metadata: { id },
        error,
      });
      set({ ads: currentAds, userAdHistory: currentHistory });
      useToastStore
        .getState()
        .addToast("Unable to delete ad. Please try again.", "error");
      return false;
    }

    if (deletedAd) {
      useToastStore.getState().addToast("Trade ad deleted.", "info", {
        action: {
          label: "Undo",
          onClick: () => {
            void get().restoreDeletedAd(deletedAd);
          }
        }
      });
    }

    return true;
  },

  restoreDeletedAd: async (ad: TradingAd) => {
    const { data, error } = await supabase.rpc("restore_trading_ad", {
      p_ad_id: ad.id,
    });

    if (error || data !== true) {
      logger.error("ASTD-ADS-010", "Error restoring deleted ad", {
        scope: "useTradingAdsStore",
        action: "restoreDeletedAd",
        metadata: { adId: ad.id },
        error: error || undefined,
      });
      useToastStore.getState().addToast(
        "Failed to restore ad. The undo window may have expired or the active-ad limit may have been reached.",
        "error"
      );
      return false;
    }

    await get().fetchAds({ force: true });
    await get().fetchUserAdHistory(ad.user_id, { isOwner: true });
    useToastStore.getState().addToast("Trade ad restored.", "success");
    return true;
  },

  repostAd: async (ad: TradingAd) => {
    if (!navigator.onLine) {
      useToastStore
        .getState()
        .addToast(
          "Reposting requires an active connection. Try again when you're back online.",
          "warning"
        );
      return false;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user || session.user.id !== ad.user_id) {
      useToastStore
        .getState()
        .addToast("You can only repost your own trade ads.", "error");
      return false;
    }

    const newExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const result = await get().createAd({
      user_id: session.user.id,
      ad_type: ad.ad_type,
      give_items: ad.give_items,
      get_items: ad.get_items,
      note: ad.note,
      expires_at: newExpires,
    });

    if (result.error) {
      useToastStore
        .getState()
        .addToast("Could not repost trade ad. Check rate limits.", "error");
      return false;
    }

    if (result.queued) {
      useToastStore
        .getState()
        .addToast(
          "Repost queued. It will publish automatically when you reconnect.",
          "info"
        );
      return true;
    }

    await get().deleteAd(ad.id);
    await get().fetchAds();
    await get().fetchUserAdHistory(session.user.id, { isOwner: true });
    useToastStore
      .getState()
      .addToast("Trade ad reposted to the live board for 24h!", "success");
    return true;
  },
}));
