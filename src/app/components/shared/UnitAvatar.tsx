import { useState, useEffect, useRef, useCallback, memo } from "react";
import { getProxyImage, handleImageError } from "../../../data";
import { getAvatarStyle, getInitials } from "../TradeAnalyzer/summaryUtils";

interface UnitAvatarProps {
  unitId: string;
  unitName: string;
  imageUrl?: string;
  imageClassName?: string;
  fallbackClassName?: string;
  isOpaqueFallback?: boolean;
}

export const UnitAvatar = memo(
  ({
    unitId,
    unitName,
    imageUrl,
    imageClassName = "absolute inset-0 w-full h-full object-cover z-10 bg-transparent",
    fallbackClassName = "absolute inset-0 flex items-center justify-center text-white font-black z-0",
    isOpaqueFallback: _isOpaqueFallback = false,
  }: UnitAvatarProps) => {
    const proxyUrl = getProxyImage(unitId, imageUrl);
    const [imgLoaded, setImgLoaded] = useState(false);
    const [imgError, setImgError] = useState(false);
    const imgRef = useRef<HTMLImageElement | null>(null);

    const handleImgRef = useCallback((node: HTMLImageElement | null) => {
      imgRef.current = node;
      if (node && node.complete && node.naturalWidth > 0) {
        node.style.opacity = "";
        setImgLoaded(true);
        setImgError(false);
      }
    }, []);

    useEffect(() => {
      setImgError(false);
      const node = imgRef.current;
      if (node) {
        node.removeAttribute("data-fallback-stage");
        node.style.opacity = "";
        if (
          proxyUrl &&
          node.complete &&
          node.naturalWidth > 0 &&
          node.getAttribute("src") === proxyUrl
        ) {
          setImgLoaded(true);
          return;
        }
      }
      setImgLoaded(false);
    }, [unitId, proxyUrl]);

    return (
      <>
        {/* Background Fallback Initials */}
        <div
          className={`${fallbackClassName} select-none pointer-events-none font-bold`}
          style={getAvatarStyle(unitName)}
        >
          {getInitials(unitName)}
        </div>

        {/* Loading subtle pulse indicator */}
        {!imgLoaded && !imgError && proxyUrl && (
          <div className="absolute inset-0 z-[5] bg-black/20 animate-pulse pointer-events-none" />
        )}

        {/* Real unit image */}
        {proxyUrl && !imgError && (
          <img
            ref={handleImgRef}
            src={proxyUrl}
            alt={unitName}
            loading="lazy"
            decoding="async"
            width={128}
            height={128}
            onLoad={(e) => {
              e.currentTarget.style.opacity = "";
              setImgLoaded(true);
              setImgError(false);
            }}
            onError={(e) => {
              const retrying = handleImageError(e, unitId, imageUrl);
              if (!retrying) {
                setImgError(true);
              }
            }}
            className={`${imageClassName} transition-[opacity,filter,transform] duration-300 ease-out ${
              imgLoaded
                ? "opacity-100 blur-0 scale-100"
                : "opacity-0 blur-[4px] scale-105"
            }`}
            style={{ objectPosition: "center 15%" }}
          />
        )}
      </>
    );
  }
);
