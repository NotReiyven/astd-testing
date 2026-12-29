import { useState, useEffect, useMemo } from "react";
import { Check, Copy, RotateCw, Printer, X } from "lucide-react";
import { BrandLogo } from "../shared/BrandLogo";
import { UserAvatar } from "../shared/UserAvatar";
import { copyTextWithFallback, triggerHaptic } from "../../../data/helpers";
import { useToastStore } from "../../../store/useToastStore";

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
  userId?: string | null;
  issueDate: string;
  fireZioAvatar: string;
  tasks: LicenseTask[];
  completedTasks: number;
  totalTasks: number;
  vaultCount: number;
  wishlistCount: number;
  presetsCount: number;
  isVerified: boolean;
}

function hashSerial(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

function Barcode({ code }: { code: string }) {
  const bars = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < code.length; i++) {
      const c = code.charCodeAt(i);
      out.push((c % 3) + 1);
      out.push(((c >> 2) % 2) + 1);
    }
    return out;
  }, [code]);

  return (
    <div aria-hidden="true" className="flex items-stretch h-6 gap-[2px] opacity-75">
      {bars.map((w, idx) => (
        <span
          key={idx}
          className="h-full bg-foreground"
          style={{
            width: `${w}px`,
            opacity: idx % 2 === 0 ? 0.9 : 0.25,
          }}
        />
      ))}
    </div>
  );
}

