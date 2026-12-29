import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { cn } from "./utils";
import { buttonVariants } from "./button";
import {
  MOTION_DURATION_MS,
  MOTION_SCALE,
  MOTION_TRANSITION,
  usePrefersReducedMotion,
} from "../../../lib/motionTokens";
import type { AsyncActionStatus } from "../../../hooks/useAsyncAction";
import { logger } from "../../../lib/logger";

export interface AsyncButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick">,
    VariantProps<typeof buttonVariants> {
  /** Click handler; if it returns a Promise, AsyncButton automatically manages loading/success/error states. */
  onClick?: (
    event: React.MouseEvent<HTMLButtonElement>
  ) => void | Promise<unknown>;
  /** Explicit external loading flag. */
  isLoading?: boolean;
  /** Explicit external status override. */
  status?: AsyncActionStatus;
  /** Optional accessible announcement when loading starts. */
  loadingAnnouncement?: string;
  /** Skip inline scale transform/transition so CSS skew or press classes control transform. */
  preserveTransform?: boolean;
}

export const AsyncButton = React.forwardRef<
  HTMLButtonElement,
  AsyncButtonProps
>(
  (
    {
      className,
      variant,
      size,
      disabled,
      isLoading: externalLoading,
      status: externalStatus,
      loadingAnnouncement,
      preserveTransform = false,
      onClick,
      children,
      style,
      type = "button",
      ...props
    },
    ref
  ) => {
    const reducedMotion = usePrefersReducedMotion();
    const [internalStatus, setInternalStatus] =
      React.useState<AsyncActionStatus>("idle");
    const [isPressed, setIsPressed] = React.useState(false);
    const inFlightRef = React.useRef(false);
    const resetTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
      null
    );

    React.useEffect(() => {
      return () => {
        if (resetTimerRef.current) {
          clearTimeout(resetTimerRef.current);
        }
      };
    }, []);

    const effectiveStatus: AsyncActionStatus =
      externalStatus ?? (externalLoading ? "loading" : internalStatus);
    const isBusy = effectiveStatus === "loading";

    const handleClick = async (
      event: React.MouseEvent<HTMLButtonElement>
    ) => {
      if (disabled || isBusy || inFlightRef.current) {
        event.preventDefault();
        return;
      }
      if (!onClick) return;

      const maybePromise = onClick(event);
      if (
        maybePromise &&
        typeof (maybePromise as Promise<unknown>).then === "function"
      ) {
        inFlightRef.current = true;
        if (resetTimerRef.current) {
          clearTimeout(resetTimerRef.current);
          resetTimerRef.current = null;
        }
        setInternalStatus("loading");

        try {
          await maybePromise;
          setInternalStatus("success");
          resetTimerRef.current = setTimeout(() => {
            setInternalStatus("idle");
          }, MOTION_DURATION_MS.statusReset);
        } catch (actionErr) {
          logger.warn("ASTD-UI-039", "AsyncButton action execution rejected", {
            scope: "AsyncButton",
            action: "handleClick",
            error: actionErr,
          });
          setInternalStatus("error");
          resetTimerRef.current = setTimeout(() => {
            setInternalStatus("idle");
          }, MOTION_DURATION_MS.statusReset);
        } finally {
          inFlightRef.current = false;
        }
      }
    };

    const scaleValue =
      !reducedMotion && isPressed && !disabled && !isBusy
        ? MOTION_SCALE.press
        : MOTION_SCALE.rest;

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isBusy}
        aria-busy={isBusy || undefined}
        onPointerDown={() => setIsPressed(true)}
        onPointerUp={() => setIsPressed(false)}
        onPointerLeave={() => setIsPressed(false)}
        onPointerCancel={() => setIsPressed(false)}
        onClick={handleClick}
        className={cn(buttonVariants({ variant, size, className }))}
        style={{
          transform:
            reducedMotion || preserveTransform
              ? undefined
              : `scale(${scaleValue})`,
          transition: preserveTransform
            ? undefined
            : reducedMotion
            ? MOTION_TRANSITION.fadeOnly
            : `background-color 140ms ease, border-color 140ms ease, color 140ms ease, ${MOTION_TRANSITION.buttonPress}`,
          ...style,
        }}
        {...props}
      >
        {isBusy && (
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            className="w-3.5 h-3.5 shrink-0"
          >
            <g
              className={reducedMotion ? "" : "animate-spin"}
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            >
              <circle
                cx="8"
                cy="8"
                r="6"
                stroke="currentColor"
                strokeWidth="2"
                strokeOpacity="0.28"
              />
              <path
                d="M14 8a6 6 0 0 0-6-6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          </svg>
        )}
        {effectiveStatus === "success" && !isBusy && (
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            className="w-3.5 h-3.5 text-success shrink-0"
          >
            <path
              d="M3 8.5L6.5 12L13 4.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        {isBusy && loadingAnnouncement && (
          <span className="sr-only" aria-live="polite">
            {loadingAnnouncement}
          </span>
        )}
        {children}
      </button>
    );
  }
);

AsyncButton.displayName = "AsyncButton";
