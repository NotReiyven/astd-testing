import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { GiKeyboard } from "react-icons/gi";
import { useLayoutStore } from "../../../store/useLayoutStore";
import { BrandLogo } from "../shared/BrandLogo";

const SHORTCUTS = [
  { keys: ["Ctrl", "K"], label: "Quick search & page switcher" },
  { keys: ["Ctrl", "J"], label: "Toggle Trade Analyzer dock" },
  { keys: ["/"], label: "Focus 'You Give' search in Analyzer" },
  { keys: ["\\"], label: "Focus 'You Get' search in Analyzer" },
  { keys: ["Ctrl", "V"], label: "Paste Smart Trade text (outside inputs)" },
  { keys: ["Ctrl", "Z"], label: "Undo last Analyzer clear" },
  { keys: ["Ctrl", "S"], label: "Save current Trade Loadout" },
  { keys: ["?"], label: "Show this shortcuts menu" },
  { keys: ["Esc"], label: "Close modal or clear search" },
];

export function KeyboardShortcutsModal() {
  const isOpen = useLayoutStore((s) => s.shortcutsModalOpen);
  const setOpen = useLayoutStore((s) => s.setShortcutsModalOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, setOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100030] flex items-center justify-center p-4 bg-black/78 font-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="absolute inset-0"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md animate-popover-in">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] border border-foreground/30 bg-foreground/12 p-slash-bg pointer-events-none"
        />
        <div className="relative bg-card border-2 border-foreground p-cut-sm flex flex-col overflow-hidden">
          <BrandLogo className="pointer-events-none select-none absolute -right-8 -bottom-8 w-36 h-36 text-foreground/[0.04] -rotate-[14deg]" />

          <div className="relative z-10 px-4 py-3.5 border-b-2 border-foreground bg-background p-halftone flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-skew w-8 h-8 bg-foreground text-background flex items-center justify-center shrink-0">
                <GiKeyboard className="w-4 h-4 p-unskew" />
              </div>
              <div>
                <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground leading-none">
                  SHORTCUTS
                </span>
                <h2 className="text-[15px] font-black italic uppercase tracking-tight text-foreground leading-tight mt-0.5">
                  Keyboard Shortcuts
                </h2>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close shortcuts"
              onClick={() => setOpen(false)}
              className="game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5 game-undiamond" />
            </button>
          </div>

          <div className="relative z-10 p-3.5 flex flex-col gap-1">
            {SHORTCUTS.map((s) => (
              <div
                key={s.label}
                className="flex items-center justify-between gap-3 px-2.5 py-2 border border-transparent hover:border-border-strong hover:bg-background/70 transition-colors"
              >
                <span className="text-[12.5px] text-foreground font-medium">
                  {s.label}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {s.keys.map((k) => (
                    <kbd
                      key={`${s.label}-${k}`}
                      className="p-skew px-2 py-0.5 bg-background border border-border-strong text-[10px] font-mono font-black uppercase text-foreground min-w-[26px] text-center"
                    >
                      <span className="p-unskew block leading-none">{k}</span>
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
