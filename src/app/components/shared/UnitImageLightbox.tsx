import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { GRID_STATUS_CFG, getProxyImage } from "../../../data";
import { copyTextWithFallback, triggerHaptic } from "../../../data/helpers";
import { useToastStore } from "../../../store/useToastStore";
import { getAvatarStyle, getInitials } from "../TradeAnalyzer/summaryUtils";

interface UnitImageLightboxProps {
  isOpen: boolean;
  onClose: () => void;
  unitId: string;
  unitName: string;
  imageUrl?: string;
  tierKey: string;
  tierColor: string;
  status?: string;
  valueLabel?: string;
  obtainability?: string;
}

export function UnitImageLightbox({
  isOpen,
  onClose,
  unitId,
  unitName,
  imageUrl,
  tierKey,
  tierColor,
  status,
  valueLabel,
  obtainability,
}: UnitImageLightboxProps) {
  const [copied, setCopied] = useState(false);
  const addToast = useToastStore((s) => s.addToast);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const proxyUrl = getProxyImage(unitId, imageUrl);
  const statusCfg = status
    ? GRID_STATUS_CFG[status as keyof typeof GRID_STATUS_CFG]
    : undefined;

  const handleShare = async () => {
    triggerHaptic("light");
    const link = `${window.location.origin}/unit/${unitId}`;
    const ok = await copyTextWithFallback(link);
    if (ok) {
      setCopied(true);
      addToast(`Copied ${unitName} link to clipboard.`, "success", {
        dedupeKey: `copy-unit-link-${unitId}`,
      });
      setTimeout(() => setCopied(false), 2000);
    } else {
      addToast("Could not copy link to clipboard.", "error");
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1000010] flex flex-col bg-black/92 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`${unitName} image viewer`}
      onClick={onClose}
    >
      {/* Top Fandom-style Header Bar with Subtle Tier-Tinted Halftone Fade */}
      <div
        className="relative flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 shrink-0 overflow-hidden"
        style={{
          background: `linear-gradient(180deg, color-mix(in srgb, ${tierColor} 20%, transparent) 0%, transparent 100%)`,
        }}
        onClick={(e) => e.stopPropagation()}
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

        <div className="relative z-10 flex items-center gap-3 min-w-0">
          <span className="text-white text-[16px] sm:text-[18px] font-black italic uppercase tracking-tight truncate">
            {unitName}
          </span>
          {proxyUrl && (
            <a
              href={proxyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold font-mono uppercase tracking-wider text-white/75 hover:text-white underline underline-offset-4 shrink-0"
            >
              See full size image
            </a>
          )}
        </div>

        <div className="relative z-10 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="game-skew px-3 py-1.5 rounded-[3px] border border-white/25 bg-white/10 hover:bg-white/20 text-white text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer active:scale-95"
          >
            <span className="game-unskew block">
              {copied ? "Copied" : "Share"}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close image viewer"
            className="inline-flex items-center justify-center w-8 h-8 rounded-[3px] bg-destructive text-destructive-foreground border-2 border-white/75 hover:brightness-110 active:scale-95 transition-[transform,filter] shrink-0 cursor-pointer ml-1.5 game-diamond shadow-sm"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className="w-4 h-4 game-undiamond"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 4L12 12M12 4L4 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Center Image Stage */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 min-h-0">
        <div
          className="relative max-w-4xl max-h-full flex items-center justify-center rounded-[8px] overflow-hidden border-2 bg-[#0b0c0e] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          style={{ borderColor: tierColor }}
          onClick={(e) => e.stopPropagation()}
        >
          {proxyUrl ? (
            <img
              src={proxyUrl}
              alt={unitName}
              className="max-h-[72vh] max-w-full w-auto h-auto object-contain select-none"
            />
          ) : (
            <div
              className="w-64 h-64 flex items-center justify-center text-white font-black text-5xl"
              style={getAvatarStyle(unitName)}
            >
              {getInitials(unitName)}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Metadata Strip */}
      <div
        className="px-4 sm:px-6 py-3.5 border-t border-white/10 bg-black/50 flex items-center justify-center gap-2.5 flex-wrap shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          className="game-skew px-3 py-1 rounded-[3px] border text-[11px] font-black italic uppercase tracking-wider text-white"
          style={{
            borderColor: tierColor,
            backgroundColor: `color-mix(in srgb, ${tierColor} 20%, transparent)`,
          }}
        >
          <span className="game-unskew block">Tier {tierKey}</span>
        </span>

        {statusCfg && (
          <span
            className="game-skew px-3 py-1 rounded-[3px] border text-[11px] font-black italic uppercase tracking-wider"
            style={{
              backgroundColor: statusCfg.bg,
              color: statusCfg.color,
              borderColor: statusCfg.border,
            }}
          >
            <span className="game-unskew block">{statusCfg.label}</span>
          </span>
        )}

        {valueLabel && (
          <span className="game-skew px-3 py-1 rounded-[3px] border border-white/20 bg-white/10 text-white text-[11px] font-black italic font-mono uppercase tracking-wider">
            <span className="game-unskew block">{valueLabel}</span>
          </span>
        )}

        {obtainability && (
          <span className="game-skew px-3 py-1 rounded-[3px] border border-white/20 bg-white/10 text-white/85 text-[11px] font-black italic uppercase tracking-wider">
            <span className="game-unskew block">{obtainability}</span>
          </span>
        )}
      </div>
    </div>,
    document.body
  );
}
