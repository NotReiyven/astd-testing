import { useEffect } from "react";
import { Check, X } from "lucide-react";
import { BrandLogo } from "../shared/BrandLogo";
import { UserAvatar } from "../shared/UserAvatar";

export interface LicenseTask {
  id: string;
  title: string;
  isDone: boolean;
  phase: 1 | 2;
}

interface TraderLicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  holderName: string;
  avatarUrl?: string | null;
  discordId?: string | null;
  issueDate: string;
  tasks: LicenseTask[];
  completedTasks: number;
  totalTasks: number;
  isVerified: boolean;
}

export function TraderLicenseModal({
  isOpen,
  onClose,
  holderName,
  avatarUrl,
  discordId,
  issueDate,
  tasks,
  completedTasks,
  totalTasks,
  isVerified,
}: TraderLicenseModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Academy Certificate"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/80 p-4 overflow-y-auto animate-fade-in"
    >
      <div className="relative w-full max-w-[480px]">
        {/* Subtle Persona offset backing */}
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/15 border border-foreground/30 p-cut-sm"
        />

        <div className="relative bg-card border-2 border-foreground p-cut-sm overflow-hidden">
          <BrandLogo className="pointer-events-none select-none absolute -right-10 -bottom-10 w-44 h-44 text-foreground/[0.045] -rotate-[12deg]" />

          {/* Header */}
          <div className="relative z-10 flex items-center justify-between gap-3 px-5 py-4 bg-background border-b-2 border-foreground/25">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-skew w-8 h-8 bg-foreground text-background flex items-center justify-center shrink-0">
                <BrandLogo className="p-unskew w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground leading-none">
                  ASTD Academy
                </span>
                <h2 className="text-[16px] font-black italic uppercase tracking-tight text-foreground truncate leading-tight mt-0.5">
                  Trader Certificate
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className={`p-skew px-2.5 py-0.5 font-mono text-[9.5px] font-black uppercase tracking-wider border ${
                  isVerified
                    ? "bg-foreground text-background border-foreground"
                    : "bg-card text-foreground border-foreground/30"
                }`}
              >
                <span className="p-unskew block leading-none">
                  {isVerified ? "Verified" : "Completed"}
                </span>
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close certificate"
                className="game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5 game-undiamond" />
              </button>
            </div>
          </div>

          {/* Holder Row */}
          <div className="relative z-10 px-5 py-4 border-b border-foreground/15 flex items-center gap-3.5">
            <UserAvatar
              avatarUrl={avatarUrl}
              username={holderName}
              discordId={discordId}
              className="w-13 h-13 rounded-[2px] border-2 border-foreground/30 bg-muted shrink-0"
              priority
            />
            <div className="flex flex-col min-w-0 gap-0.5">
              <span className="text-[19px] font-black italic uppercase tracking-tight text-foreground truncate leading-tight">
                {holderName}
              </span>
              <span className="text-[11.5px] font-mono text-muted-foreground tabular-nums">
                {completedTasks}/{totalTasks} checklist tasks done · {issueDate}
              </span>
            </div>
          </div>

          {/* Completed Checklist Grid */}
          <div className="relative z-10 px-5 py-4 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
            {tasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-2 text-[12.5px] min-w-0"
              >
                <span
                  className={`w-4 h-4 rounded-[2px] flex items-center justify-center shrink-0 border ${
                    t.isDone
                      ? "bg-foreground text-background border-foreground"
                      : "border-foreground/25 bg-background"
                  }`}
                >
                  {t.isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
                <span
                  className={`truncate ${
                    t.isDone
                      ? "text-foreground font-semibold"
                      : "text-muted-foreground"
                  }`}
                >
                  {t.title}
                </span>
              </div>
            ))}
          </div>

          {/* Simple Footer */}
          <div className="relative z-10 px-5 py-3 bg-background border-t border-foreground/15 flex items-center justify-between gap-3">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              ASTD Value List
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-skew px-4 py-1.5 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer hover:opacity-90 transition-opacity"
            >
              <span className="p-unskew block leading-none">Done</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
