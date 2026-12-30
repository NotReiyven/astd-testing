// ================================================
// FILE: src/app/components/MainCanvas/UnitCard/SentimentVoteStrip.tsx
// ================================================

import { useEffect, memo } from "react";
import { FiTrendingUp, FiTrendingDown } from "react-icons/fi";
import { useUnitSentimentStore } from "../../../../store/useUnitSentimentStore";
import { useAuthStore } from "../../../../store/useAuthStore";
import { triggerHaptic } from "../../../../data/helpers";
import { useToastStore } from "../../../../store/useToastStore";

export const SentimentVoteStrip = memo(function SentimentVoteStrip({
  unitId,
}: {
  unitId: string;
}) {
  const profile = useAuthStore((s) => s.profile);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const addToast = useToastStore((s) => s.addToast);

  const aggregate = useUnitSentimentStore((s) => s.aggregates[unitId]);
  const userVote = useUnitSentimentStore(
    (s) => (profile ? s.userVotes[profile.id]?.[unitId] : undefined) ?? 0
  );
  const pending = useUnitSentimentStore((s) =>
    Boolean(s.pendingUnitIds[unitId])
  );
  const vote = useUnitSentimentStore((s) => s.vote);
  const fetchAggregates = useUnitSentimentStore((s) => s.fetchAggregates);
  const fetchUserVotes = useUnitSentimentStore((s) => s.fetchUserVotes);
  const profileId = profile?.id ?? null;

  useEffect(() => {
    void fetchAggregates([unitId]);
    if (profileId) {
      void fetchUserVotes(profileId);
    }
  }, [unitId, profileId, fetchAggregates, fetchUserVotes]);

  const upvotes = aggregate?.upvotes ?? 0;
  const downvotes = aggregate?.downvotes ?? 0;
  const total = upvotes + downvotes;
  const pct = total > 0 ? Math.round((upvotes / total) * 100) : null;

  const handleVote = (value: 1 | -1, e: React.MouseEvent) => {
    e.stopPropagation();

    // Guests must be signed in to vote
    if (!profile) {
      triggerHaptic("medium");
      addToast("Sign in with Discord to vote on market sentiment.", "warning", {
        action: {
          label: "Login",
          onClick: () => void loginWithDiscord(),
        },
      });
      return;
    }

    if (pending) return;
    triggerHaptic("light");
    void vote(unitId, profile.id, value);
  };

  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={(e) => handleVote(1, e)}
        aria-label="Vote higher next week"
        aria-pressed={userVote === 1}
        title={
          pct === null
            ? "Will this unit be higher next week? Vote higher."
            : `${pct}% bullish (${total} vote${total === 1 ? "" : "s"})`
        }
        className={`flex items-center justify-center w-6 h-6 rounded-[2px] border transition-[background-color,border-color,color,transform] active:scale-95 cursor-pointer ${
          userVote === 1
            ? "bg-emerald-600 text-white border-emerald-400"
            : "bg-popover/90 border-border-strong/75 text-muted-foreground hover:text-foreground hover:border-foreground"
        }`}
      >
        <FiTrendingUp className="w-3 h-3" />
      </button>
      <button
        type="button"
        onClick={(e) => handleVote(-1, e)}
        aria-label="Vote lower next week"
        aria-pressed={userVote === -1}
        title="Will this unit be lower next week? Vote lower."
        className={`flex items-center justify-center w-6 h-6 rounded-[2px] border transition-[background-color,border-color,color,transform] active:scale-95 cursor-pointer ${
          userVote === -1
            ? "bg-[#b91c1c] text-white border-[#f87171]/60"
            : "bg-popover/90 border-border-strong/75 text-muted-foreground hover:text-foreground hover:border-foreground"
        }`}
      >
        <FiTrendingDown className="w-3 h-3" />
      </button>
      {pct !== null && (
        <span
          className="text-[9.5px] font-mono font-black text-foreground/75 tabular-nums ml-0.5 leading-none"
          title={`${upvotes} higher, ${downvotes} lower`}
        >
          {pct}%
        </span>
      )}
    </div>
  );
});