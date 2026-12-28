import React, { useState, useRef, useCallback, useMemo, memo } from "react";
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
import { logger } from "../../../lib/logger";

// Clean Discord-style SVG Icons
const IconClose = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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

// Curated solid swatches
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
  { id: "grid", label: "Tactical Grid" },
  { id: "stripes", label: "Diagonal Stripes" },
  { id: "dots", label: "Starfield Dots" },
  { id: "obsidian", label: "Obsidian Geo" },
  { id: "topography", label: "Topography" },
  { id: "cyber", label: "Cyber Matrix" },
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
    desc: "Actively accepting all fair trade offers",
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

// ============================================================================
// MEMOIZED SUB-COMPONENTS (Eliminate parent re-render lag)
// ============================================================================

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
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-black italic uppercase tracking-wider text-muted-foreground">
          Preview
        </span>
      </div>
      <div
        className="game-chamfer border-2 border-border bg-card overflow-hidden shadow-lg"
        style={{ borderTop: `4px solid ${accentColor}` }}
      >
        {/* Banner Area (No transition-all: stops laggy background gradient reflows) */}
        <div
          className="h-[88px] w-full relative border-b-2 border-border"
          style={{
            ...bannerStyleCss,
            contain: "paint",
            willChange: "transform",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          {bannerImageUrl && (
            <span className="game-skew absolute top-2.5 right-3 text-[10px] font-black italic uppercase tracking-wider px-2.5 py-0.5 bg-black/80 text-white border border-white/25 select-none">
              <span className="game-unskew block game-text-outline">Custom Banner</span>
            </span>
          )}
        </div>

        {/* Profile Bar Area */}
        <div className="px-4 pb-4 relative flex flex-col gap-2.5">
          <div className="flex items-end justify-between gap-3 -mt-8">
            <div className="flex items-end gap-3 min-w-0">
              <UserAvatar
                avatarUrl={avatarUrl}
                username={username}
                discordId={discordId}
                className="w-14 h-14 game-chamfer-sm border-[3px] border-card bg-popover shadow-md shrink-0"
                alt={username}
              />
              <div className="flex flex-col pb-0.5 min-w-0">
                <span className="text-[15px] font-black italic uppercase tracking-tight text-foreground truncate leading-tight">
                  {username}
                </span>
                <span className="text-[11px] font-bold text-muted-foreground truncate">
                  {robloxName ? `Roblox: ${robloxName}` : "Trader"}
                </span>
              </div>
            </div>

            <span
              className="game-skew game-sheen text-[10.5px] font-black italic uppercase tracking-wider px-3 py-1 border-2 shrink-0 select-none"
              style={{
                backgroundColor: previewStance.bg,
                color: previewStance.color,
                borderColor: previewStance.border,
              }}
            >
              <span className="game-unskew block game-text-outline">
                {previewStance.label}
              </span>
            </span>
          </div>

          {bio && (
            <p className="text-[12px] text-foreground/90 pt-2 border-t-2 border-border line-clamp-2 leading-relaxed">
              {bio}
            </p>
          )}

          {/* Avatar Refresh Row */}
          <div className="pt-2 border-t-2 border-border flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Discord Avatar
            </span>
            <button
              type="button"
              onClick={onSyncAvatar}
              disabled={isSyncingAvatar}
              className="game-skew px-2.5 py-1 bg-primary/15 hover:bg-primary/25 border border-primary/40 text-[11px] font-black italic uppercase tracking-wider text-primary flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <span className="game-unskew flex items-center gap-1.5">
                <IconRefresh
                  className={`w-3 h-3 ${isSyncingAvatar ? "animate-spin" : ""}`}
                />
                <span>{isSyncingAvatar ? "Syncing…" : "Sync Avatar"}</span>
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
    <div className="flex flex-col gap-4 p-4 bg-popover/60 game-chamfer-sm border-2 border-border">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-black italic uppercase tracking-wider text-foreground">
          Banner & Colors
        </span>
        {bannerImageUrl && (
          <button
            type="button"
            onClick={onRemoveCustomBanner}
            className="text-[11px] font-black italic uppercase tracking-wider text-destructive hover:underline flex items-center gap-1 cursor-pointer"
          >
            <IconTrash className="w-3 h-3" />
            <span>Remove Banner</span>
          </button>
        )}
      </div>

      {/* Custom Image Upload Zone */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <button
          type="button"
          onClick={onUploadClick}
          disabled={isProcessingBanner}
          className="game-skew game-sheen w-full sm:w-auto px-4 py-2 bg-primary hover:brightness-110 text-primary-foreground text-[11.5px] font-black italic uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-[filter,transform] active:scale-95 shadow-sm disabled:opacity-50 border-2 border-white/20"
        >
          <span className="game-unskew flex items-center gap-2">
            <IconUpload className="w-3.5 h-3.5" />
            <span>
              {isProcessingBanner
                ? "Processing…"
                : bannerImageUrl
                ? "Replace Banner"
                : "Upload Banner"}
            </span>
          </span>
        </button>
        <span className="text-[11px] font-semibold text-muted-foreground text-center sm:text-left">
          PNG, JPG, WebP · Max 4 MB (960×240)
        </span>
      </div>

      {/* Banner & Accent Color Swatches */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-black italic uppercase tracking-wider text-muted-foreground">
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
                  className={`w-7 h-7 game-chamfer-sm border-2 transition-transform duration-100 cursor-pointer ${
                    active
                      ? "ring-2 ring-primary border-foreground scale-110"
                      : "border-border hover:scale-105"
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-black italic uppercase tracking-wider text-muted-foreground">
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
                  className={`w-7 h-7 game-chamfer-sm border-2 transition-transform duration-100 cursor-pointer ${
                    active
                      ? "ring-2 ring-primary border-foreground scale-110"
                      : "border-border hover:scale-105"
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Banner Pattern Styles */}
      <div className="flex flex-col gap-2 pt-1">
        <span className="text-[11px] font-black italic uppercase tracking-wider text-muted-foreground">
          Banner Pattern
        </span>
        <div className="flex flex-wrap gap-1.5">
          {BANNER_STYLE_OPTIONS.map((st) => {
            const active = bannerStyle === st.id && !bannerImageUrl;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onBannerStyleChange(st.id)}
                className={`px-3 py-1.5 game-chamfer-sm text-[11px] font-bold border-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card border-border text-foreground/85 hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {st.label}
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
    <div className="flex flex-col gap-2">
      <label className="text-[12px] font-black italic uppercase tracking-wider text-foreground">
        Trading Stance
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {TRADING_STANCE_OPTIONS.map((st) => {
          const active = tradingStance === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onStanceChange(st.id)}
              className={`p-3 game-chamfer-sm border-2 text-left flex flex-col gap-2 transition-colors cursor-pointer ${
                active
                  ? "bg-card border-primary"
                  : "bg-popover/60 border-border hover:border-primary/50"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className="game-skew game-sheen inline-flex items-center px-2.5 py-0.5 text-[10.5px] font-black italic uppercase tracking-wider text-white border-2"
                  style={{
                    backgroundColor: st.bg,
                    borderColor: st.border,
                  }}
                >
                  <span className="game-unskew block game-text-outline">
                    {st.label}
                  </span>
                </span>
                <span
                  className={`w-2.5 h-2.5 rotate-45 border-2 transition-colors ${
                    active
                      ? "bg-primary border-primary"
                      : "border-muted-foreground/40 bg-transparent"
                  }`}
                />
              </div>
              <span className="text-[11px] text-muted-foreground leading-snug">
                {st.desc}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

// ============================================================================
// MAIN CONTENT (Inner component to prevent Hook order crashes)
// ============================================================================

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
  // Local, isolated component state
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

  // Client-side Canvas Sanitization for Custom Banner Upload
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

            // Immediately apply to live preview for 0ms lag
            setBannerImageUrl(dataUrl);
            triggerHaptic("success");
            useToastStore.getState().addToast(
              "Banner processed & applied to live preview!",
              "success"
            );

            // Upload in background to Supabase Storage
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

    // If still in data URL format, attempt storage upload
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
    <div
      className="fixed inset-0 z-[1000000] flex items-center justify-center p-3 sm:p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-profile-title"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="bg-card border-2 border-border game-chamfer max-w-2xl w-full max-h-[92vh] flex flex-col relative shadow-2xl overflow-hidden z-10">
        {/* Modal Header */}
        <div className="game-header-bar relative overflow-hidden px-5 py-3 border-b-2 border-border flex items-center justify-between shrink-0">
          <div className="absolute inset-0 game-halftone pointer-events-none opacity-40" />
          <h3
            id="customize-profile-title"
            className="relative z-10 text-[15px] text-white font-black italic uppercase tracking-wider game-text-outline"
          >
            Customize Profile
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="relative z-10 game-diamond w-8 h-8 flex items-center justify-center bg-destructive/90 hover:bg-destructive text-white border-2 border-white/30 transition-transform active:scale-95 cursor-pointer"
            aria-label="Close customizer"
          >
            <IconClose className="w-4 h-4 -rotate-45" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-5 overflow-y-auto custom-scrollbar flex flex-col gap-5">
          {/* Hidden File Input */}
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

          {/* LIVE PROFILE PREVIEW CARD */}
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

          {/* BANNER CUSTOMIZATION STUDIO */}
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

          {/* TRADING STANCE SELECTOR */}
          <TradingStanceSelector
            tradingStance={tradingStance}
            onStanceChange={handleStanceChange}
          />

          {/* ABOUT ME & ROBLOX USERNAME */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="profile-bio-textarea" className="text-[12px] font-black italic uppercase tracking-wider text-foreground cursor-pointer">
                  About Me
                </label>
                <span className="text-[11px] font-mono font-bold text-muted-foreground">
                  {bio.length} / 190
                </span>
              </div>
              <textarea
                id="profile-bio-textarea"
                name="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={190}
                placeholder="Trading goals, timezone, or preferred offers…"
                className="w-full bg-popover/60 border-2 border-border game-chamfer-sm p-3 text-base sm:text-[13px] text-foreground outline-none resize-none h-20 focus:border-primary transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profile-roblox-username-input" className="text-[12px] font-black italic uppercase tracking-wider text-foreground cursor-pointer">
                Roblox Username
              </label>
              <input
                id="profile-roblox-username-input"
                name="roblox_username"
                type="text"
                value={robloxName}
                onChange={(e) => setRobloxName(e.target.value)}
                placeholder="Your Roblox username (optional)…"
                className="w-full bg-popover/60 border-2 border-border game-chamfer-sm px-3.5 py-2 text-base sm:text-[13px] text-foreground outline-none focus:border-primary transition-colors"
              />
            </div>
          </div>

          {/* PRIVACY SETTINGS */}
          <button
            type="button"
            onClick={() => setHideViewCount(!hideViewCount)}
            className={`flex items-center justify-between gap-3 w-full p-3.5 game-chamfer-sm border-2 text-left transition-colors cursor-pointer ${
              hideViewCount
                ? "bg-card border-primary"
                : "bg-popover/60 border-border hover:border-primary/50"
            }`}
          >
            <div className="flex flex-col min-w-0 pr-2">
              <span className="text-[12.5px] font-black italic uppercase tracking-wider text-foreground leading-tight">
                Hide Profile Views
              </span>
              <span className="text-[11px] text-muted-foreground font-medium mt-0.5 leading-snug">
                Only you can see your view count and vault stats.
              </span>
            </div>
            <div className={`w-9 h-5 rounded-full p-0.5 border-2 transition-colors shrink-0 flex items-center ${hideViewCount ? "bg-primary border-primary justify-end" : "bg-muted border-border justify-start"}`}>
              <div className={`w-3.5 h-3.5 rounded-full transition-transform ${hideViewCount ? "bg-primary-foreground" : "bg-muted-foreground"}`} />
            </div>
          </button>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t-2 border-border bg-popover/80 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="game-skew px-4 py-2 bg-muted hover:bg-accent text-foreground border-2 border-border text-[12px] font-black italic uppercase tracking-wider transition-colors cursor-pointer"
          >
            <span className="game-unskew block">Cancel</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="game-skew game-sheen px-5 py-2 bg-primary hover:brightness-110 text-primary-foreground border-2 border-white/25 text-[12px] font-black italic uppercase tracking-wider flex items-center gap-1.5 transition-[filter,transform] active:scale-95 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <span className="game-unskew flex items-center gap-1.5">
              {isSaving ? (
                <span>Saving…</span>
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
  );
});

// ============================================================================
// OUTER WRAPPER (Handles conditional rendering safely)
// ============================================================================

export const ProfileCustomizerModal = memo(function ProfileCustomizerModal(
  props: ProfileCustomizerModalProps
) {
  if (!props.isOpen) return null;
  return <ProfileCustomizerContent {...props} />;
});