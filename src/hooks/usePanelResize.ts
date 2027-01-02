import { useState, useCallback, useRef, useEffect } from "react";
import { logger } from "../lib/logger";

const WIDTH_STORAGE_KEY = "astd_analyzer_width_v2";

export function usePanelResize(
  defaultWidth: number,
  minWidth: number,
  maxWidth: number
) {
  const [panelWidth, setPanelWidth] = useState(() => {
    try {
      const saved = localStorage.getItem(WIDTH_STORAGE_KEY);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (Number.isFinite(parsed)) {
          return Math.min(Math.max(parsed, minWidth), maxWidth);
        }
      }
      return defaultWidth;
    } catch (err) {
      logger.warn(
        "ASTD-UI-015",
        "Failed to read analyzer width from localStorage",
        {
          scope: "usePanelResize",
          action: "readWidth",
          error: err,
        }
      );
      return defaultWidth;
    }
  });

  const isResizing = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const clampToViewport = () => {
      if (typeof window === "undefined") return;
      const maxAllowed = Math.max(
        minWidth,
        Math.min(maxWidth, window.innerWidth - 48)
      );
      setPanelWidth((prev) => (prev > maxAllowed ? maxAllowed : prev));
    };
    clampToViewport();
    window.addEventListener("resize", clampToViewport);
    return () => window.removeEventListener("resize", clampToViewport);
  }, [minWidth, maxWidth]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.style.setProperty(
        "--analyzer-width",
        `${panelWidth}px`
      );
    }
  }, [panelWidth]);

  const startResize = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      isResizing.current = true;
      startX.current = "touches" in e ? e.touches[0].clientX : e.clientX;
      startWidth.current = panelWidth;
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    },
    [panelWidth]
  );

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent | TouchEvent) => {
      if (!isResizing.current) return;

      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      const delta = clientX - startX.current;
      const viewportCap =
        typeof window !== "undefined"
          ? Math.max(minWidth, Math.min(maxWidth, window.innerWidth - 48))
          : maxWidth;

      let newWidth = startWidth.current - delta;
      if (newWidth < minWidth) newWidth = minWidth;
      if (newWidth > viewportCap) newWidth = viewportCap;

      setPanelWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isResizing.current) {
        isResizing.current = false;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        try {
          localStorage.setItem(WIDTH_STORAGE_KEY, panelWidth.toString());
        } catch (err) {
          logger.warn(
            "ASTD-UI-016",
            "Failed to persist analyzer width to localStorage",
            {
              scope: "usePanelResize",
              action: "writeWidth",
              error: err,
            }
          );
        }
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("touchmove", handleMouseMove, { passive: false });
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchend", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("touchmove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, [minWidth, maxWidth, panelWidth]);

  return { panelWidth, startResize, panelRef };
}
