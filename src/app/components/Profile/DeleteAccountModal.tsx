import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { GiTrashCan, GiSpinningBlades } from "react-icons/gi";
import { useAuthStore } from "../../../store/useAuthStore";
import { triggerHaptic } from "../../../data/helpers";

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  username: string;
}

const CONFIRMATION_TARGET = "delete my account";

export function DeleteAccountModal({
  isOpen,
  onClose,
  username,
}: DeleteAccountModalProps) {
  const [confirmationInput, setConfirmationInput] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const deleteAccount = useAuthStore((s) => s.deleteAccount);

  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const isConfirmed =
    confirmationInput.trim().toLowerCase() === CONFIRMATION_TARGET;

  // Focus management & Escape listener
  useEffect(() => {
    if (!isOpen) {
      setConfirmationInput("");
      setErrorMessage(null);
      setIsDeleting(false);
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        e.preventDefault();
        onClose();
      }

      // Basic tab loop focus trap
      if (e.key === "Tab" && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex="0"]'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen) return null;

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmed || isDeleting) return;

    triggerHaptic("heavy");
    setIsDeleting(true);
    setErrorMessage(null);

    const result = await deleteAccount(confirmationInput.trim());

    if (!result.success) {
      setIsDeleting(false);
      setErrorMessage(
        result.error || "Failed to delete account. Please try again."
      );
    } else {
      setIsDeleting(false);
      onClose();
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
      aria-describedby="delete-account-desc"
      className="fixed inset-0 z-[100040] flex items-center justify-center p-4 bg-black/80 select-none"
    >
      <div ref={modalRef} className="relative w-full max-w-md animate-popover-in">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] border border-[#dc2626]/50 bg-[#b91c1c]/15 p-slash-bg pointer-events-none"
        />
        <div className="relative bg-card border-2 border-[#dc2626] p-cut-sm overflow-hidden flex flex-col text-foreground">
          {/* Header */}
          <div className="px-5 py-4 border-b-2 border-[#dc2626] flex items-center justify-between bg-background p-halftone">
            <div className="flex items-center gap-3">
              <span className="p-skew w-8 h-8 bg-[#b91c1c] text-white flex items-center justify-center shrink-0">
                <GiTrashCan className="w-4 h-4 p-unskew" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#ef4444] leading-none">
                  PERMANENT ACTION
                </span>
                <h2
                  id="delete-account-title"
                  className="text-[15px] font-black italic uppercase tracking-tight text-foreground mt-0.5 leading-none"
                >
                  Delete Account
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              aria-label="Close delete account dialog"
              className="game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="text-[15px] leading-none game-undiamond">&times;</span>
            </button>
          </div>

          {/* Content & Form */}
          <form onSubmit={handleDelete} className="p-5 flex flex-col gap-4">
            <div id="delete-account-desc" className="flex flex-col gap-2.5 text-[12.5px] text-muted-foreground leading-relaxed">
              <p>
                This action is permanent and cannot be undone. You are deleting the account for{" "}
                <strong className="text-foreground font-black italic uppercase">{username}</strong>.
              </p>
              <div className="p-3 bg-background border border-border-strong text-[12px] flex flex-col gap-1.5 text-foreground/90">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#ef4444]">
                  ◆ Data Permanently Erased:
                </span>
                <ul className="space-y-1 text-muted-foreground text-[12px]">
                  <li>▸ All active and archived trading ads</li>
                  <li>▸ All comments and comment votes</li>
                  <li>▸ Your inventory vault items and wishlist</li>
                  <li>▸ Profile customization, banner, and bio</li>
                  <li>▸ Your account and login session</li>
                </ul>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                aria-live="polite"
                className="p-3 bg-[#b91c1c]/15 border border-[#dc2626] text-[#ef4444] text-[12px] font-mono"
              >
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="confirmation-input"
                className="text-[12px] text-foreground font-medium"
              >
                Type <span className="font-mono font-bold text-[#ef4444] select-all">delete my account</span> to confirm:
              </label>
              <input
                id="confirmation-input"
                name="account_deletion_confirmation"
                ref={inputRef}
                type="text"
                autoComplete="off"
                spellCheck="false"
                disabled={isDeleting}
                value={confirmationInput}
                onChange={(e) => setConfirmationInput(e.target.value)}
                placeholder="delete my account"
                className="w-full px-3 py-2 text-base sm:text-[13px] bg-input p-cut-sm border border-border-strong text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-[#dc2626] font-mono transition-colors"
              />
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-border-strong flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isDeleting}
                className="p-skew p-hard-press px-4 py-2 text-[11px] font-black italic uppercase tracking-wider border border-border-strong hover:border-foreground bg-card text-foreground cursor-pointer disabled:opacity-50"
              >
                <span className="p-unskew block">Cancel</span>
              </button>
              <button
                type="submit"
                disabled={!isConfirmed || isDeleting}
                className={`p-skew p-hard-press px-4 py-2 text-[11px] font-black italic uppercase tracking-wider text-white border transition-colors ${
                  isConfirmed && !isDeleting
                    ? "bg-[#b91c1c] hover:bg-[#dc2626] border-[#dc2626] cursor-pointer"
                    : "bg-[#b91c1c]/35 border-[#dc2626]/40 text-white/50 cursor-not-allowed"
                }`}
              >
                <span className="p-unskew flex items-center gap-2">
                  {isDeleting && (
                    <GiSpinningBlades
                      className="w-3.5 h-3.5 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>{isDeleting ? "Deleting..." : "Delete Account"}</span>
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
}
