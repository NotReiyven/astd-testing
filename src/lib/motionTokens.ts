import { useEffect, useState } from "react";
import type { Variants } from "framer-motion";

/**
 * Shared motion tokens used across all interactive primitives and overlays.
 * Rules:
 * - Strictly compositor-friendly properties (`transform`, `opacity`). Never use `transition: all`.
 * - NEVER mount entrance animations (`initial`/`animate`, `whileInView`, or stagger) on
 *   TanStack Virtual rows in MainCanvas.
 * - Always respect `prefers-reduced-motion` via `<MotionConfig reducedMotion="user">`
 *   and `usePrefersReducedMotion()`.
 */
export const MOTION_DURATION_MS = {
  instant: 0,
  fast: 140,
  normal: 180,
  slow: 240,
  showDelay: 180,
  minVisible: 350,
  statusReset: 1800,
  toast: {
    info: 4000,
    success: 4000,
    warning: 5000,
    error: 6000,
    loading: 0, // Persistent until updated or manually dismissed
  },
} as const;

export const MOTION_DURATION_SEC = {
  instant: 0,
  fast: 0.14,
  normal: 0.18,
  slow: 0.24,
} as const;

export const MOTION_EASING = {
  easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
  easeIn: "cubic-bezier(0.4, 0, 1, 1)",
  easeInOut: "cubic-bezier(0.4, 0, 0.2, 1)",
  springPress: "cubic-bezier(0.22, 1, 0.36, 1)",
} as const;

export const MOTION_EASING_ARRAY = {
  easeOut: [0.16, 1, 0.3, 1] as const,
  easeIn: [0.4, 0, 1, 1] as const,
  easeInOut: [0.4, 0, 0.2, 1] as const,
} as const;

export const MOTION_SPRING = {
  tabIndicator: { type: "spring", stiffness: 420, damping: 32 } as const,
  sheet: { type: "spring", stiffness: 360, damping: 34 } as const,
  subtle: { type: "spring", stiffness: 480, damping: 36 } as const,
} as const;

/**
 * Explicit CSS transitions restricted strictly to compositor-friendly properties
 * (`transform`, `opacity`, and subtle color/border feedback). Never use `transition: all`.
 */
export const MOTION_TRANSITION = {
  toastTransformOpacity: `transform ${MOTION_DURATION_MS.normal}ms ${MOTION_EASING.easeOut}, opacity ${MOTION_DURATION_MS.normal}ms ${MOTION_EASING.easeOut}`,
  toastReducedMotion: `opacity ${MOTION_DURATION_MS.fast}ms linear`,
  buttonPress: `transform ${MOTION_DURATION_MS.fast}ms ${MOTION_EASING.springPress}, opacity ${MOTION_DURATION_MS.fast}ms ${MOTION_EASING.springPress}`,
  fadeOnly: `opacity ${MOTION_DURATION_MS.fast}ms ${MOTION_EASING.easeOut}`,
  popoverEnter: `transform ${MOTION_DURATION_MS.fast}ms ${MOTION_EASING.easeOut}, opacity ${MOTION_DURATION_MS.fast}ms ${MOTION_EASING.easeOut}`,
  modalEnter: `transform ${MOTION_DURATION_MS.normal}ms ${MOTION_EASING.easeOut}, opacity ${MOTION_DURATION_MS.normal}ms ${MOTION_EASING.easeOut}`,
  cardHover: `border-color 150ms ${MOTION_EASING.easeOut}, background-color 150ms ${MOTION_EASING.easeOut}`,
} as const;

export const MOTION_SCALE = {
  press: 0.98,
  rest: 1,
} as const;

export const FADE_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: MOTION_DURATION_SEC.fast, ease: MOTION_EASING_ARRAY.easeOut },
  },
  exit: {
    opacity: 0,
    transition: { duration: MOTION_DURATION_SEC.fast, ease: MOTION_EASING_ARRAY.easeIn },
  },
};

export const POPOVER_VARIANTS: Variants = {
  hidden: { opacity: 0, y: -4, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: MOTION_DURATION_SEC.fast, ease: MOTION_EASING_ARRAY.easeOut },
  },
  exit: {
    opacity: 0,
    y: -3,
    scale: 0.98,
    transition: { duration: 0.1, ease: MOTION_EASING_ARRAY.easeIn },
  },
};

export const MODAL_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 6, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: MOTION_DURATION_SEC.normal, ease: MOTION_EASING_ARRAY.easeOut },
  },
  exit: {
    opacity: 0,
    y: 4,
    scale: 0.98,
    transition: { duration: 0.13, ease: MOTION_EASING_ARRAY.easeIn },
  },
};

export const SHEET_VARIANTS: Variants = {
  hidden: { opacity: 0, y: "100%" },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATION_SEC.slow, ease: MOTION_EASING_ARRAY.easeOut },
  },
  exit: {
    opacity: 0,
    y: "100%",
    transition: { duration: MOTION_DURATION_SEC.normal, ease: MOTION_EASING_ARRAY.easeIn },
  },
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Hydration-safe hook that tracks the user's `prefers-reduced-motion` OS/browser setting.
 */
export function usePrefersReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  return prefersReducedMotion;
}
