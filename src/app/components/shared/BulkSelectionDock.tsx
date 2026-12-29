import { X } from "lucide-react";
import { GiMegaphone } from "react-icons/gi";

interface BulkSelectionDockProps {
  selectedCount: number;
  onClearSelection: () => void;
  onPostAsAd?: () => void;
  onSendToGive: () => void;
  onSendToGet: () => void;
}

export function BulkSelectionDock({
  selectedCount,
  onClearSelection,
  onPostAsAd,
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
      <div className="max-w-2xl mx-auto relative pointer-events-auto animate-popover-in">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[5px] translate-y-[5px] border border-foreground/30 bg-foreground/12 p-slash-bg pointer-events-none"
        />

        <div className="relative bg-card border-2 border-foreground p-cut-sm p-2.5 sm:px-4 p-halftone flex flex-col md:flex-row items-center justify-between gap-2.5">
          <div className="flex items-center justify-between w-full md:w-auto gap-2">
            <span
              aria-live="polite"
              className="p-skew px-2.5 py-1 bg-foreground text-background text-[11px] font-mono font-black uppercase tracking-wider tabular-nums"
            >
              <span className="p-unskew block">
                {selectedCount} Selected
              </span>
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Clear selection"
              className="md:hidden game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5 game-undiamond" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 w-full md:w-auto">
            {onPostAsAd && (
              <>
                <button
                  type="button"
                  disabled={selectedCount === 0}
                  onClick={onPostAsAd}
                  className="p-skew p-hard-press min-h-[34px] px-3.5 bg-background hover:bg-muted disabled:opacity-50 text-foreground text-[11px] font-black italic uppercase tracking-wider border border-border-strong hover:border-foreground cursor-pointer flex-1 md:flex-none flex items-center justify-center"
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
                <div
                  className="hidden md:block w-px h-5 bg-border-strong mx-0.5"
                  aria-hidden="true"
                />
              </>
            )}

            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={onSendToGive}
              className="p-skew p-hard-press min-h-[34px] px-3.5 bg-background hover:bg-give text-foreground hover:text-give-foreground border border-give/70 disabled:opacity-50 text-[11px] font-black italic uppercase tracking-wider cursor-pointer flex-1 md:flex-none inline-flex items-center justify-center"
            >
              <span className="p-unskew block">+ Add to Give</span>
            </button>

            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={onSendToGet}
              className="p-skew p-hard-press p-hard-shadow-sm min-h-[34px] px-3.5 bg-foreground text-background border border-foreground disabled:opacity-50 text-[11px] font-black italic uppercase tracking-wider cursor-pointer flex-1 md:flex-none inline-flex items-center justify-center"
            >
              <span className="p-unskew block">+ Add to Get</span>
            </button>

            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Clear selection"
              className="hidden md:flex game-diamond w-7 h-7 ml-1 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5 game-undiamond" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
