import { useState } from "react";
import {
  usePresence,
  GuestPresenceAvatar,
  normalizeStatusPreference,
  STATUS_COLORS,
} from "../../../hooks/usePresence";
import { useProfileStore, UserProfileData } from "../../../store/useProfileStore";
import { getInitials } from "../TradeAnalyzer/summaryUtils";
import { UserAvatar } from "../shared/UserAvatar";

const TILE_TILTS = ["-rotate-[2.5deg]", "rotate-[2deg]", "-rotate-[1.5deg]", "rotate-[2.5deg]"];

export function LiveAvatars() {
  const { users, guestUsers, guestCount, totalCount } = usePresence();
  const openPopout = useProfileStore((s) => s.openPopout);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>(
    {}
  );

  if (totalCount === 0) return null;

  const MAX_VISIBLE = 4;
  const visibleLoggedIn = users.slice(0, MAX_VISIBLE);
  const remainingSlots = Math.max(0, MAX_VISIBLE - visibleLoggedIn.length);
  const visibleGuests = guestUsers.slice(0, remainingSlots);
  const shownBubblesCount = visibleLoggedIn.length + visibleGuests.length;
  const extraCount = Math.max(0, totalCount - shownBubblesCount);

  return (
    <div className="flex items-center shrink min-w-0">
      {/* Compact live presence tag for screens below xl */}
      <div
        className="flex xl:hidden p-skew items-center bg-card border border-border-strong px-2.5 h-7 shrink-0 cursor-default select-none"
        title={`${totalCount} online (${users.length} signed in, ${guestCount} anonymous)`}
      >
        <span className="p-unskew flex items-center gap-1.5">
          <span
            className="w-1.5 h-1.5 rotate-45 bg-emerald-500 shrink-0"
            aria-hidden="true"
          />
          <span className="text-[10px] font-mono font-black text-foreground tabular-nums leading-none">
            {totalCount}
          </span>
        </span>
      </div>

      {/* Expanded Persona cutout avatar tiles for wide desktop (>=1280px) */}
      <div className="hidden xl:flex items-center relative shrink-0 pr-1">
        {visibleLoggedIn.map((user: UserProfileData, i: number) => {
          const statusPref = normalizeStatusPreference(user.status);
          const statusDotColor =
            statusPref === "dnd" ? STATUS_COLORS.dnd : STATUS_COLORS.online;

          return (
            <button
              key={user.id}
              type="button"
              aria-label={`View ${user.username}'s profile`}
              data-tooltip={`${user.username}${
                statusPref === "dnd" ? " (DND)" : ""
              }`}
              data-tooltip-side="bottom"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                openPopout(user.id, rect.left, rect.bottom);
              }}
              className={`w-7 h-7 rounded-[2px] flex items-center justify-center border-2 border-background bg-card relative group cursor-pointer transition-transform duration-150 hover:rotate-0 hover:-translate-y-1 hover:z-50 focus-visible:z-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground overflow-visible shadow-[2px_2px_0_rgba(0,0,0,0.45)] ${
                TILE_TILTS[i % TILE_TILTS.length]
              }`}
              style={{
                marginLeft: i > 0 ? "-6px" : "0",
                zIndex: 40 - i,
              }}
            >
              <UserAvatar
                avatarUrl={user.avatar_url}
                username={user.username}
                discordId={user.discord_id}
                className="w-full h-full rounded-[1px]"
              />

              <span
                aria-hidden="true"
                className="w-2 h-2 rotate-45 border border-background absolute -bottom-0.5 -right-0.5 z-20"
                style={{ backgroundColor: statusDotColor }}
              />
            </button>
          );
        })}

        {visibleGuests.map((guest: GuestPresenceAvatar, idx: number) => {
          const stackIndex = visibleLoggedIn.length + idx;
          const showImg = Boolean(guest.avatar_url) && !failedAvatars[guest.id];

          return (
            <div
              key={guest.id}
              role="img"
              aria-label={`${guest.username} (Guest)`}
              data-tooltip={`${guest.username} (Guest)`}
              data-tooltip-side="bottom"
              className={`w-7 h-7 rounded-[2px] flex items-center justify-center border-2 border-background text-white relative group select-none transition-transform duration-150 hover:rotate-0 hover:-translate-y-1 hover:z-50 overflow-visible shadow-[2px_2px_0_rgba(0,0,0,0.45)] ${
                TILE_TILTS[stackIndex % TILE_TILTS.length]
              }`}
              style={{
                backgroundColor: guest.accent_color,
                marginLeft: stackIndex > 0 ? "-6px" : "0",
                zIndex: 40 - stackIndex,
              }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center text-[9.5px] font-mono font-black z-0 select-none"
              >
                {getInitials(guest.username)}
              </span>

              {showImg && (
                <img
                  src={guest.avatar_url}
                  alt=""
                  aria-hidden="true"
                  width={28}
                  height={28}
                  className="w-full h-full object-cover rounded-[1px] absolute inset-0 z-10"
                  onError={() =>
                    setFailedAvatars((prev) =>
                      prev[guest.id] ? prev : { ...prev, [guest.id]: true }
                    )
                  }
                />
              )}
            </div>
          );
        })}

        {extraCount > 0 && (
          <div
            className="p-skew h-7 min-w-[30px] px-2 flex items-center justify-center border border-border-strong bg-card text-foreground text-[10px] font-mono font-black z-0 tabular-nums select-none"
            style={{ marginLeft: shownBubblesCount > 0 ? "4px" : "0" }}
            title={`${totalCount} online (${users.length} signed in, ${guestCount} anonymous)`}
          >
            <span className="p-unskew block leading-none">+{extraCount}</span>
          </div>
        )}
      </div>
    </div>
  );
}
