import React, { useState, useRef, useCallback, useMemo, memo, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { triggerHaptic } from "../../../data/helpers";
import {
  UserProfileData,
  BannerStyleType,
  TradingStanceType,
  getBannerCssStyle,
} from "../../../store/useProfileStore";
import { useAuthStore } from "../../../store/useAuthStore";
import { useToastStore } from "../../../store/useToastStore";
import { supabase } from "../../../lib/supabase";
import { UserAvatar } from "../shared/UserAvatar";
import { BrandLogo } from "../shared/BrandLogo";
import { logger } from "../../../lib/logger";
import { usePrefersReducedMotion } from "../../../lib/motionTokens";

const IconClose = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const IconCheck = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const IconRefresh = ({ className = "w-3 h-3" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
  </svg>
);

const IconUpload = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const IconTrash = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

export const BANNER_COLOR_SWATCHES = [
  { label: "Obsidian", hex: "#121214" },
  { label: "Discord Dark", hex: "#1e1f22" },
  { label: "Midnight Navy", hex: "#0f172a" },
  { label: "Dark Slate", hex: "#1e293b" },
  { label: "Charcoal", hex: "#18181b" },
  { label: "Deep Forest", hex: "#064e3b" },
  { label: "Royal Indigo", hex: "#1e1b4b" },
  { label: "Crimson Dark", hex: "#450a0a" },
];

export const ACCENT_COLOR_SWATCHES = [
  { label: "Blurple", hex: "#5865F2" },
  { label: "Emerald", hex: "#23a559" },
  { label: "Amber", hex: "#f59e0b" },
  { label: "Crimson", hex: "#ef4444" },
  { label: "Cyan", hex: "#06b6d4" },
  { label: "Violet", hex: "#a855f7" },
  { label: "Pink", hex: "#ec4899" },
  { label: "Sky Blue", hex: "#38bdf8" },
];

export const BANNER_STYLE_OPTIONS: { id: BannerStyleType; label: string }[] = [
  { id: "solid", label: "Flat Solid" },
  { id: "gradient", label: "Smooth Gradient" },
  { id: "carbon", label: "Carbon Fiber" },
  { id: "mesh", label: "Geometric Mesh" },
  { id: "waves", label: "Digital Waves" },
  { id: "circuit", label: "Circuit Board" },
  { id: "aurora", label: "Aurora Glow" },
  { id: "grid", label: "Grid Pattern" },
  { id: "stripes", label: "Diagonal Stripes" },
  { id: "dots", label: "Starfield Dots" },
  { id: "obsidian", label: "Obsidian Geo" },
  { id: "topography", label: "Topography" },
  { id: "cyber", label: "Matrix Dots" },
  { id: "constellation", label: "Constellation" },
];

export const TRADING_STANCE_OPTIONS: {
  id: TradingStanceType;
  label: string;
  desc: string;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    id: "open",
    label: "Open to Offers",
    desc: "Actively accepting fair trade offers",
    color: "#ffffff",
    bg: "#23a559",
    border: "rgba(255, 255, 255, 0.2)",
  },
  {
    id: "upgrading",
    label: "Upgrading Only",
    desc: "Trading multiple units up into higher tiers",
    color: "#ffffff",
    bg: "#d97706",
    border: "rgba(255, 255, 255, 0.2)",
  },
  {
    id: "downgrading",
    label: "Downgrading",
    desc: "Breaking down high-tier units for adds",
    color: "#ffffff",
    bg: "#0284c7",
    border: "rgba(255, 255, 255, 0.2)",
  },
  {
    id: "wishlist",
    label: "Hunting Wishlist",
    desc: "Primarily looking for Target Wishlist units",
    color: "#ffffff",
    bg: "#8b5cf6",
    border: "rgba(255, 255, 255, 0.2)",
  },
  {
    id: "afk",
    label: "AFK / Break",
    desc: "Slow responses or temporarily away",
    color: "#ffffff",
    bg: "#475569",
    border: "rgba(255, 255, 255, 0.2)",
  },
];

async function uploadBannerImage(dataUrl: string): Promise<string | null> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return null;

    const res = await fetch("/api/uploadBanner", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ imageBase64: dataUrl }),
    });

    if (res.ok) {
      const data = await res.json();
      if (typeof data.publicUrl === "string") {
        return data.publicUrl;
      }
    }
  } catch (err) {
    logger.warn("ASTD-PROF-001", "API banner upload failed, falling back to data URL", {
      scope: "ProfileCustomizerModal",
      action: "uploadBannerImage",
      error: err,
    });
  }
  return null;
}

