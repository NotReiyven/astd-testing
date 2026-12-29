import { useEffect, useLayoutEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";

interface ActiveTooltip {
  text: string;
  subtext?: string;
  shortcut?: string;
  rect: DOMRect;
  side: "top" | "bottom" | "left" | "right";
}

interface PositionedStyle {
  top: number;
  left: number;
  visible: boolean;
}

let lastTooltipHideTime = 0;

export function GlobalTooltip() {
  const [active, setActive] = useState<ActiveTooltip | null>(null);
  const [pos, setPos] = useState<PositionedStyle>({
    top: -9999,
    left: -9999,
    visible: false,
  });
  const timerRef = useRef<number | null>(null);
  const activeElRef = useRef<Element | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;

    const findTooltipTarget = (
      target: EventTarget | null
    ): HTMLElement | null => {
      let el = target as HTMLElement | null;
      while (el && el !== document.body) {
        if (el.hasAttribute("data-tooltip")) return el;
        el = el.parentElement;
      }
      return null;
    };

    const clearHoverTimer = () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const handlePointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const target = findTooltipTarget(e.target);
      if (!target) {
        if (activeElRef.current) {
          clearHoverTimer();
          setActive(null);
          activeElRef.current = null;
          lastTooltipHideTime = Date.now();
        }
        return;
      }

      if (target === activeElRef.current) return;
      activeElRef.current = target;

      const text = target.getAttribute("data-tooltip");
      if (!text) {
        setActive(null);
        return;
      }

      const subtext = target.getAttribute("data-tooltip-sub") || undefined;
      const shortcut =
        target.getAttribute("data-tooltip-shortcut") || undefined;
      const side =
        (target.getAttribute("data-tooltip-side") as ActiveTooltip["side"]) ||
        "top";

      clearHoverTimer();

      const timeSinceLast = Date.now() - lastTooltipHideTime;
      const delay = timeSinceLast < 320 ? 0 : 180;

      if (delay === 0) {
        setActive({
          text,
          subtext,
          shortcut,
          rect: target.getBoundingClientRect(),
          side,
        });
      } else {
        timerRef.current = window.setTimeout(() => {
          if (activeElRef.current === target) {
            setActive({
              text,
              subtext,
              shortcut,
              rect: target.getBoundingClientRect(),
              side,
            });
          }
        }, delay);
      }
    };

    const handlePointerOut = (e: PointerEvent) => {
      const target = findTooltipTarget(e.target);
      if (target && target === activeElRef.current) {
        clearHoverTimer();
        setActive(null);
        activeElRef.current = null;
        lastTooltipHideTime = Date.now();
      }
    };

    const handleScrollOrResize = () => {
      clearHoverTimer();
      setActive(null);
      activeElRef.current = null;
    };

    window.addEventListener("pointerover", handlePointerOver, {
      passive: true,
    });
    window.addEventListener("pointerout", handlePointerOut, { passive: true });
    window.addEventListener("scroll", handleScrollOrResize, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", handleScrollOrResize, { passive: true });

    return () => {
      clearHoverTimer();
      window.removeEventListener("pointerover", handlePointerOver);
      window.removeEventListener("pointerout", handlePointerOut);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, []);

  useLayoutEffect(() => {
    if (!active || !tooltipRef.current) {
      setPos({ top: -9999, left: -9999, visible: false });
      return;
    }

    const { rect, side } = active;
    const tipRect = tooltipRef.current.getBoundingClientRect();
    const tw = tipRect.width;
    const th = tipRect.height;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const GAP = 8;
    const PAD = 10;

    let resolvedSide = side;
    if (side === "top" && rect.top - GAP - th < PAD && rect.bottom + GAP + th <= vh - PAD) {
      resolvedSide = "bottom";
    } else if (side === "bottom" && rect.bottom + GAP + th > vh - PAD && rect.top - GAP - th >= PAD) {
      resolvedSide = "top";
    } else if (side === "left" && rect.left - GAP - tw < PAD && rect.right + GAP + tw <= vw - PAD) {
      resolvedSide = "right";
    } else if (side === "right" && rect.right + GAP + tw > vw - PAD && rect.left - GAP - tw >= PAD) {
      resolvedSide = "left";
    }

    let top = 0;
    let left = 0;

    if (resolvedSide === "top") {
      top = rect.top - GAP - th;
      left = rect.left + rect.width / 2 - tw / 2;
    } else if (resolvedSide === "bottom") {
      top = rect.bottom + GAP;
      left = rect.left + rect.width / 2 - tw / 2;
    } else if (resolvedSide === "left") {
      top = rect.top + rect.height / 2 - th / 2;
      left = rect.left - GAP - tw;
    } else {
      top = rect.top + rect.height / 2 - th / 2;
      left = rect.right + GAP;
    }

    left = Math.max(PAD, Math.min(vw - tw - PAD, left));
    top = Math.max(PAD, Math.min(vh - th - PAD, top));

    setPos({ top, left, visible: true });
  }, [active]);

  if (!active || !active.text) return null;

  const { text, subtext, shortcut } = active;

  return createPortal(
    <div
      ref={tooltipRef}
      role="tooltip"
      aria-hidden="true"
      className={`fixed z-[999999] pointer-events-none select-none ${
        pos.visible ? "animate-tooltip-pop opacity-100" : "opacity-0"
      }`}
      style={{
        top: pos.top,
        left: pos.left,
      }}
    >
      <div className="bg-popover text-popover-foreground border border-border-strong shadow-lg px-2.5 py-2 rounded-[6px] flex flex-col gap-0.5 max-w-[min(18rem,calc(100vw-24px))] text-[12px] font-medium">
        <div className="flex items-center justify-between gap-2">
          <span className="leading-snug font-semibold text-foreground break-words">
            {text}
          </span>
          {shortcut && (
            <kbd
              translate="no"
              className="bg-muted px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-mono font-medium text-muted-foreground border border-border shrink-0"
            >
              {shortcut}
            </kbd>
          )}
        </div>
        {subtext && (
          <span className="text-[11px] text-muted-foreground leading-snug break-words">
            {subtext}
          </span>
        )}
      </div>
    </div>,
    document.body
  );
}
