import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { GiCharacter } from "react-icons/gi";
import { useAuthStore } from "../../../store/useAuthStore";
import { triggerHaptic } from "../../../data/helpers";
import { AsyncButton } from "../ui/AsyncButton";
import { BrandLogo } from "../shared/BrandLogo";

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
      ? "YOUR VAULT"
      : "TRADING ADS";
  const desc =
    channelName === "inventory"
      ? "Logging in with Discord syncs your personal unit collection, tracks net worth across devices, and saves your wishlist."
      : "You can browse active community listings while logged out, or sign in to post trades, reply in threads, and message traders directly.";

  const perks =
    channelName === "inventory"
      ? [
          "Sync owned units and net worth across devices",
          "Save wishlist entries and vault layout preferences",
          "Keep academy checklist, slang notes, and journal backed up",
        ]
      : [
          "Post live trade ads and manage active listings",
          "Reply in trade discussions and track offers",
          "Sync your profile, wishlist, and trade journal",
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
      className="fixed inset-0 z-[100040] flex items-center justify-center p-4 bg-black/80 select-none font-sans"
    >
      <div className="relative max-w-[468px] w-full animate-popover-in">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] border border-foreground/30 bg-foreground/12 p-slash-bg pointer-events-none"
        />

        <div className="relative bg-card border-2 border-foreground p-cut-sm overflow-hidden">
          <BrandLogo className="pointer-events-none select-none absolute -right-8 -bottom-8 w-36 h-36 text-foreground/[0.04] -rotate-[14deg]" />

          <div className="relative z-10 px-5 py-4 border-b-2 border-foreground bg-background p-halftone flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-skew w-9 h-9 bg-foreground text-background flex items-center justify-center shrink-0">
                <GiCharacter className="w-4.5 h-4.5 p-unskew" />
              </div>
              <div className="min-w-0">
                <span className="block text-[9.5px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground mb-0.5">
                  {title}
                </span>
                <h3
                  id="login-rec-title"
                  className="text-[16px] font-black italic uppercase tracking-tight text-foreground leading-snug"
                >
                  Sign In Recommended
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
              className="game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5 game-undiamond" />
            </button>
          </div>

          <div className="relative z-10 px-5 py-4 space-y-4">
            <p
              id="login-rec-desc"
              className="text-[12.5px] text-muted-foreground leading-relaxed"
            >
              {desc}
            </p>

            <ul className="border border-border-strong bg-background divide-y divide-border overflow-hidden">
              {perks.map((perk) => (
                <li
                  key={perk}
                  className="px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-foreground"
                >
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 bg-foreground rotate-45 shrink-0"
                  />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative z-10 px-5 py-3.5 border-t-2 border-foreground bg-background flex items-center justify-between gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              <kbd className="px-1.5 py-0.5 border border-border-strong bg-card text-foreground font-bold">
                ESC
              </kbd>
              <span>Guest</span>
            </span>

            <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto">
              <button
                ref={initialFocusRef}
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  onClose();
                }}
                className="p-skew p-hard-press flex-1 sm:flex-none px-4 py-2 border border-border-strong hover:border-foreground bg-card text-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block">Guest Mode</span>
              </button>
              <AsyncButton
                preserveTransform
                onClick={async () => {
                  triggerHaptic("medium");
                  await loginWithDiscord();
                }}
                className="p-skew p-hard-press p-hard-shadow-sm flex-1 sm:flex-none px-4 py-2 rounded-none bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider flex items-center justify-center"
              >
                <span className="p-unskew inline-flex items-center gap-1.5">
                  <GiCharacter className="w-3.5 h-3.5" />
                  <span>Login with Discord</span>
                </span>
              </AsyncButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
