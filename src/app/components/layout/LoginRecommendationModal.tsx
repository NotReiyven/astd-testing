import { useEffect, useRef } from "react";
import { GiCharacter } from "react-icons/gi";
import { useAuthStore } from "../../../store/useAuthStore";
import { triggerHaptic } from "../../../data/helpers";
import { AsyncButton } from "../ui/AsyncButton";

export function LoginRecommendationModal({
  isOpen,
  onClose,
  channelName,
}: {
  isOpen: boolean;
  onClose: () => void;
  channelName: string;
}) {
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const dialogRef = useRef<HTMLDivElement>(null);
  const initialFocusRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const timer = window.setTimeout(() => {
      initialFocusRef.current?.focus();
    }, 20);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        triggerHaptic("light");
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

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (
            document.activeElement === last ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const title =
    channelName === "inventory"
      ? "Inventory & Vault Access"
      : "Live Trading Board";
  const desc =
    channelName === "inventory"
      ? "Logging in with Discord allows you to sync your personal unit collection, track your net worth, and manage your wishlist securely."
      : "You can browse active community listings while logged out, but logging in lets you post trades, comment in discussions, and message traders directly.";

  const perks =
    channelName === "inventory"
      ? [
          "Sync your owned units and net worth across devices",
          "Save wishlist entries and vault layout preferences",
          "Keep academy checklist, loadouts, and journal backed up",
        ]
      : [
          "Post live trade ads and manage active listings",
          "Reply in trade discussions and track offers",
          "Sync your profile, wishlist, and saved loadouts",
        ];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Sign In Recommendation"
      aria-labelledby="login-rec-title"
      aria-describedby="login-rec-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          triggerHaptic("light");
          onClose();
        }
      }}
      className="fixed inset-0 z-[1000000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-[2px] animate-fade-in select-none font-sans"
    >
      <div className="relative bg-card border border-border-strong rounded-xl max-w-[460px] w-full overflow-hidden shadow-[0_28px_72px_-20px_rgba(0,0,0,0.85)] animate-slide-up">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-foreground/20 z-10"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-foreground/20 z-10"
        />

        <div className="px-5 pt-5 pb-4 border-b border-border bg-canvas-dots flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-secondary border border-border-strong flex items-center justify-center shrink-0 text-foreground">
              <GiCharacter className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-0.5">
                {title}
              </span>
              <h3
                id="login-rec-title"
                className="text-[16px] font-bold text-foreground tracking-tight leading-snug"
              >
                Login recommended
              </h3>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              triggerHaptic("light");
              onClose();
            }}
            className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer min-w-[28px] min-h-[28px] flex items-center justify-center shrink-0"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className="w-4 h-4"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 4L12 12M12 4L4 12" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-5 space-y-4">
          <p id="login-rec-desc" className="text-[13px] text-muted-foreground leading-relaxed">
            {desc}
          </p>

          <ul className="rounded-lg border border-border bg-background divide-y divide-border/70 overflow-hidden">
            {perks.map((perk) => (
              <li
                key={perk}
                className="px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-foreground/90"
              >
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-[1px] bg-foreground/60 rotate-45 shrink-0"
                />
                <span>{perk}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="px-5 py-3.5 border-t border-border bg-background/70 flex items-center justify-between gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-card font-mono text-[10px] text-foreground/75">
              Esc
            </kbd>
            <span>guest mode</span>
          </span>

          <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
            <button
              ref={initialFocusRef}
              type="button"
              onClick={() => {
                triggerHaptic("light");
                onClose();
              }}
              className="flex-1 sm:flex-none px-3.5 py-2 rounded-lg border border-border bg-secondary/70 hover:bg-muted hover:border-border-strong text-foreground text-[12px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[36px]"
            >
              Continue as Guest
            </button>
            <AsyncButton
              onClick={async () => {
                triggerHaptic("medium");
                await loginWithDiscord();
              }}
              className="flex-1 sm:flex-none px-4 py-2 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-2"
            >
              <GiCharacter className="w-4 h-4" />
              <span>Login with Discord</span>
            </AsyncButton>
          </div>
        </div>
      </div>
    </div>
  );
}


