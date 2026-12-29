import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import {
  FADE_VARIANTS,
  MODAL_VARIANTS,
  usePrefersReducedMotion,
} from "../../../lib/motionTokens";
import { cn } from "./utils";

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /** Optional: render title in Luckiest Guy display font for prominent branded modals. */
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
  displayTitle = false,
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
            "fixed inset-0 z-[100000] flex justify-center",
            mobileSheet
              ? "items-end md:items-center md:p-4"
              : "items-center p-4"
          )}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel || title || "Dialog"}
        >
          <motion.div
            variants={reducedMotion ? undefined : FADE_VARIANTS}
            initial={reducedMotion ? undefined : "hidden"}
            animate={reducedMotion ? undefined : "visible"}
            exit={reducedMotion ? undefined : "exit"}
            className="absolute inset-0 bg-black/65"
            onClick={closeOnBackdrop ? onClose : undefined}
            aria-hidden="true"
          />

          <motion.div
            ref={dialogRef}
            variants={reducedMotion ? undefined : MODAL_VARIANTS}
            initial={reducedMotion ? undefined : "hidden"}
            animate={reducedMotion ? undefined : "visible"}
            exit={reducedMotion ? undefined : "exit"}
            className={cn(
              "relative z-10 w-full flex flex-col bg-popover text-popover-foreground border border-border-strong shadow-2xl overflow-hidden max-h-[90dvh]",
              mobileSheet
                ? "rounded-t-[12px] md:rounded-[12px] border-b-0 md:border-b"
                : "rounded-[12px]",
              SIZE_CLASSES[size],
              className
            )}
          >
            {mobileSheet && (
              <div
                aria-hidden="true"
                className="md:hidden w-10 h-1 rounded-full bg-border-strong mx-auto mt-2.5 shrink-0"
              />
            )}

            {(title || headerLeading || headerActions) && (
              <div className="flex items-center justify-between gap-3 px-4 md:px-5 py-3.5 border-b border-border shrink-0">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {headerLeading}
                  <div className="flex flex-col min-w-0">
                    {title && (
                      <h2
                        className={cn(
                          "text-foreground truncate leading-tight",
                          displayTitle
                            ? "font-display text-[19px] tracking-[0.02em]"
                            : "font-sans font-semibold text-[15px] tracking-[-0.01em]"
                        )}
                      >
                        {title}
                      </h2>
                    )}
                    {subtitle && (
                      <p className="text-[12px] text-muted-foreground truncate mt-0.5">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {headerActions}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="w-8 h-8 rounded-[6px] flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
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
              <div className="px-4 md:px-5 py-3 border-t border-border bg-card/60 flex items-center justify-end gap-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
