import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import {
  MOTION_EASING_ARRAY,
  usePrefersReducedMotion,
} from "../../../lib/motionTokens";
import { cn } from "./utils";

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  displayTitle?: boolean;
  ariaLabel?: string;
  headerLeading?: React.ReactNode;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  mobileSheet?: boolean;
  closeOnBackdrop?: boolean;
  className?: string;
  bodyClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<ModalShellProps["size"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

export function ModalShell({
  isOpen,
  onClose,
  title,
  subtitle,
  ariaLabel,
  headerLeading,
  headerActions,
  footer,
  children,
  size = "md",
  mobileSheet = true,
  closeOnBackdrop = true,
  className,
  bodyClassName,
}: ModalShellProps) {
  const reducedMotion = usePrefersReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = window.setTimeout(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus();
    }, 20);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement))
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            !dialogRef.current.contains(document.activeElement))
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className={cn(
            "fixed inset-0 z-[100030] flex justify-center",
            mobileSheet
              ? "items-end md:items-center md:p-4"
              : "items-center p-4"
          )}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel || title || "Dialog"}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: "none" }}
            transition={{ duration: reducedMotion ? 0.01 : 0.12 }}
            className="absolute inset-0 bg-black/78"
            onClick={closeOnBackdrop ? onClose : undefined}
            aria-hidden="true"
          />

          <motion.div
            ref={dialogRef}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{
              duration: reducedMotion ? 0.01 : 0.15,
              ease: MOTION_EASING_ARRAY.easeOut,
            }}
            style={{ willChange: "transform, opacity" }}
            className={cn("relative z-10 w-full", SIZE_CLASSES[size])}
          >
            <div
              aria-hidden="true"
              className="hidden md:block absolute inset-0 translate-x-[6px] translate-y-[6px] border border-foreground/30 bg-foreground/12 p-slash-bg pointer-events-none"
            />

            <div
              className={cn(
                "relative w-full flex flex-col bg-card text-foreground border-2 border-foreground p-cut-sm overflow-hidden max-h-[90dvh]",
                className
              )}
            >
              {(title || headerLeading || headerActions) && (
                <div className="flex items-center justify-between gap-3 px-4 md:px-5 py-3.5 border-b-2 border-foreground bg-background p-halftone shrink-0">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {headerLeading}
                    <div className="flex flex-col min-w-0">
                      {title && (
                        <h2 className="font-black italic uppercase tracking-tight text-[15px] text-foreground truncate leading-tight">
                          {title}
                        </h2>
                      )}
                      {subtitle && (
                        <p className="text-[11.5px] font-mono text-muted-foreground truncate mt-0.5">
                          {subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {headerActions}
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close dialog"
                      className="game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <X
                        className="w-3.5 h-3.5 game-undiamond"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              )}

              <div
                className={cn(
                  "flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 md:p-5",
                  bodyClassName
                )}
              >
                {children}
              </div>

              {footer && (
                <div className="px-4 md:px-5 py-3 border-t-2 border-foreground bg-background flex items-center justify-end gap-2.5 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  {footer}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
