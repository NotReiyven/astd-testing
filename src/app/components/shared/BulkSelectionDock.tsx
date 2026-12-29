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
      className="fixed bottom-[72px] md:bottom-5 left-0 right-0 z-[80] px-4 pointer-events-none"
    >
      <div className="max-w-2xl mx-auto bg-popover border border-border-strong p-2.5 sm:px-3.5 rounded-[10px] shadow-2xl pointer-events-auto flex flex-col md:flex-row items-center justify-between gap-3 animate-slide-up">
        <div className="flex items-center justify-between w-full md:w-auto gap-2">
          <span
            aria-live="polite"
            className="text-[12.5px] font-semibold text-foreground font-mono tabular-nums px-2 py-1 rounded-[5px] bg-muted border border-border"
          >
            {selectedCount} selected
          </span>
          <button
            type="button"
            onClick={onClearSelection}
            aria-label="Clear selection"
            className="md:hidden w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground rounded-[6px] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 w-full md:w-auto">
          {onPostAsAd && (
            <>
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onPostAsAd}
                className="min-h-[34px] px-3 bg-secondary hover:bg-accent disabled:opacity-50 text-foreground text-[12px] font-semibold rounded-[6px] border border-border hover:border-border-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring flex items-center gap-1.5 cursor-pointer flex-1 md:flex-none justify-center"
                title="Create a new trade ad using these units"
              >
                <GiMegaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Post as ad</span>
              </button>
              <div className="hidden md:block w-px h-5 bg-border mx-0.5" aria-hidden="true" />
            </>
          )}
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={onSendToGive}
            className="min-h-[34px] px-3.5 bg-give hover:brightness-110 disabled:opacity-50 text-give-foreground text-[12px] font-semibold rounded-[6px] transition-[filter,transform] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer flex-1 md:flex-none justify-center inline-flex items-center"
          >
            + Add to Give
          </button>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={onSendToGet}
            className="min-h-[34px] px-3.5 bg-primary hover:brightness-110 disabled:opacity-50 text-primary-foreground text-[12px] font-semibold rounded-[6px] transition-[filter,transform] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer flex-1 md:flex-none justify-center inline-flex items-center"
          >
            + Add to Get
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            aria-label="Clear selection"
            className="hidden md:flex w-8 h-8 items-center justify-center text-muted-foreground hover:text-foreground rounded-[6px] hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
