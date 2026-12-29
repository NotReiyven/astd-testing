import React, { useState, useEffect, useRef, useCallback, memo } from "react";
import { getAvatarStyle, getInitials } from "../TradeAnalyzer/summaryUtils";
import { getUnitAssetUrl } from "../../../data/helpers";

export function getDiscordDefaultAvatar(discordId?: string | null): string {
  if (!discordId) return "https://cdn.discordapp.com/embed/avatars/0.png";
  try {
    const idBig = BigInt(discordId);
    const index = Number((idBig >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${Math.abs(index)}.png`;
  } catch {
    return "https://cdn.discordapp.com/embed/avatars/0.png";
  }
}

const loadedAvatarUrls = new Set<string>();

export interface UserAvatarProps {
  avatarUrl?: string | null;
  username?: string | null;
  discordId?: string | null;
  className?: string;
  imageClassName?: string;
  style?: React.CSSProperties;
  alt?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  title?: string;
  priority?: boolean;
}

export const UserAvatar = memo(function UserAvatar({
  avatarUrl,
  username,
  discordId,
  className = "w-10 h-10 rounded-full",
  imageClassName = "",
  style,
  alt,
  onClick,
  title,
  priority = false,
}: UserAvatarProps) {
  const cleanAvatarUrl = avatarUrl && avatarUrl.trim() ? avatarUrl.trim() : null;

  const [stage, setStage] = useState<number>(() => {
    if (cleanAvatarUrl) return 0;
    if (discordId) return 1;
    return 2;
  });
  const [retryCount, setRetryCount] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(() =>
    Boolean(cleanAvatarUrl && loadedAvatarUrls.has(cleanAvatarUrl))
  );
  const imgRef = useRef<HTMLImageElement | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const prevSrcRef = useRef<string | null>(null);

  const clearRetryTimer = () => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  };

  useEffect(() => {
    return clearRetryTimer;
  }, []);

  const handleImageRef = useCallback((node: HTMLImageElement | null) => {
    imgRef.current = node;
    if (node && node.complete && node.naturalWidth > 0) {
      const s = node.getAttribute("src");
      if (s) loadedAvatarUrls.add(s);
      setImgLoaded(true);
    }
  }, []);

  useEffect(() => {
    clearRetryTimer();
    setRetryCount(0);
    if (cleanAvatarUrl) {
      setStage(0);
    } else if (discordId) {
      setStage(1);
    } else {
      setStage(2);
    }
  }, [cleanAvatarUrl, discordId]);

  const currentSrc = (() => {
    switch (stage) {
      case 0:
        if (!cleanAvatarUrl) return null;
        if (retryCount > 0) {
          const sep = cleanAvatarUrl.includes("?") ? "&" : "?";
          return `${cleanAvatarUrl}${sep}_r=${retryCount}`;
        }
        return cleanAvatarUrl;
      case 1:
        return getDiscordDefaultAvatar(discordId);
      case 2:
        return getUnitAssetUrl("firezio") || "/units/firezio.webp";
      default:
        return null;
    }
  })();

  useEffect(() => {
    if (currentSrc && loadedAvatarUrls.has(currentSrc)) {
      setImgLoaded(true);
      prevSrcRef.current = currentSrc;
      return;
    }
    const node = imgRef.current;
    if (prevSrcRef.current === currentSrc) {
      if (node && node.complete && node.naturalWidth > 0) {
        if (currentSrc) loadedAvatarUrls.add(currentSrc);
        setImgLoaded(true);
      }
      return;
    }
    prevSrcRef.current = currentSrc;
    if (node && node.complete && node.naturalWidth > 0 && currentSrc) {
      loadedAvatarUrls.add(currentSrc);
      setImgLoaded(true);
    } else {
      setImgLoaded(false);
    }
  }, [currentSrc]);

  const handleError = () => {
    setImgLoaded(false);
    if (stage === 0 && retryCount === 0 && cleanAvatarUrl) {
      clearRetryTimer();
      retryTimerRef.current = window.setTimeout(() => {
        setRetryCount(1);
      }, 350);
      return;
    }
    setStage((prev) => {
      if (prev === 0) return discordId ? 1 : 2;
      if (prev === 1) return 2;
      return 3;
    });
  };

  const fallbackStyle = getAvatarStyle(username);
  const initials = getInitials(username);

  return (
    <div
      onClick={onClick}
      title={title}
      className={`relative flex items-center justify-center overflow-hidden shrink-0 select-none ${className}`}
      style={{ ...fallbackStyle, ...style }}
    >
      <span
        aria-hidden="true"
        className="text-white font-semibold select-none text-[11px] uppercase pointer-events-none tracking-tight"
      >
        {initials}
      </span>

      {currentSrc && stage < 3 && (
        <img
          ref={handleImageRef}
          src={currentSrc}
          alt={alt || username || "User avatar"}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          width={40}
          height={40}
          referrerPolicy="no-referrer"
          onLoad={() => {
            if (currentSrc) loadedAvatarUrls.add(currentSrc);
            setImgLoaded(true);
          }}
          onError={handleError}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-150 ${
            imgLoaded ? "opacity-100" : "opacity-0"
          } ${imageClassName}`}
        />
      )}
    </div>
  );
});
