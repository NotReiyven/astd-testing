import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { GiKeyboard } from "react-icons/gi";
import { useLayoutStore } from "../../../store/useLayoutStore";

const SHORTCUTS = [
  { keys: ["⌘", "K"], label: "Command Palette & live unit search" },
  { keys: ["⌘", "J"], label: "Toggle Trade Analyzer dock" },
  { keys: ["/"], label: "Focus 'You Give' search in Analyzer" },
  { keys: ["\\"], label: "Focus 'You Get' search in Analyzer" },
  { keys: ["Ctrl", "V"], label: "Paste Smart Trade text (outside inputs)" },
  { keys: ["⌘", "Z"], label: "Undo last Analyzer clear" },
  { keys: ["⌘", "S"], label: "Save current Trade Preset" },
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
      className="fixed inset-0 z-[1000000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px] animate-fade-in font-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="absolute inset-0"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div className="bg-card border border-border-strong rounded-[12px] shadow-2xl w-full max-w-md relative z-10 flex flex-col overflow-hidden animate-popover-in">
        <div className="px-5 py-3.5 border-b border-border bg-popover/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[6px] bg-primary/12 flex items-center justify-center text-primary border border-primary/25">
              <GiKeyboard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[14.5px] font-semibold text-foreground leading-tight">
                Keyboard shortcuts
              </h2>
              <p className="text-[12px] text-muted-foreground">
                Navigate and trade faster
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close shortcuts"
            onClick={() => setOpen(false)}
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-1.5">
          {SHORTCUTS.map((s) => (
            <div
              key={s.label}
              className="flex items-center justify-between gap-3 px-2 py-1.5 rounded-[6px] hover:bg-accent/40 transition-colors"
            >
              <span className="text-[13px] text-foreground/90 font-medium">
                {s.label}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {s.keys.map((k) => (
                  <kbd
                    key={`${s.label}-${k}`}
                    className="px-1.5 py-0.5 rounded-[4px] bg-popover border border-border text-[11px] font-mono font-semibold text-foreground min-w-[24px] text-center"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
