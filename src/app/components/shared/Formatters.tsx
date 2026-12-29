import React, { useState, useRef, useEffect, memo } from "react";
import { createPortal } from "react-dom";
import {
  GiUpgrade,
  GiFallDown,
  GiTornado,
  GiBalloons,
  GiShatter,
  GiMoneyStack,
  GiFlame,
  GiLockedFortress,
  GiRobberMask,
  GiHazardSign,
  GiScales,
  GiCycle,
  GiPriceTag,
  GiChest,
} from "react-icons/gi";
import { triggerHaptic } from "../../../data/helpers";
import { usePrefersReducedMotion } from "../../../lib/motionTokens";

export const getInitials = (name?: string | null) => {
  if (!name) return "UN";
  const cleanName = name.trim();
  if (!cleanName) return "UN";

  const words = cleanName.split(/\s+/);
  if (words.length > 1) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  if (cleanName.length > 4) {
    return cleanName.substring(0, 3).toUpperCase();
  }

  return cleanName.substring(0, 2).toUpperCase();
};

export function JargonWrap({
  title,
  tip,
  children,
}: {
  title: string;
  tip: string;
  children: React.ReactNode;
}) {
  const btnRef = useRef<HTMLSpanElement>(null);
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      setTipPos(null);
    };
  }, []);

  const openTip = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setTipPos({ x: r.left + r.width / 2, y: r.top - 8 });
  };

  const toggleTip = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (tipPos) {
      setTipPos(null);
    } else {
      openTip();
    }
  };

  return (
    <span
      ref={btnRef}
      className="cursor-help border-b border-dashed border-muted-foreground/50 hover:border-foreground transition-colors relative z-50"
      onMouseEnter={() => {
        if (window.matchMedia("(hover: hover)").matches) {
          hoverTimer.current = setTimeout(openTip, 180);
        }
      }}
      onMouseLeave={() => {
        if (hoverTimer.current) clearTimeout(hoverTimer.current);
        setTipPos(null);
      }}
      onClick={toggleTip}
    >
      {children}
      {tipPos &&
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
              className="rounded-[8px] px-3 py-2.5 pointer-events-none fixed z-[99999] -translate-x-1/2 -translate-y-full animate-tooltip-pop shadow-xl bg-popover border border-border-strong"
              style={{
                top: tipPos.y,
                left: Math.max(116, Math.min(window.innerWidth - 116, tipPos.x)),
                minWidth: 200,
                maxWidth: 240,
              }}
            >
              <p className="text-[12px] font-semibold text-foreground mb-0.5">
                {title}
              </p>
              <p className="text-[11.5px] font-normal leading-snug text-muted-foreground whitespace-normal font-sans">
                {tip}
              </p>
            </div>
          </>,
          document.body
        )}
    </span>
  );
}

export const HighlightText = memo(
  ({ text, query }: { text: string; query?: string }) => {
    if (!query || !text) return <>{text}</>;
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = text.split(new RegExp(`(${escapedQuery})`, "gi"));
    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === query.toLowerCase() ? (
            <span
              key={i}
              className="bg-warning/25 text-warning rounded-[2px] px-0.5"
            >
              {part}
            </span>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </>
    );
  }
);

export function StatusIcon({ status }: { status?: string | null }) {
  if (!status) return null;
  const lower = status.toLowerCase();
  const sz = "w-3 h-3 shrink-0";

  if (lower === "rising") return <GiUpgrade className={sz} />;
  if (lower === "dropping") return <GiFallDown className={sz} />;
  if (lower === "unstable") return <GiTornado className={sz} />;
  if (lower === "inflated") return <GiBalloons className={sz} />;
  if (lower === "deflated") return <GiShatter className={sz} />;
  if (lower === "highballed") return <GiMoneyStack className={sz} />;
  if (lower === "hyped") return <GiFlame className={sz} />;
  if (lower === "collectible") return <GiChest className={sz} />;
  if (lower === "gatekept") return <GiLockedFortress className={sz} />;
  if (lower === "black-marketed") return <GiRobberMask className={sz} />;
  if (lower === "manipulated") return <GiHazardSign className={sz} />;
  if (lower === "stable") return <GiScales className={sz} />;
  if (lower === "varies") return <GiCycle className={sz} />;
  if (lower === "lowballed") return <GiPriceTag className={sz} />;

  return null;
}