interface LivePreviewCardProps {
  bannerColor: string;
  accentColor: string;
  bannerStyle: BannerStyleType;
  bannerImageUrl?: string;
  username: string;
  avatarUrl: string;
  discordId: string;
  robloxName: string;
  tradingStance: TradingStanceType;
  bio: string;
  isSyncingAvatar: boolean;
  onSyncAvatar: () => void;
}

const LivePreviewCard = memo(function LivePreviewCard({
  bannerColor,
  accentColor,
  bannerStyle,
  bannerImageUrl,
  username,
  avatarUrl,
  discordId,
  robloxName,
  tradingStance,
  bio,
  isSyncingAvatar,
  onSyncAvatar,
}: LivePreviewCardProps) {
  const bannerStyleCss = useMemo(
    () => getBannerCssStyle(bannerColor, accentColor, bannerStyle, bannerImageUrl),
    [bannerColor, accentColor, bannerStyle, bannerImageUrl]
  );

  const previewStance = useMemo(
    () => TRADING_STANCE_OPTIONS.find((s) => s.id === tradingStance) || TRADING_STANCE_OPTIONS[0],
    [tradingStance]
  );

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9.5px] font-black text-muted-foreground">01</span>
          <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-foreground">
            Live Preview
          </span>
        </div>
        {bannerImageUrl && (
          <span className="p-skew px-2 py-0.5 bg-foreground text-background text-[9px] font-mono font-black uppercase tracking-wider">
            <span className="p-unskew block leading-none">Custom</span>
          </span>
        )}
      </div>

      <div className="p-cut-sm border border-border-strong bg-card overflow-hidden p-hard-shadow-sm">
        <div
          className="h-[92px] w-full relative border-b border-border-strong"
          style={{
            ...bannerStyleCss,
            contain: "paint",
            willChange: "transform",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
        </div>

        <div className="px-4 pb-4 relative flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-2.5 -mt-8">
            <div className="flex items-end gap-3 min-w-0">
              <div className="relative shrink-0">
                <UserAvatar
                  avatarUrl={avatarUrl}
                  username={username}
                  discordId={discordId}
                  className="w-14 h-14 rounded-[2px] border-[3px] border-card bg-background shadow-md"
                  alt={username}
                />
              </div>
              <div className="flex flex-col pb-0.5 min-w-0">
                <span className="text-[15px] font-black italic uppercase tracking-tight text-foreground truncate leading-tight">
                  {username}
                </span>
                <span className="text-[10.5px] font-mono text-muted-foreground truncate">
                  {robloxName ? `Roblox: ${robloxName}` : "Trader"}
                </span>
              </div>
            </div>

            <span className="p-skew text-[9px] font-mono font-black uppercase tracking-wider px-2 py-1 border border-border-strong bg-background text-foreground shrink-0 select-none">
              <span className="p-unskew flex items-center gap-1.5 leading-none">
                <span
                  className="w-1.5 h-1.5 rotate-45 shrink-0"
                  style={{ backgroundColor: previewStance.bg }}
                />
                {previewStance.label}
              </span>
            </span>
          </div>

          {bio && (
            <p className="text-[12px] text-foreground/85 pt-2.5 border-t border-border line-clamp-2 leading-relaxed">
              {bio}
            </p>
          )}

          <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2 px-0.5">
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">
              Discord Avatar
            </span>
            <button
              type="button"
              onClick={onSyncAvatar}
              disabled={isSyncingAvatar}
              className="p-skew p-hard-press px-2.5 py-1 bg-background hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-[9.5px] font-mono font-black uppercase tracking-wider text-foreground cursor-pointer disabled:opacity-50"
            >
              <span className="p-unskew flex items-center gap-1.5 leading-none">
                <IconRefresh
                  className={`w-3 h-3 ${isSyncingAvatar ? "animate-spin" : ""}`}
                />
                <span>{isSyncingAvatar ? "Syncing..." : "Sync"}</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

interface BannerArtworkStudioProps {
  bannerColor: string;
  accentColor: string;
  bannerStyle: BannerStyleType;
  bannerImageUrl?: string;
  isProcessingBanner: boolean;
  onBannerColorChange: (hex: string) => void;
  onAccentColorChange: (hex: string) => void;
  onBannerStyleChange: (style: BannerStyleType) => void;
  onUploadClick: () => void;
  onRemoveCustomBanner: () => void;
}

const BannerArtworkStudio = memo(function BannerArtworkStudio({
  bannerColor,
  accentColor,
  bannerStyle,
  bannerImageUrl,
  isProcessingBanner,
  onBannerColorChange,
  onAccentColorChange,
  onBannerStyleChange,
  onUploadClick,
  onRemoveCustomBanner,
}: BannerArtworkStudioProps) {
  return (
    <div className="flex flex-col gap-5 p-4 sm:p-5 bg-background/75 p-cut-sm border border-border-strong">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9.5px] font-black text-muted-foreground">03</span>
          <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-foreground">
            Banner & Colors
          </span>
        </div>
        {bannerImageUrl && (
          <button
            type="button"
            onClick={onRemoveCustomBanner}
            className="text-[10px] font-mono font-black uppercase tracking-wider text-red-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <IconTrash className="w-3 h-3" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {/* Upload row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-0.5">
        <button
          type="button"
          onClick={onUploadClick}
          disabled={isProcessingBanner}
          className="p-skew p-hard-press p-hard-shadow-sm w-full sm:w-auto px-4 py-2 bg-foreground text-background text-[10.5px] font-black italic uppercase tracking-wider flex items-center justify-center cursor-pointer disabled:opacity-50 border border-foreground shrink-0"
        >
          <span className="p-unskew flex items-center gap-2 leading-none">
            <IconUpload className="w-3.5 h-3.5" />
            <span>
              {isProcessingBanner
                ? "Processing..."
                : bannerImageUrl
                ? "Replace Banner"
                : "Upload Banner"}
            </span>
          </span>
        </button>
        <span className="text-[10.5px] font-mono text-muted-foreground leading-snug">
          PNG, JPG, WebP · Max 4 MB (960×240)
        </span>
      </div>

      {/* Swatches with generous spacing */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
        <div className="flex flex-col gap-2">
          <span className="text-[9.5px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground">
            Banner Base
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {BANNER_COLOR_SWATCHES.map((sw) => {
              const active = bannerColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => onBannerColorChange(sw.hex)}
                  title={sw.label}
                  className={`w-7 h-7 rounded-[2px] border transition-transform duration-100 cursor-pointer ${
                    active
                      ? "ring-2 ring-foreground border-foreground scale-110"
                      : "border-border-strong hover:scale-105"
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[9.5px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground">
            Accent Trim
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_COLOR_SWATCHES.map((sw) => {
              const active = accentColor.toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => onAccentColorChange(sw.hex)}
                  title={sw.label}
                  className={`w-7 h-7 rounded-[2px] border transition-transform duration-100 cursor-pointer ${
                    active
                      ? "ring-2 ring-foreground border-foreground scale-110"
                      : "border-border-strong hover:scale-105"
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Pattern options with crisp breathing room */}
      <div className="flex flex-col gap-2.5 pt-1">
        <span className="text-[9.5px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground">
          Banner Pattern
        </span>
        <div className="flex flex-wrap gap-2 px-1">
          {BANNER_STYLE_OPTIONS.map((st) => {
            const active = bannerStyle === st.id && !bannerImageUrl;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onBannerStyleChange(st.id)}
                className={`p-skew p-hard-press px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider border cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                    : "bg-card border-border-strong text-muted-foreground hover:border-foreground hover:text-foreground"
                }`}
              >
                <span className="p-unskew block leading-none">{st.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});

interface TradingStanceSelectorProps {
  tradingStance: TradingStanceType;
  onStanceChange: (stance: TradingStanceType) => void;
}

const TradingStanceSelector = memo(function TradingStanceSelector({
  tradingStance,
  onStanceChange,
}: TradingStanceSelectorProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <span className="font-mono text-[9.5px] font-black text-muted-foreground">02</span>
        <label className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-foreground">
          Trading Stance
        </label>
      </div>
      {/* Clean stacked vertical Persona command menu — zero orphan cards */}
      <div className="flex flex-col gap-2 px-1">
        {TRADING_STANCE_OPTIONS.map((st, idx) => {
          const active = tradingStance === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onStanceChange(st.id)}
              className={`relative p-skew text-left w-full border transition-colors cursor-pointer ${
                active
                  ? "text-background border-foreground p-hard-shadow-sm"
                  : "bg-card text-foreground border-border-strong hover:border-foreground"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="profile-stance-plate"
                  transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  className="absolute inset-0 bg-foreground"
                />
              )}
              <div className="p-unskew relative z-10 px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`font-mono text-[9.5px] font-black shrink-0 ${
                      active ? "text-background/65" : "text-muted-foreground"
                    }`}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rotate-45 shrink-0 border border-black/25"
                    style={{ backgroundColor: st.bg }}
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] font-black italic uppercase tracking-wider leading-tight truncate">
                      {st.label}
                    </span>
                    <span
                      className={`text-[10.5px] truncate mt-0.5 ${
                        active ? "text-background/75" : "text-muted-foreground"
                      }`}
                    >
                      {st.desc}
                    </span>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rotate-45 shrink-0 border ${
                    active
                      ? "bg-background border-background"
                      : "border-muted-foreground/50 bg-transparent"
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
});

interface ProfileCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileData: UserProfileData;
  onSave: (updates: {
    bio: string;
    roblox_username: string;
    banner_color: string;
    accent_color: string;
    banner_style: BannerStyleType;
    banner_image_url?: string;
    trading_stance: TradingStanceType;
    hide_view_count: boolean;
  }) => Promise<void>;
  isSaving: boolean;
}

const ProfileCustomizerContent = memo(function ProfileCustomizerContent({
  onClose,
  profileData,
  onSave,
  isSaving,
}: ProfileCustomizerModalProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [bio, setBio] = useState(profileData.bio || "");
  const [robloxName, setRobloxName] = useState(profileData.roblox_username || "");
  const [bannerColor, setBannerColor] = useState(profileData.banner_color || "#121214");
  const [accentColor, setAccentColor] = useState(profileData.accent_color || "#5865F2");
  const [bannerStyle, setBannerStyle] = useState<BannerStyleType>(
    profileData.banner_style || "gradient"
  );
  const [bannerImageUrl, setBannerImageUrl] = useState<string | undefined>(
    profileData.banner_image_url
  );
  const [tradingStance, setTradingStance] = useState<TradingStanceType>(
    profileData.trading_stance || "open"
  );
  const [hideViewCount, setHideViewCount] = useState(profileData.hide_view_count || false);
  const [isSyncingAvatar, setIsSyncingAvatar] = useState(false);
  const [isProcessingBanner, setIsProcessingBanner] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleBannerFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
      if (!allowedTypes.includes(file.type.toLowerCase())) {
        useToastStore.getState().addToast(
          "Invalid file type. Please upload a PNG, JPG, or WebP image.",
          "error"
        );
        return;
      }

      if (file.size > 4 * 1024 * 1024) {
        useToastStore.getState().addToast(
          "Image is too large. Maximum upload size is 4 MB.",
          "error"
        );
        return;
      }

      setIsProcessingBanner(true);
      const reader = new FileReader();

      reader.onload = (event) => {
        const img = new Image();
        img.onload = async () => {
          try {
            const canvas = document.createElement("canvas");
            const targetWidth = 960;
            const targetHeight = 240;

            canvas.width = targetWidth;
            canvas.height = targetHeight;
            const ctx = canvas.getContext("2d");

            if (!ctx) {
              throw new Error("Could not initialize 2D canvas context.");
            }

            ctx.fillStyle = bannerColor || "#121214";
            ctx.fillRect(0, 0, targetWidth, targetHeight);

            const imgAspect = img.width / img.height;
            const targetAspect = targetWidth / targetHeight;
            let renderW = targetWidth;
            let renderH = targetHeight;
            let offsetX = 0;
            let offsetY = 0;

            if (imgAspect > targetAspect) {
              renderW = targetHeight * imgAspect;
              offsetX = (targetWidth - renderW) / 2;
            } else {
              renderH = targetWidth / imgAspect;
              offsetY = (targetHeight - renderH) / 2;
            }

            ctx.drawImage(img, offsetX, offsetY, renderW, renderH);

            let dataUrl = canvas.toDataURL("image/webp", 0.84);
            if (!dataUrl.startsWith("data:image/webp")) {
              dataUrl = canvas.toDataURL("image/jpeg", 0.84);
            }

            setBannerImageUrl(dataUrl);
            triggerHaptic("success");
            useToastStore.getState().addToast(
              "Banner processed and applied to preview.",
              "success"
            );

            const cdnUrl = await uploadBannerImage(dataUrl);
            if (cdnUrl) {
              setBannerImageUrl(cdnUrl);
            }
          } catch (err) {
            logger.error("ASTD-PROF-006", "Failed to process banner image in ProfileCustomizerModal", {
              scope: "ProfileCustomizerModal",
              action: "handleFileChange",
              error: err,
            });
            useToastStore.getState().addToast(
              "Could not process banner image. Please try another image.",
              "error"
            );
          } finally {
            setIsProcessingBanner(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
          }
        };

        img.onerror = () => {
          setIsProcessingBanner(false);
          useToastStore.getState().addToast(
            "Failed to decode image file. Please try another.",
            "error"
          );
        };

        if (typeof event.target?.result === "string") {
          img.src = event.target.result;
        }
      };

      reader.onerror = () => {
        setIsProcessingBanner(false);
        useToastStore.getState().addToast("Could not read file.", "error");
      };

      reader.readAsDataURL(file);
    },
    [bannerColor]
  );

  const handleRemoveCustomBanner = useCallback(() => {
    triggerHaptic("light");
    setBannerImageUrl(undefined);
  }, []);

  const handleBannerColorChange = useCallback((hex: string) => {
    triggerHaptic("light");
    setBannerColor(hex);
  }, []);

  const handleAccentColorChange = useCallback((hex: string) => {
    triggerHaptic("light");
    setAccentColor(hex);
  }, []);

  const handleBannerStyleChange = useCallback((st: BannerStyleType) => {
    triggerHaptic("light");
    setBannerStyle(st);
    setBannerImageUrl(undefined);
  }, []);

  const handleStanceChange = useCallback((stance: TradingStanceType) => {
    triggerHaptic("light");
    setTradingStance(stance);
  }, []);

  const handleSyncDiscordAvatar = useCallback(async () => {
    triggerHaptic("medium");
    setIsSyncingAvatar(true);
    try {
      await useAuthStore.getState().syncDiscordAvatar();
    } finally {
      setIsSyncingAvatar(false);
    }
  }, []);

  const handleSave = async () => {
    triggerHaptic("medium");
    let finalBannerUrl = bannerImageUrl;

    if (finalBannerUrl && finalBannerUrl.startsWith("data:image/")) {
      const cdnUrl = await uploadBannerImage(finalBannerUrl);
      if (cdnUrl) {
        finalBannerUrl = cdnUrl;
      }
    }

    await onSave({
      bio: bio.trim(),
      roblox_username: robloxName.trim(),
      banner_color: bannerColor,
      accent_color: accentColor,
      banner_style: bannerStyle,
      banner_image_url: finalBannerUrl,
      trading_stance: tradingStance,
      hide_view_count: hideViewCount,
    });
  };

  return (
    <motion.div
      key="profile-customizer-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, pointerEvents: "auto" }}
      exit={{ opacity: 0, pointerEvents: "none" }}
      transition={{ duration: reducedMotion ? 0.01 : 0.12 }}
      className="fixed inset-0 z-[1000000] flex items-center justify-center p-3 sm:p-6 bg-black/80 font-sans select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-profile-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={
          reducedMotion
            ? { opacity: 0 }
            : { opacity: 0, y: 10 }
        }
        animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        exit={
          reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
        }
        transition={
          reducedMotion
            ? { duration: 0.01 }
            : { duration: 0.15, ease: [0.16, 1, 0.3, 1] }
        }
        style={{ willChange: "transform, opacity" }}
        className="relative w-full max-w-[960px] max-h-[92dvh] flex flex-col"
      >
        {/* Hard cutout offset backing frame */}
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[7px] translate-y-[7px] bg-foreground/15 border border-foreground/25 p-slash-bg p-panel"
        />

        <div className="relative bg-card border border-border-strong p-cut-sm sm:p-panel w-full max-h-[92dvh] flex flex-col shadow-[0_32px_90px_-24px_rgba(0,0,0,0.92)] overflow-hidden">
          <div aria-hidden="true" className="h-[2px] w-full bg-foreground shrink-0" />

          {/* Modal Header with proper close button breathing room */}
          <div className="relative overflow-hidden px-5 sm:px-7 py-4 bg-background p-halftone border-b border-border-strong flex items-center justify-between shrink-0 gap-4">
            <div
              aria-hidden="true"
              className="pointer-events-none select-none hidden sm:block absolute right-14 -top-12 opacity-[0.06] -rotate-12 text-foreground"
            >
              <BrandLogo className="w-44 h-44" />
            </div>

            <div className="relative z-10 flex flex-col min-w-0 gap-0.5">
              <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                <span>Edit Profile</span>
              </div>
              <h3
                id="customize-profile-title"
                className="text-lg sm:text-[22px] text-foreground font-black italic uppercase tracking-tight leading-none truncate"
              >
                Customize Profile
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="relative z-10 game-diamond w-8 h-8 mr-1.5 flex items-center justify-center bg-[#b91c1c] hover:bg-[#dc2626] text-white border border-[#f87171]/60 transition-[transform,background-color] active:scale-95 cursor-pointer shrink-0 drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)]"
              aria-label="Close customizer"
            >
              <IconClose className="w-4 h-4 game-undiamond" />
            </button>
          </div>

          {/* Spacious 2-Column Asymmetric Body */}
          <div className="flex flex-col lg:grid lg:grid-cols-[44%_56%] overflow-y-auto overflow-x-hidden custom-scrollbar flex-1 min-h-0">
            <input
              ref={fileInputRef}
              id="profile-banner-file-input"
              name="banner_file"
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              onChange={handleBannerFileSelect}
              className="hidden"
              aria-label="Upload custom banner image"
            />

            {/* Left Column: Live Preview + Trading Stance Menu */}
            <div className="p-5 sm:p-6 bg-background/70 p-halftone lg:border-r border-b lg:border-b-0 border-border-strong flex flex-col gap-6 shrink-0">
              <LivePreviewCard
                bannerColor={bannerColor}
                accentColor={accentColor}
                bannerStyle={bannerStyle}
                bannerImageUrl={bannerImageUrl}
                username={profileData.username}
                avatarUrl={profileData.avatar_url}
                discordId={profileData.discord_id}
                robloxName={robloxName}
                tradingStance={tradingStance}
                bio={bio}
                isSyncingAvatar={isSyncingAvatar}
                onSyncAvatar={handleSyncDiscordAvatar}
              />

              <TradingStanceSelector
                tradingStance={tradingStance}
                onStanceChange={handleStanceChange}
              />
            </div>

            {/* Right Column: Artwork, Identity, Privacy */}
            <div className="p-5 sm:p-6 flex flex-col gap-6 bg-card">
              <BannerArtworkStudio
                bannerColor={bannerColor}
                accentColor={accentColor}
                bannerStyle={bannerStyle}
                bannerImageUrl={bannerImageUrl}
                isProcessingBanner={isProcessingBanner}
                onBannerColorChange={handleBannerColorChange}
                onAccentColorChange={handleAccentColorChange}
                onBannerStyleChange={handleBannerStyleChange}
                onUploadClick={() => fileInputRef.current?.click()}
                onRemoveCustomBanner={handleRemoveCustomBanner}
              />

              {/* Identity Fields */}
              <div className="flex flex-col gap-4 p-4 sm:p-5 bg-background/75 p-cut-sm border border-border-strong">
                <div className="flex items-center gap-2 pb-2.5 border-b border-border">
                  <span className="font-mono text-[9.5px] font-black text-muted-foreground">04</span>
                  <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-foreground">
                    Profile & Bio
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="profile-bio-textarea"
                      className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground cursor-pointer"
                    >
                      About Me
                    </label>
                    <span className="text-[10px] font-mono font-bold text-muted-foreground tabular-nums">
                      {bio.length} / 190
                    </span>
                  </div>
                  <textarea
                    id="profile-bio-textarea"
                    name="bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    maxLength={190}
                    placeholder="Trading goals, timezone, or preferred offers..."
                    className="w-full bg-card border border-border-strong rounded-[2px] p-3 text-base sm:text-[13px] text-foreground placeholder:text-muted-foreground outline-none resize-none h-24 focus:border-foreground transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="profile-roblox-username-input"
                    className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground cursor-pointer"
                  >
                    Roblox Username
                  </label>
                  <input
                    id="profile-roblox-username-input"
                    name="roblox_username"
                    type="text"
                    value={robloxName}
                    onChange={(e) => setRobloxName(e.target.value)}
                    placeholder="Your Roblox username (optional)..."
                    className="w-full bg-card border border-border-strong rounded-[2px] px-3.5 py-2.5 text-base sm:text-[13px] text-foreground placeholder:text-muted-foreground outline-none focus:border-foreground transition-colors"
                  />
                </div>
              </div>

              {/* Privacy Switch */}
              <button
                type="button"
                onClick={() => setHideViewCount(!hideViewCount)}
                className={`flex items-center justify-between gap-4 w-full p-4 p-cut-sm border text-left transition-colors cursor-pointer ${
                  hideViewCount
                    ? "bg-popover border-foreground p-hard-shadow-sm"
                    : "bg-background/75 border-border-strong hover:border-foreground"
                }`}
              >
                <div className="flex flex-col min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[9.5px] font-black text-muted-foreground">05</span>
                    <span className="text-[11.5px] font-black italic uppercase tracking-wider text-foreground leading-tight">
                      Hide Profile Views
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground font-medium mt-1 leading-snug">
                    Only you can see your view count and vault stats.
                  </span>
                </div>
                <div
                  className={`p-skew w-10 h-5 p-0.5 border transition-colors shrink-0 flex items-center ${
                    hideViewCount
                      ? "bg-foreground border-foreground justify-end"
                      : "bg-card border-border-strong justify-start"
                  }`}
                >
                  <div
                    className={`w-3.5 h-3.5 transition-colors ${
                      hideViewCount ? "bg-background" : "bg-muted-foreground"
                    }`}
                  />
                </div>
              </button>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-5 sm:px-7 py-3.5 border-t border-border-strong bg-background flex items-center justify-between gap-3 shrink-0">
            <span className="hidden sm:flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-widest text-muted-foreground">
              <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                ESC
              </kbd>
              Close
            </span>

            <div className="flex items-center gap-2.5 ml-auto px-0.5">
              <button
                type="button"
                onClick={onClose}
                className="p-skew p-hard-press px-4 py-2 bg-card hover:bg-popover text-foreground border border-border-strong hover:border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block leading-none">Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="p-skew p-hard-press p-hard-shadow-sm px-5 py-2 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider flex items-center disabled:opacity-50 cursor-pointer"
              >
                <span className="p-unskew flex items-center gap-1.5 leading-none">
                  {isSaving ? (
                    <span>Saving...</span>
                  ) : (
                    <>
                      <IconCheck className="w-3.5 h-3.5" />
                      <span>Save Profile</span>
                    </>
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
});

export const ProfileCustomizerModal = memo(function ProfileCustomizerModal(
  props: ProfileCustomizerModalProps
) {
  return (
    <AnimatePresence>
      {props.isOpen && (
        <ProfileCustomizerContent
          key="profile-customizer-modal"
          {...props}
        />
      )}
    </AnimatePresence>
  );
});
