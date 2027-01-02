import { X } from "lucide-react";
import { GiMegaphone, GiUpgrade } from "react-icons/gi";

interface BulkSelectionDockProps {
  selectedCount: number;
  onClearSelection: () => void;
  onPostAsAd?: () => void;
  onTradeFinder?: () => void;
  onSendToGive: () => void;
  onSendToGet: () => void;
}

export function BulkSelectionDock({
  selectedCount,
  onClearSelection,
  onPostAsAd,
  onTradeFinder,
  onSendToGive,
  onSendToGet,
}: BulkSelectionDockProps) {
  if (selectedCount === 0) return null;

  return (
    <div
      role="region"
      aria-label="Bulk selection actions"
      className="fixed bottom-[72px] md:bottom-5 left-0 right-0 z-[80] px-3 sm:px-4 pointer-events-none"
    >
      <div className="max-w-3xl mx-auto pointer-events-auto animate-popover-in">
        <div className="relative bg-card border-2 border-foreground px-3 py-2.5 sm:px-4 sm:py-2.5 shadow-[5px_5px_0_rgba(0,0,0,0.45)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          {/* Left: Single-line selection count + mobile close */}
          <div className="flex items-center justify-between sm:justify-start gap-2.5 shrink-0">
            <span
              aria-live="polite"
              className="p-skew px-3 py-1 bg-foreground text-background border border-foreground whitespace-nowrap inline-flex items-center shrink-0"
            >
              <span className="p-unskew flex items-center gap-1.5 font-mono text-[11px] font-black uppercase tracking-wider tabular-nums leading-none">
                <span className="text-[13px]">{selectedCount}</span>
                <span>Selected</span>
              </span>
            </span>

            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Clear selection"
              title="Clear selection"
              className="sm:hidden game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors duration-100"
            >
              <X className="w-3.5 h-3.5 game-undiamond" aria-hidden="true" />
            </button>
          </div>

          {/* Right: Single-row action strip on desktop, tidy 2x2 grid on mobile */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2 min-w-0">
            {onTradeFinder && (
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onTradeFinder}
                className="p-skew h-8 px-3 bg-foreground hover:opacity-90 disabled:opacity-50 text-background text-[11px] font-black italic uppercase tracking-wider border border-foreground cursor-pointer flex items-center justify-center whitespace-nowrap transition-opacity duration-100"
                title="Find trade offers using these selected units"
              >
                <span className="p-unskew flex items-center gap-1.5">
                  <GiUpgrade
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Trade Finder</span>
                </span>
              </button>
            )}

            {onPostAsAd && (
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onPostAsAd}
                className="p-skew h-8 px-3 bg-background hover:bg-foreground hover:text-background disabled:opacity-50 text-foreground text-[11px] font-black italic uppercase tracking-wider border border-border-strong hover:border-foreground cursor-pointer flex items-center justify-center whitespace-nowrap transition-colors duration-100"
                title="Create a new trade ad using these units"
              >
                <span className="p-unskew flex items-center gap-1.5">
                  <GiMegaphone
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Post Ad</span>
                </span>
              </button>
            )}

            <div
              className="hidden sm:block w-px h-5 bg-border-strong mx-0.5 shrink-0"
              aria-hidden="true"
            />

            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={onSendToGive}
              className="p-skew h-8 px-3 bg-background hover:bg-give text-foreground hover:text-give-foreground border border-give/80 disabled:opacity-50 text-[11px] font-black italic uppercase tracking-wider cursor-pointer inline-flex items-center justify-center whitespace-nowrap transition-colors duration-100"
              title="Add selected units to the Give side in Trade Analyzer"
            >
              <span className="p-unskew block">+ Give</span>
            </button>

            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={onSendToGet}
              className="p-skew h-8 px-3 bg-background hover:bg-foreground hover:text-background text-foreground border border-foreground/80 disabled:opacity-50 text-[11px] font-black italic uppercase tracking-wider cursor-pointer inline-flex items-center justify-center whitespace-nowrap transition-colors duration-100"
              title="Add selected units to the Get side in Trade Analyzer"
            >
              <span className="p-unskew block">+ Get</span>
            </button>

            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Clear selection"
              title="Clear selection"
              className="hidden sm:flex game-diamond w-7 h-7 ml-1.5 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white items-center justify-center cursor-pointer shrink-0 transition-colors duration-100"
            >
              <X className="w-3.5 h-3.5 game-undiamond" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