export function NoticeTooltip({ notice }: { notice?: string }) {
  const btnRef = useRef<HTMLDivElement>(null);
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      setTipPos(null);
    };
  }, []);

  const openTip = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const tipWidth = 220;
      const padding = 16;
      let startX = r.left + r.width / 2;

      const leftEdge = startX - tipWidth / 2;
      const rightEdge = startX + tipWidth / 2;

      if (leftEdge < padding) {
        startX += padding - leftEdge;
      } else if (rightEdge > window.innerWidth - padding) {
        startX -= rightEdge - (window.innerWidth - padding);
      }

      setTipPos({ x: startX, y: r.top - 6 });
    }
  };

  const toggleTip = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (tipPos) {
      setTipPos(null);
    } else {
      openTip();
    }
  };

  if (!notice) return null;

  return (
    <div
      ref={btnRef}
      className="relative flex items-center justify-center cursor-help p-2 md:p-1.5 -m-2 md:-m-1.5 z-20 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0"
      onMouseEnter={() => {
        if (!window.matchMedia("(hover: hover)").matches) return;
        hoverTimer.current = setTimeout(openTip, 180);
      }}
      onMouseLeave={() => {
        if (hoverTimer.current) clearTimeout(hoverTimer.current);
        setTipPos(null);
      }}
      onClick={toggleTip}
    >
      <div className="flex items-center justify-center rounded-[4px] transition-colors w-5 h-5 md:w-4 md:h-4 hover:bg-muted">
        <span className="text-[11px] md:text-[10px] font-bold text-muted-foreground">
          ?
        </span>
      </div>
      {tipPos &&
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
              className="px-3 py-2.5 rounded-[8px] pointer-events-none fixed z-[99999] -translate-x-1/2 -translate-y-full w-[220px] animate-tooltip-pop shadow-xl bg-popover border border-border-strong"
              style={{
                top: tipPos.y,
                left: tipPos.x,
              }}
            >
              <p className="text-[11.5px] font-normal leading-relaxed text-muted-foreground">
                {notice}
              </p>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

export function HoldToConfirmButton({
  onConfirm,
  children,
  className,
  holdTime = 800,
  title,
}: {
  onConfirm: () => void;
  children: React.ReactNode;
  className: string;
  holdTime?: number;
  title?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    setIsHolding(true);
    setProgress(0);
    const startTime = Date.now();

    intervalRef.current = setInterval(() => {
      setProgress(Math.min(((Date.now() - startTime) / holdTime) * 100, 100));
    }, 16);

    timerRef.current = setTimeout(() => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      onConfirm();
      setIsHolding(false);
      setProgress(0);
      triggerHaptic("heavy");
    }, holdTime);
  };

  const stop = () => {
    setIsHolding(false);
    setProgress(0);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  return (
    <button
      type="button"
      title={title}
      className={`relative overflow-hidden cursor-pointer rounded-[6px] ${className}`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="absolute left-0 top-0 bottom-0 bg-foreground/15 pointer-events-none"
        style={{
          width: `${progress}%`,
          transition: isHolding ? "none" : "width 0.18s ease-out",
        }}
      />
      <div className="relative z-10 flex items-center justify-center gap-2">
        {children}
      </div>
    </button>
  );
}

export function RollingNumber({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const start = currentRef.current;
    const end = value;
    if (start === end) return;

    const startTime = performance.now();
    const duration = 260;
    let rafId = 0;

    const animate = (currTime: number) => {
      const elapsed = currTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = progress * (2 - progress);
      const next = Math.floor(start + (end - start) * ease);

      currentRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      } else {
        currentRef.current = end;
        setDisplayValue(end);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [value, reducedMotion]);

  return (
    <span className={className}>
      {(reducedMotion ? value : displayValue).toLocaleString()}
    </span>
  );
}
