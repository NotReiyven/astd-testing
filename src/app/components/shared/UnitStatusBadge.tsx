import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { GRID_STATUS_CFG } from "../../../data";
import { StatusIcon } from "./Formatters";
import { useLayoutStore } from "../../../store/useLayoutStore";
import { cn } from "../ui/utils";

export interface UnitStatusBadgeProps {
  status?: string | null;
  showIcon?: boolean;
  showDot?: boolean;
  showTooltip?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function UnitStatusBadge({
  status,
  showIcon = true,
  showDot = false,
  showTooltip = true,
  size = "sm",
  className,
}: UnitStatusBadgeProps) {
  const theme = useLayoutStore((s) => s.theme);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
    };
  }, []);

  if (!status) return null;
  const cfg = GRID_STATUS_CFG[status as keyof typeof GRID_STATUS_CFG];
  if (!cfg) return null;

  const isLight = theme === "light";
  const fg = isLight ? cfg.toneLight : cfg.tone;
  const bg = isLight
    ? `color-mix(in srgb, ${cfg.toneLight} 10%, var(--card))`
    : `color-mix(in srgb, ${cfg.tone} 14%, var(--card))`;
  const border = isLight
    ? `color-mix(in srgb, ${cfg.toneLight} 28%, transparent)`
    : `color-mix(in srgb, ${cfg.tone} 32%, transparent)`;

  const openTip = () => {
    if (!showTooltip) return;
    const r = badgeRef.current?.getBoundingClientRect();
    if (!r) return;

    const tipWidth = 240;
    const padding = 16;
    let startX = r.left + r.width / 2;

    if (startX - tipWidth / 2 < padding) {
      startX = padding + tipWidth / 2;
    } else if (startX + tipWidth / 2 > window.innerWidth - padding) {
      startX = window.innerWidth - padding - tipWidth / 2;
    }

    setTipPos({ x: startX, y: Math.max(8, r.top - 8) });
  };

  const toggleTip = (e: React.MouseEvent | React.TouchEvent) => {
    if (!showTooltip) return;
    e.preventDefault();
    e.stopPropagation();
    if (tipPos) setTipPos(null);
    else openTip();
  };

  return (
    <>
      <span
        ref={badgeRef}
        onMouseEnter={() => {
          if (!showTooltip || !window.matchMedia("(hover: hover)").matches) return;
          hoverTimer.current = setTimeout(openTip, 180);
        }}
        onMouseLeave={() => {
          if (hoverTimer.current) clearTimeout(hoverTimer.current);
          setTipPos(null);
        }}
        onClick={showTooltip ? toggleTip : undefined}
        style={{
          color: fg,
          backgroundColor: bg,
          borderColor: border,
          borderStyle: cfg.dashed ? "dashed" : "solid",
        }}
        className={cn(
          "inline-flex items-center gap-1 rounded-[4px] border font-sans font-semibold leading-none whitespace-nowrap select-none shrink-0",
          size === "sm"
            ? "px-1.5 py-0.5 text-[10.5px]"
            : "px-2 py-1 text-[11.5px]",
          showTooltip && "cursor-help",
          className
        )}
      >
        {showDot && (
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: fg }}
          />
        )}
        {showIcon && (
          <span className="shrink-0 flex items-center" aria-hidden="true">
            <StatusIcon status={status} />
          </span>
        )}
        <span>{cfg.label}</span>
      </span>

      {showTooltip &&
        tipPos &&
        createPortal(
          <>
            <div
              className="md:hidden fixed inset-0 z-[99998] pointer-events-none"
              onClick={(e) => {
                e.stopPropagation();
                setTipPos(null);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                setTipPos(null);
              }}
            />
            <div
              role="tooltip"
              className="rounded-[8px] px-3 py-2 pointer-events-none fixed z-[99999] -translate-x-1/2 -translate-y-full animate-tooltip-pop shadow-xl bg-popover border border-border-strong"
              style={{
                top: tipPos.y,
                left: tipPos.x,
                minWidth: 200,
                maxWidth: 240,
              }}
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: fg }}
                />
                <span className="text-[12px] font-semibold text-foreground">
                  {cfg.label}
                </span>
              </div>
              <p className="text-[11.5px] font-normal leading-snug text-muted-foreground">
                {cfg.tip}
              </p>
            </div>
          </>,
          document.body
        )}
    </>
  );
}
