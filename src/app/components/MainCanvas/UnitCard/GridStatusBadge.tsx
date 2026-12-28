import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { UnitStatus } from "../../../../types";
import { GRID_STATUS_CFG } from "../../../../data";

export function GridStatusBadge({ status }: { status: UnitStatus }) {
  // Hooks MUST run in the same order every render. Previously these were
  // called after `if (!c) return null;`, which crashes React with
  // "Rendered fewer hooks than expected" whenever the status config is
  // unknown on one render but known on the next.
  const badgeRef = useRef<HTMLDivElement>(null);
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    return () => setTipPos(null);
  }, []);

  const c = GRID_STATUS_CFG[status];
  if (!c) return null;

  const toggleTip = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (tipPos) {
      setTipPos(null);
    } else {
      const r = badgeRef.current?.getBoundingClientRect();
      if (r) setTipPos({ x: r.left + r.width / 2, y: r.top - 8 });
    }
  };

  return (
    <div
      ref={badgeRef}
      className="relative inline-flex cursor-help"
      onMouseEnter={() => {
        if (!window.matchMedia("(hover: hover)").matches) return;
        const r = badgeRef.current?.getBoundingClientRect();
        if (r) setTipPos({ x: r.left + r.width / 2, y: r.top - 8 });
      }}
      onMouseLeave={() => setTipPos(null)}
      onClick={toggleTip}
    >
      <div
        className="game-skew game-sheen inline-flex items-center px-2.5 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[10px] select-none transition-transform duration-150 hover:scale-105"
        style={{
          background: c.bg,
          border: `1px solid ${c.border}`,
          color: "#ffffff",
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 8px color-mix(in srgb, ${c.bg} 35%, transparent)`,
        }}
      >
        <span className="game-unskew leading-none game-text-outline">
          {c.label}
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
              className="rounded-xl px-3 py-2 pointer-events-none fixed z-[99999] animate-fade-in shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
              style={{
                top: tipPos.y,
                left: tipPos.x,
                minWidth: 210,
                maxWidth: 240,
                background: "var(--popover)",
                border: `1px solid ${c.border}`,
              }}
            >
              <p className="text-[11px] font-bold leading-snug text-foreground">
                {c.tip}
              </p>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}