export function TraderLicenseModal({
  isOpen,
  onClose,
  holderName,
  avatarUrl,
  discordId,
  userId,
  issueDate,
  fireZioAvatar,
  tasks,
  completedTasks,
  totalTasks,
  vaultCount,
  wishlistCount,
  presetsCount,
  isVerified,
}: TraderLicenseModalProps) {
  const [flipped, setFlipped] = useState(false);
  const [copiedSerial, setCopiedSerial] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const serial = useMemo(() => {
    const year = new Date().getFullYear();
    const seed = userId || discordId || holderName || "ASTD-GUEST";
    return `ASTD-${year}-${hashSerial(seed)}`;
  }, [userId, discordId, holderName]);

  const tierLabel = isVerified ? "Verified Trader" : "Licensed Trader";
  const pct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  useEffect(() => {
    if (!isOpen) return;
    setFlipped(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopySerial = async () => {
    triggerHaptic("light");
    const ok = await copyTextWithFallback(serial);
    if (ok) {
      setCopiedSerial(true);
      useToastStore.getState().addToast(`Copied ${serial}`, "success");
      setTimeout(() => setCopiedSerial(false), 1600);
    }
  };

  const handleCopySummary = async () => {
    triggerHaptic("light");
    const text = [
      `ASTD Value List - ${tierLabel}`,
      `Holder: ${holderName}`,
      `Serial: ${serial}`,
      `Issued: ${issueDate}`,
      `Progress: ${completedTasks}/${totalTasks} (${pct}%)`,
    ].join("\n");
    const ok = await copyTextWithFallback(text);
    if (ok) {
      setCopiedSummary(true);
      useToastStore.getState().addToast("License details copied.", "success");
      setTimeout(() => setCopiedSummary(false), 1800);
    }
  };

  const handlePrint = () => {
    triggerHaptic("light");
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Official Trader License"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/85 p-4 overflow-y-auto animate-fade-in"
    >
      <div className="w-full max-w-[600px] flex flex-col gap-3">
        {/* Card */}
        <div className="relative bg-card border border-border-strong rounded-[12px] overflow-hidden shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-border bg-popover/50">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-[6px] bg-foreground text-background flex items-center justify-center shrink-0">
                <BrandLogo className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground leading-none">
                  ASTD Value List Academy
                </span>
                <h1 className="text-[15px] font-bold uppercase tracking-[0.08em] text-foreground truncate leading-tight mt-1">
                  Official Trader License
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`px-2 py-0.5 rounded-[4px] font-mono text-[10px] font-bold uppercase tracking-wider border ${
                  isVerified
                    ? "bg-foreground text-background border-foreground"
                    : "bg-popover text-foreground border-border-strong"
                }`}
              >
                {isVerified ? "Verified" : "Licensed"}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close license"
                className="w-7 h-7 rounded-[5px] flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!flipped ? (
            /* Front */
            <div className="px-6 py-5 flex flex-col gap-5">
              {/* Holder + Serial */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <UserAvatar
                    avatarUrl={avatarUrl}
                    username={holderName}
                    discordId={discordId}
                    className="w-14 h-14 rounded-[8px] border border-border-strong bg-muted shrink-0"
                    priority
                  />
                  <div className="flex flex-col min-w-0 gap-0.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                      License Holder
                    </span>
                    <span className="text-[20px] font-black italic uppercase tracking-tight text-foreground truncate leading-tight">
                      {holderName}
                    </span>
                    <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                      Issued {issueDate} · {completedTasks}/{totalTasks} complete
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopySerial()}
                  title="Copy serial ID"
                  className="self-start sm:self-center flex flex-col items-start sm:items-end gap-0.5 px-2.5 py-1.5 rounded-[6px] bg-popover hover:bg-accent border border-border transition-colors cursor-pointer shrink-0"
                >
                  <span className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    {copiedSerial ? (
                      <>
                        <Check className="w-2.5 h-2.5 text-[#22c55e]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-2.5 h-2.5" />
                        Serial
                      </>
                    )}
                  </span>
                  <span className="text-[11.5px] font-mono font-bold text-foreground tracking-wider tabular-nums">
                    {serial}
                  </span>
                </button>
              </div>

              {/* Clean Endorsements List (2 balanced columns, zero truncation) */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 py-4 border-y border-border">
                {tasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-2 text-[12px] min-w-0"
                  >
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                        t.isDone
                          ? "bg-foreground text-background"
                          : "border border-border"
                      }`}
                    >
                      {t.isDone && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span
                      className={
                        t.isDone
                          ? "text-foreground font-medium"
                          : "text-muted-foreground"
                      }
                    >
                      {t.title}
                    </span>
                  </div>
                ))}
              </div>

              {/* Footer: Signature + Barcode + Seal */}
              <div className="flex items-center justify-between gap-4 pt-0.5">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={fireZioAvatar}
                    alt="Fire Zio"
                    className="w-10 h-10 rounded-[6px] border border-border object-cover bg-muted shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[17px] font-black italic text-foreground tracking-tight leading-none">
                      Fire Zio
                    </span>
                    <span className="text-[9.5px] font-mono text-muted-foreground uppercase tracking-wider mt-1">
                      Chief Market Analyst
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden sm:block">
                    <Barcode code={serial} />
                  </div>
                  <div
                    className={`px-3 py-1.5 rounded-[5px] border-2 font-mono text-[10px] font-bold uppercase tracking-widest -rotate-6 select-none ${
                      isVerified
                        ? "border-foreground text-foreground"
                        : "border-border-strong text-muted-foreground"
                    }`}
                  >
                    {isVerified ? "Verified" : "Certified"}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Back (Transcript) */
            <div className="px-6 py-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    Academy Transcript
                  </span>
                  <h2 className="text-[15px] font-bold text-foreground">
                    {completedTasks}/{totalTasks} completed ({pct}%)
                  </h2>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground tabular-nums">
                  <span>
                    Vault <strong className="text-foreground">{vaultCount}</strong>
                  </span>
                  <span>
                    Wishlist <strong className="text-foreground">{wishlistCount}</strong>
                  </span>
                  <span>
                    Presets <strong className="text-foreground">{presetsCount}</strong>
                  </span>
                </div>
              </div>

              <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-foreground"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {tasks.map((t, idx) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-[5px] border border-border bg-popover/40 text-[12px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-mono text-muted-foreground tabular-nums w-4 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={
                          t.isDone ? "text-foreground font-medium" : "text-muted-foreground"
                        }
                      >
                        {t.title}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-mono uppercase shrink-0 ${
                        t.isDone ? "text-[#22c55e] font-bold" : "text-muted-foreground/70"
                      }`}
                    >
                      {t.isDone ? "Done" : "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setFlipped((f) => !f);
              }}
              className="h-8 px-3 rounded-[6px] bg-card hover:bg-accent border border-border text-[11.5px] font-mono text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{flipped ? "Front" : "Transcript"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="h-8 px-3 rounded-[6px] bg-card hover:bg-accent border border-border text-[11.5px] font-mono text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#22c55e]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="h-8 px-3 rounded-[6px] bg-card hover:bg-accent border border-border text-[11.5px] font-mono text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-[6px] bg-primary hover:brightness-110 text-primary-foreground text-[11.5px] font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
