// ================================================
// FILE: src/app/components/ProfileChannel/tabs/JournalTab.tsx
// ================================================

import { GiPadlock } from "react-icons/gi";
import { TradeJournalTab } from "../../Profile/TradeJournalTab";
import { useTradeStore } from "../../../../store/useTradeStore";
import { ProfileChannelState } from "../hooks/useProfileChannelState";

export function JournalTab({ state }: { state: ProfileChannelState }) {
  const { isOwner, journalPublic } = state;
  const toggleJournalPrivacy = useTradeStore((s) => s.toggleJournalPrivacy);

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="relative p-cut-sm border border-border-strong bg-background p-halftone px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden">
        <div className="relative z-10 flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
            <span>Trade Journal</span>
          </div>
          <h3 className="text-[19px] font-black italic uppercase tracking-tight text-foreground leading-none">
            Trade Journal
          </h3>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Log completed trades, track live profit drift, and review strategy performance.
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            role="switch"
            aria-checked={journalPublic}
            onClick={() => toggleJournalPrivacy()}
            className={`relative z-10 p-skew p-hard-press px-3 py-1.5 border text-[10px] font-black uppercase tracking-wider cursor-pointer shrink-0 self-start sm:self-center ${
              journalPublic
                ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                : "bg-card text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
            }`}
          >
            <span className="p-unskew flex items-center gap-2 leading-none">
              <span
                className={`w-1.5 h-1.5 rotate-45 ${
                  journalPublic ? "bg-emerald-500" : "bg-muted-foreground"
                }`}
              />
              <span>{journalPublic ? "Public Journal" : "Private Journal"}</span>
            </span>
          </button>
        )}
      </div>

      {isOwner || journalPublic ? (
        <TradeJournalTab />
      ) : (
        <div className="flex flex-col items-center gap-3 text-center py-12 px-6 p-cut-sm border border-dashed border-border-strong bg-card p-halftone">
          <div className="p-skew w-12 h-12 bg-background border border-border-strong flex items-center justify-center text-muted-foreground">
            <GiPadlock className="w-5 h-5 p-unskew" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h4 className="text-[15px] font-black italic uppercase text-foreground">
              This Journal Is Private
            </h4>
            <p className="text-[12px] font-mono text-muted-foreground">
              This trader has chosen not to share their trade journal.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}