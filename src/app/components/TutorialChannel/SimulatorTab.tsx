import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { StaticStatusBadge } from "./TutorialUI";
import { useUnits } from "../../../context/UnitContext";
import { useAuthStore } from "../../../store/useAuthStore";
import { MasterUnit } from "../../../types";
import { getProxyImage, handleImageError } from "../../../data";
import { getAvatarStyle, getInitials } from "../TradeAnalyzer/summaryUtils";
import { useTradeStore } from "../../../store/useTradeStore";
import {
  generateRoundScenario,
  pickDraftRelics,
  RELIC_CATALOG,
  RUN_STANCES,
  RelicDef,
  RelicId,
  RunStanceId,
  Scenario,
  TradeSlot,
  Verdict,
} from "./simulatorEngine";
import { getTier, TIER_CONFIG } from "../../../data";
import { triggerHaptic } from "../../../data/helpers";
import { BrandLogo } from "../shared/BrandLogo";
import { UserAvatar } from "../shared/UserAvatar";
import {
  usePrefersReducedMotion,
  MOTION_EASING_ARRAY,
} from "../../../lib/motionTokens";

const AQUA_AVATAR_URL =
  "https://static.wikia.nocookie.net/allstartd/images/c/c7/Water_Goddess.png";
const BEST_STORAGE_KEY = "astd_sim_roguelite_best_v1";

const ENEMY_HUD_CLIP = "polygon(0 0, calc(100% - 26px) 0, 100% 100%, 0 100%)";
const PLAYER_HUD_CLIP = "polygon(26px 0, 100% 0, 100% 100%, 0 100%)";
const BLADE_CLIP_RIGHT =
  "polygon(0 4px, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 calc(100% - 4px))";

interface BestRecord {
  bestScore: number;
  bestRound: number;
  bestStreak: number;
  totalRuns: number;
}

function readBestRecord(): BestRecord {
  try {
    const raw = localStorage.getItem(BEST_STORAGE_KEY);
    if (!raw)
      return { bestScore: 0, bestRound: 0, bestStreak: 0, totalRuns: 0 };
    const parsed = JSON.parse(raw);
    return {
      bestScore: Number(parsed.bestScore) || 0,
      bestRound: Number(parsed.bestRound) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      totalRuns: Number(parsed.totalRuns) || 0,
    };
  } catch {
    return { bestScore: 0, bestRound: 0, bestStreak: 0, totalRuns: 0 };
  }
}

function writeBestRecord(rec: BestRecord) {
  try {
    localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // ignore storage errors
  }
}

const IconArrowRight = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 8H13M9 4L13 8L9 12" />
  </svg>
);

const IconTimer = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="8" cy="9" r="5.5" />
    <path d="M8 6.5V9L9.8 10.2M6 1.5H10" />
  </svg>
);

function getLiqIndicator(liq?: string) {
  const l = (liq || "Average").toLowerCase();
  const dot =
    l === "high"
      ? "bg-emerald-500"
      : l === "low"
      ? "bg-[#dc2626]"
      : "bg-sky-400";
  const short = l === "high" ? "HIGH LIQ" : l === "low" ? "LOW LIQ" : "AVG LIQ";
  return { dot, short };
}

/** Mini companion pet / lower-tier add standee hovering beside a fighter's battle pad */
function CompanionAddPet({
  slot,
  index,
  side,
}: {
  slot: TradeSlot;
  index: number;
  side: "enemy" | "player";
}) {
  const proxyUrl = getProxyImage(slot.unit.id, slot.unit.imageUrl);
  const val = (slot.unit.value as number) * slot.qty;
  const tier = getTier(slot.unit);
  const tierColor = TIER_CONFIG[tier]?.badgeColor || "#71717a";
  const tilt =
    side === "player"
      ? index % 2 === 0
        ? "-rotate-[6deg]"
        : "rotate-[5deg]"
      : index % 2 === 0
      ? "rotate-[6deg]"
      : "-rotate-[5deg]";

  return (
    <div
      className="relative flex flex-col items-center justify-end shrink-0 group/pet"
      data-tooltip={`${slot.qty}x ${slot.unit.name} (${val.toLocaleString()} · ${tier} Tier · ${(slot.unit.status || "stable").toUpperCase()})`}
      data-tooltip-side="top"
    >
      <div
        className={`relative z-20 w-11 h-11 sm:w-13 sm:h-13 transition-transform duration-150 group-hover/pet:scale-110 group-hover/pet:rotate-0 ${tilt}`}
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 translate-x-[3px] translate-y-[3px] bg-foreground/75 p-cut-sm pointer-events-none"
        />
        <div className="relative z-10 w-full h-full p-cut-sm bg-[#0b0c0e] border border-foreground overflow-hidden">
          <div
            className="absolute inset-0 flex items-center justify-center text-white font-black text-[11px] z-0"
            style={getAvatarStyle(slot.unit.name)}
          >
            {getInitials(slot.unit.name)}
          </div>
          {proxyUrl && (
            <img
              src={proxyUrl}
              alt={slot.unit.name}
              className="absolute inset-0 w-full h-full object-cover z-10 bg-[#0b0c0e]"
              style={{ objectPosition: "center 15%" }}
              onError={(e) => handleImageError(e, slot.unit.id)}
            />
          )}
          <span
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 h-[2px] z-20"
            style={{ backgroundColor: tierColor }}
          />
        </div>
        {slot.qty > 1 && (
          <span className="p-skew absolute -top-1.5 -right-1.5 z-30 bg-foreground text-background border border-background px-1 py-[1px] font-mono text-[8.5px] font-black leading-none tabular-nums">
            <span className="p-unskew block">×{slot.qty}</span>
          </span>
        )}
      </div>

      {/* Tiny tactical mini-pad under companion add */}
      <div
        aria-hidden="true"
        className="relative z-10 -mt-2 w-14 sm:w-16 h-3.5 flex items-center justify-center"
      >
        <svg viewBox="0 0 64 16" className="w-full h-full overflow-visible" fill="none">
          <ellipse
            cx="32"
            cy="8"
            rx="28"
            ry="6"
            fill="var(--background)"
            stroke="var(--foreground)"
            strokeWidth="1.5"
            strokeOpacity="0.8"
          />
        </svg>
      </div>
    </div>
  );
}

function BattleStandee({
  unit,
  qty,
  adds = [],
  side,
  isBoss,
  reducedMotion,
}: {
  unit: MasterUnit;
  qty: number;
  adds?: TradeSlot[];
  side: "enemy" | "player";
  isBoss?: boolean;
  reducedMotion: boolean;
}) {
  const proxyUrl = getProxyImage(unit.id, unit.imageUrl);
  const isPlayer = side === "player";

  return (
    <motion.div
      key={`${side}-${unit.id}-${qty}-${adds.map((a) => a.unit.id).join(",")}`}
      initial={
        reducedMotion
          ? { opacity: 0 }
          : { opacity: 0, x: isPlayer ? -36 : 36, scale: 0.94 }
      }
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
      transition={{ duration: 0.28, ease: MOTION_EASING_ARRAY.easeOut }}
      className={`relative flex items-end select-none shrink-0 ${
        isPlayer ? "flex-row" : "flex-row-reverse"
      }`}
    >
      {/* Companion Mini-Pet Adds flanking outer edge of the standee */}
      {adds.length > 0 && (
        <div
          className={`relative z-30 flex flex-row sm:flex-col items-center gap-1.5 mb-2 ${
            isPlayer ? "-mr-2 sm:-mr-4" : "-ml-2 sm:-ml-4"
          }`}
        >
          {adds.map((add, idx) => (
            <CompanionAddPet
              key={`${add.unit.id}-${idx}`}
              slot={add}
              index={idx}
              side={side}
            />
          ))}
        </div>
      )}

      <div className="relative flex flex-col items-center justify-end shrink-0">
      {/* Standee Portrait */}
      <div
        className={`relative z-20 ${
          isPlayer
            ? "w-[116px] h-[116px] sm:w-[138px] sm:h-[138px] lg:w-[156px] lg:h-[156px] -rotate-[2.5deg]"
            : "w-[104px] h-[104px] sm:w-[122px] sm:h-[122px] lg:w-[136px] lg:h-[136px] rotate-[2.5deg]"
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-0 p-cut-sm pointer-events-none ${
            !isPlayer && isBoss
              ? "bg-[#b91c1c] border border-[#f87171]"
              : "bg-foreground border border-foreground"
          } ${
            isPlayer
              ? "translate-x-[6px] translate-y-[6px]"
              : "-translate-x-[6px] translate-y-[6px]"
          }`}
        />

        <div
          className={`relative z-10 w-full h-full p-cut-sm bg-[#0b0c0e] border-2 overflow-hidden ${
            !isPlayer && isBoss ? "border-[#f87171]" : "border-foreground"
          }`}
        >
          <div
            className="absolute inset-0 flex items-center justify-center text-white font-black text-3xl z-0"
            style={getAvatarStyle(unit.name)}
          >
            {getInitials(unit.name)}
          </div>
          {proxyUrl && (
            <img
              src={proxyUrl}
              alt={unit.name}
              className="absolute inset-0 w-full h-full object-cover z-10 bg-[#0b0c0e]"
              style={{ objectPosition: "center 15%" }}
              onError={(e) => handleImageError(e, unit.id)}
            />
          )}
          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/85 to-transparent z-20 pointer-events-none" />
          <span className="absolute bottom-1.5 left-2 right-2 z-30 font-mono text-[9px] font-black uppercase tracking-widest text-white/90 truncate game-text-outline">
            {isPlayer ? "YOUR SIDE" : isBoss ? "BOSS OFFER" : "OPPONENT"}
          </span>
        </div>

        {qty > 1 && (
          <div className="p-skew absolute -top-2.5 -right-2.5 z-30 bg-foreground text-background border-2 border-background px-2 py-0.5 shadow-[3px_3px_0_rgba(0,0,0,0.6)]">
            <span className="p-unskew block font-mono text-[11px] font-black leading-none tabular-nums">
              ×{qty}
            </span>
          </div>
        )}
      </div>

      {/* Perspective Elliptical Battle Pad */}
      <div
        aria-hidden="true"
        className={`relative z-10 -mt-5 sm:-mt-6 flex items-center justify-center ${
          isPlayer
            ? "w-[176px] sm:w-[216px] lg:w-[244px] h-[42px] sm:h-[52px]"
            : "w-[158px] sm:w-[192px] lg:w-[218px] h-[38px] sm:h-[46px]"
        }`}
      >
        <svg
          viewBox="0 0 260 64"
          className="absolute inset-0 w-full h-full overflow-visible"
          fill="none"
        >
          <ellipse
            cx="134"
            cy="37"
            rx="122"
            ry="24"
            fill={!isPlayer && isBoss ? "#b91c1c" : "var(--foreground)"}
            fillOpacity={!isPlayer && isBoss ? "0.22" : "0.12"}
          />
          <ellipse
            cx="130"
            cy="32"
            rx="122"
            ry="24"
            fill="var(--background)"
            stroke={!isPlayer && isBoss ? "#f87171" : "var(--foreground)"}
            strokeWidth="2.5"
          />
          <ellipse
            cx="130"
            cy="32"
            rx="102"
            ry="17"
            stroke="var(--border-strong)"
            strokeWidth="1.25"
            strokeDasharray="6 5"
          />
          <line
            x1="18"
            y1="32"
            x2="242"
            y2="32"
            stroke="var(--foreground)"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <line
            x1="130"
            y1="10"
            x2="130"
            y2="54"
            stroke="var(--foreground)"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
        </svg>
      </div>
      </div>
    </motion.div>
  );
}

function BattleHudPlate({
  unit,
  qty,
  adds = [],
  totalVal,
  maxVal,
  side,
  spreadBadge,
  timerRatio,
  timeLeft,
  isUrgent,
  isBoss,
  radarHint,
  liveForecast,
  showDeepIntel,
  rarityDelta,
}: {
  unit: MasterUnit;
  qty: number;
  adds?: TradeSlot[];
  totalVal: number;
  maxVal: number;
  side: "enemy" | "player";
  spreadBadge?: { text: string; pct: string; positive: boolean };
  timerRatio?: number;
  timeLeft?: number;
  isUrgent?: boolean;
  isBoss?: boolean;
  radarHint?: string;
  liveForecast?: { st: number; lt: number } | null;
  showDeepIntel?: boolean;
  rarityDelta?: number;
}) {
  const isEnemy = side === "enemy";
  const clip = isEnemy ? ENEMY_HUD_CLIP : PLAYER_HUD_CLIP;
  const barPct =
    maxVal > 0 ? Math.max(8, Math.min(100, (totalVal / maxVal) * 100)) : 50;
  const liq = getLiqIndicator(unit.liquidity);
  const eachVal = unit.value as number;

  return (
    <div
      className={`relative w-full max-w-[400px] ${
        isEnemy ? "lg:-rotate-[1deg]" : "lg:rotate-[0.8deg]"
      }`}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none ${
          isEnemy && isBoss ? "bg-[#b91c1c]/40" : "bg-foreground/25"
        } ${
          isEnemy
            ? "translate-x-[6px] translate-y-[6px]"
            : "-translate-x-[6px] translate-y-[6px]"
        }`}
        style={{ clipPath: clip }}
      />

      <div
        className={`relative z-10 p-[2px] ${
          isEnemy && isBoss ? "bg-[#f87171]" : "bg-foreground"
        }`}
        style={{ clipPath: clip }}
      >
        <div
          className={`relative bg-card p-halftone flex flex-col gap-2 py-3 ${
            isEnemy ? "pl-4 pr-8 sm:pr-9" : "pl-8 sm:pl-9 pr-4"
          }`}
          style={{ clipPath: clip }}
        >
          {/* Row 1: Name + Rarity */}
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[16px] sm:text-[18px] font-black italic uppercase tracking-tight text-foreground truncate leading-none">
                {unit.name}
              </span>
              {qty > 1 && (
                <span className="font-mono text-[10px] font-black text-muted-foreground shrink-0 tabular-nums">
                  ×{qty}
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] sm:text-[12px] font-black uppercase text-foreground shrink-0 tabular-nums">
              <span className="text-muted-foreground text-[9.5px] mr-0.5">
                R
              </span>
              {unit.rarity ?? "-"}
              {showDeepIntel && isEnemy && rarityDelta !== undefined && rarityDelta !== 0 && (
                <span
                  className={`ml-1 text-[9.5px] ${
                    rarityDelta > 0 ? "text-emerald-500" : "text-[#dc2626]"
                  }`}
                >
                  ({rarityDelta > 0 ? `+${rarityDelta}` : rarityDelta})
                </span>
              )}
            </span>
          </div>

          {/* Row 2: Status + Liquidity */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <StaticStatusBadge status={unit.status || "stable"} />
            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-black uppercase tracking-wider text-muted-foreground">
              <span className={`w-1.5 h-1.5 rotate-45 ${liq.dot}`} />
              {liq.short}
            </span>
          </div>

          {/* Row 3: Value HP Meter */}
          <div className="flex items-center gap-2.5 pt-0.5">
            <span className="p-skew bg-foreground text-background px-1.5 py-[2px] font-mono text-[9px] font-black uppercase tracking-wider shrink-0">
              <span className="p-unskew block leading-none">VAL</span>
            </span>

            <div className="flex-1 h-2.5 bg-background border border-foreground/80 p-skew overflow-hidden">
              <div
                className="h-full bg-foreground transition-[width] duration-500 ease-out"
                style={{ width: `${barPct}%` }}
              />
            </div>

            <div className="flex flex-col items-end shrink-0 leading-none">
              <span className="font-mono text-[15px] sm:text-[16px] font-black italic text-foreground tabular-nums">
                {totalVal.toLocaleString()}
              </span>
              {showDeepIntel && (qty > 1 || adds.length > 0) && (
                <span className="font-mono text-[9px] text-muted-foreground tabular-nums mt-0.5">
                  lead {(eachVal * qty).toLocaleString()}
                </span>
              )}
            </div>
          </div>

          {/* Mini Companion Adds Readout inside HUD */}
          {adds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/80">
              <span className="font-mono text-[8.5px] font-black uppercase tracking-wider text-muted-foreground shrink-0">
                + Adds
              </span>
              {adds.map((add, i) => {
                const addVal = (add.unit.value as number) * add.qty;
                const addProxy = getProxyImage(add.unit.id, add.unit.imageUrl);
                return (
                  <span
                    key={`${add.unit.id}-${i}`}
                    className="inline-flex items-center gap-1 bg-background border border-border-strong px-1.5 py-[2px] rounded-[2px] text-[9.5px] font-mono text-foreground max-w-full"
                    title={`${add.qty}x ${add.unit.name} (${(add.unit.status || "stable").toUpperCase()})`}
                  >
                    {addProxy && (
                      <img
                        src={addProxy}
                        alt=""
                        className="w-3.5 h-3.5 rounded-[1px] object-cover shrink-0 bg-muted"
                        style={{ objectPosition: "center 15%" }}
                        onError={(e) => handleImageError(e, add.unit.id)}
                      />
                    )}
                    <span className="font-bold truncate max-w-[92px]">
                      {add.qty > 1 ? `${add.qty}× ` : ""}
                      {add.unit.name}
                    </span>
                    <span className="text-muted-foreground tabular-nums shrink-0">
                      {addVal.toLocaleString()}
                    </span>
                  </span>
                );
              })}
            </div>
          )}

          {/* Relic Intel Strip on Enemy HUD (Shark Radar / Analyst Lens) */}
          {isEnemy && (radarHint || liveForecast) && (
            <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-border-strong font-mono text-[9.5px]">
              {radarHint && (
                <span className="p-skew bg-[#b91c1c] text-white px-2 py-[1px] font-black uppercase tracking-wider">
                  <span className="p-unskew block leading-none">
                    HINT: {radarHint}
                  </span>
                </span>
              )}
              {liveForecast && (
                <span className="text-muted-foreground tabular-nums ml-auto">
                  ST{" "}
                  <strong
                    className={
                      liveForecast.st >= 0
                        ? "text-emerald-500"
                        : "text-[#dc2626]"
                    }
                  >
                    {liveForecast.st >= 0
                      ? `+${liveForecast.st.toFixed(0)}%`
                      : `${liveForecast.st.toFixed(0)}%`}
                  </strong>{" "}
                  / LT{" "}
                  <strong
                    className={
                      liveForecast.lt >= 0
                        ? "text-emerald-500"
                        : "text-[#dc2626]"
                    }
                  >
                    {liveForecast.lt >= 0
                      ? `+${liveForecast.lt.toFixed(0)}%`
                      : `${liveForecast.lt.toFixed(0)}%`}
                  </strong>
                </span>
              )}
            </div>
          )}

          {/* Player HUD Bottom: Spread + Timer Gauge */}
          {!isEnemy && (
            <div className="flex flex-col gap-1.5 pt-1.5 mt-0.5 border-t border-border-strong">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                {spreadBadge && (
                  <span className="flex items-center gap-1.5 font-black">
                    <span className="text-muted-foreground uppercase text-[9px]">
                      Spread
                    </span>
                    <span
                      className={
                        spreadBadge.positive
                          ? "text-emerald-500"
                          : "text-[#dc2626]"
                      }
                    >
                      {spreadBadge.text} ({spreadBadge.pct})
                    </span>
                  </span>
                )}
                {timeLeft !== undefined && (
                  <span
                    className={`flex items-center gap-1 font-black ml-auto ${
                      isUrgent ? "text-[#dc2626]" : "text-foreground"
                    }`}
                  >
                    <IconTimer className="w-3 h-3" />
                    {timeLeft.toString().padStart(2, "0")}s
                  </span>
                )}
              </div>

              {timerRatio !== undefined && (
                <div className="w-full h-1.5 bg-background border border-border-strong overflow-hidden">
                  <div
                    className={`h-full transition-[width,background-color] duration-1000 ease-linear ${
                      isUrgent ? "bg-[#dc2626]" : "bg-foreground"
                    }`}
                    style={{ width: `${timerRatio}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Enemy HUD Subtitle Footer */}
          {isEnemy && !radarHint && !liveForecast && (
            <div className="flex items-center justify-between text-[9.5px] font-mono uppercase tracking-wider text-muted-foreground pt-0.5 border-t border-border">
              <span className="truncate">
                {unit.subtitle || "Official Unit"}
              </span>
              <span className="shrink-0 font-bold text-foreground/80">
                {isBoss ? "BOSS OFFER" : "THEIR OFFER"}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PersonaCommandBlade({
  keyCap,
  label,
  sublabel,
  fanStyle,
  variant,
  onClick,
  reducedMotion,
}: {
  keyCap: string;
  label: string;
  sublabel: string;
  fanStyle: string;
  variant: "primary" | "outline" | "crimson" | "subtle";
  onClick: () => void;
  reducedMotion: boolean;
}) {
  const outerBorder =
    variant === "crimson" ? "bg-[#f87171]" : "bg-foreground";
  const innerFill =
    variant === "primary"
      ? "bg-foreground text-background group-hover:bg-background group-hover:text-foreground"
      : variant === "crimson"
      ? "bg-[#b91c1c] text-white group-hover:bg-[#dc2626]"
      : variant === "subtle"
      ? "bg-background text-foreground group-hover:bg-foreground group-hover:text-background"
      : "bg-card text-foreground group-hover:bg-foreground group-hover:text-background";

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={reducedMotion ? undefined : { x: 10, scale: 1.055 }}
      whileTap={reducedMotion ? undefined : { scale: 0.96 }}
      transition={{ type: "spring", stiffness: 540, damping: 28 }}
      className={`group relative w-full text-left cursor-pointer focus-visible:outline-none ${fanStyle}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none hidden lg:block absolute -left-3.5 top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[10px] opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-[opacity,transform] duration-150 ${
          variant === "crimson" ? "border-l-[#dc2626]" : "border-l-foreground"
        }`}
      />

      <div
        aria-hidden="true"
        className={`absolute inset-0 translate-x-[4px] translate-y-[4px] pointer-events-none transition-colors ${
          variant === "crimson"
            ? "bg-black/75"
            : "bg-foreground/25 group-hover:bg-foreground/85"
        }`}
        style={{ clipPath: BLADE_CLIP_RIGHT }}
      />

      <div
        className={`relative z-10 p-[2px] ${outerBorder}`}
        style={{ clipPath: BLADE_CLIP_RIGHT }}
      >
        <div
          className={`relative flex items-center gap-2.5 pl-3 pr-7 py-2 transition-colors duration-150 ${innerFill}`}
          style={{ clipPath: BLADE_CLIP_RIGHT }}
        >
          <span
            className={`w-6 h-6 shrink-0 flex items-center justify-center rounded-[2px] border-2 font-mono font-black text-[11px] leading-none -rotate-[6deg] transition-colors ${
              variant === "crimson"
                ? "bg-black/85 text-white border-white/90"
                : variant === "primary"
                ? "bg-background text-foreground border-background group-hover:bg-foreground group-hover:text-background group-hover:border-foreground"
                : "bg-foreground text-background border-foreground group-hover:bg-background group-hover:text-foreground"
            }`}
          >
            {keyCap}
          </span>

          <div className="flex flex-col min-w-0 leading-none">
            <span className="text-[14.5px] sm:text-[16.5px] font-black italic uppercase tracking-[0.06em] leading-none truncate">
              {label}
            </span>
            <span
              className={`font-mono text-[8.5px] font-bold uppercase tracking-[0.14em] mt-1 truncate ${
                variant === "crimson"
                  ? "text-white/85"
                  : variant === "primary"
                  ? "text-background/75 group-hover:text-foreground/75"
                  : "text-muted-foreground group-hover:text-background/75"
              }`}
            >
              {sublabel}
            </span>
          </div>
        </div>
      </div>
    </motion.button>
  );
}

type RunPhase = "splash" | "battle" | "draft" | "gameover";
type RoundOutcome =
  | "none"
  | "correct"
  | "wrong"
  | "guarded"
  | "timeout"
  | "skipped";

export function SimulatorTab() {
  const prefersReduced = usePrefersReducedMotion();
  const { units: ALL_UNITS, isLoading } = useUnits();
  const profile = useAuthStore((s) => s.profile);
  const { overwrite } = useTradeStore();

  const [bestRecord, setBestRecord] = useState<BestRecord>(readBestRecord);
  const [selectedStanceId, setSelectedStanceId] =
    useState<RunStanceId>("standard");

  // Roguelite Run State
  const [phase, setPhase] = useState<RunPhase>("splash");
  const [roundNum, setRoundNum] = useState(1);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [outcome, setOutcome] = useState<RoundOutcome>("none");

  const [hp, setHp] = useState(3);
  const [maxHp, setMaxHp] = useState(3);
  const [chips, setChips] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  // Relics & Floor Charges
  const [relics, setRelics] = useState<Partial<Record<RelicId, number>>>({});
  const [guardsLeft, setGuardsLeft] = useState(0);
  const [skipsLeft, setSkipsLeft] = useState(0);
  const [draftChoices, setDraftChoices] = useState<RelicDef[]>([]);

  const [timeLeft, setTimeLeft] = useState(20);
  const [lastEarnedText, setLastEarnedText] = useState("");

  const usedPairsRef = useRef<Set<string>>(new Set());
  const recentVerdictsRef = useRef<Verdict[]>([]);
  const certifiedRef = useRef(false);

  const activeStance = useMemo(
    () =>
      RUN_STANCES.find((s) => s.id === selectedStanceId) || RUN_STANCES[0],
    [selectedStanceId]
  );

  const getRoundDuration = useCallback(
    (
      isBoss: boolean,
      relicMap: Partial<Record<RelicId, number>>,
      stanceId: RunStanceId
    ) => {
      const st = RUN_STANCES.find((s) => s.id === stanceId) || RUN_STANCES[0];
      const watchStacks = relicMap.chrono_watch || 0;
      const bossTrim = isBoss ? -2 : 0;
      return Math.max(12, st.baseSeconds + watchStacks * 5 + bossTrim);
    },
    []
  );

  const loadIntoAnalyzer = useCallback(
    (sc: Scenario) => {
      const toCard = (s: TradeSlot) => ({
        id: s.unit.id,
        name: s.unit.name,
        subtitle: s.unit.subtitle,
        value: s.unit.value as number,
        qty: s.qty,
      });
      overwrite(
        [sc.give, ...sc.giveAdds].map(toCard),
        [sc.get, ...sc.getAdds].map(toCard)
      );
    },
    [overwrite]
  );

  const commitBestIfNeeded = useCallback(
    (finalScore: number, finalRound: number, finalMaxStreak: number) => {
      setBestRecord((prev) => {
        const beat =
          finalScore > prev.bestScore || finalRound > prev.bestRound;
        if (beat) setIsNewRecord(true);
        const next: BestRecord = {
          bestScore: Math.max(prev.bestScore, finalScore),
          bestRound: Math.max(prev.bestRound, finalRound),
          bestStreak: Math.max(prev.bestStreak, finalMaxStreak),
          totalRuns: prev.totalRuns + 1,
        };
        writeBestRecord(next);
        return next;
      });
    },
    []
  );

  const spawnRound = useCallback(
    (
      nextRound: number,
      relicMap: Partial<Record<RelicId, number>>,
      stanceId: RunStanceId
    ) => {
      // Reset pair cache gently if run goes very deep so generation never stalls
      if (usedPairsRef.current.size > 140) {
        usedPairsRef.current.clear();
      }
      const nextSc = generateRoundScenario(
        ALL_UNITS,
        nextRound,
        usedPairsRef.current,
        recentVerdictsRef.current
      );
      if (!nextSc) return false;
      recentVerdictsRef.current = [
        ...recentVerdictsRef.current.slice(-4),
        nextSc.correct,
      ];
      setRoundNum(nextRound);
      setScenario(nextSc);
      setOutcome("none");
      setLastEarnedText("");
      setTimeLeft(getRoundDuration(nextSc.isBoss, relicMap, stanceId));
      loadIntoAnalyzer(nextSc);
      return true;
    },
    [ALL_UNITS, getRoundDuration, loadIntoAnalyzer]
  );

  const startRun = useCallback(
    (stanceOverride?: RunStanceId) => {
      const stanceId = stanceOverride ?? selectedStanceId;
      const st = RUN_STANCES.find((s) => s.id === stanceId) || RUN_STANCES[0];

      usedPairsRef.current = new Set();
      recentVerdictsRef.current = [];
      certifiedRef.current = false;

      const initRelics: Partial<Record<RelicId, number>> = {};
      for (const r of st.startRelics) {
        initRelics[r] = (initRelics[r] || 0) + 1;
      }

      setHp(st.startHp);
      setMaxHp(st.startHp);
      setChips(0);
      setScore(0);
      setStreak(0);
      setMaxStreak(0);
      setCorrectCount(0);
      setAnsweredCount(0);
      setIsNewRecord(false);
      setRelics(initRelics);
      setGuardsLeft(initRelics.safety_net || 0);
      setSkipsLeft(initRelics.baton_pass || 0);
      setDraftChoices([]);

      if (spawnRound(1, initRelics, stanceId)) {
        setPhase("battle");
      }
    },
    [selectedStanceId, spawnRound]
  );

  // Countdown Timer
  useEffect(() => {
    if (phase !== "battle" || outcome !== "none" || !scenario) return;

    if (timeLeft <= 0) {
      setAnsweredCount((c) => c + 1);
      if (guardsLeft > 0) {
        setGuardsLeft((g) => g - 1);
        setOutcome("guarded");
        setLastEarnedText("Safety Net blocked timeout!");
      } else {
        setStreak(0);
        setHp((prev) => Math.max(0, prev - 1));
        setOutcome("timeout");
        setLastEarnedText("-1 Shield");
      }
      return;
    }

    const timerId = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timerId);
  }, [phase, outcome, scenario, timeLeft, guardsLeft]);

  const handleGuess = useCallback(
    (guess: Verdict) => {
      if (phase !== "battle" || outcome !== "none" || !scenario) return;
      triggerHaptic("medium");
      setAnsweredCount((c) => c + 1);

      if (guess === scenario.correct) {
        const nextStreak = streak + 1;
        const feverMult = nextStreak >= 3 ? 2 : 1;
        const bossMult = scenario.isBoss ? 1.75 : 1;
        const compoundMult =
          1 + (relics.compound_interest || 0) * 0.35 * nextStreak;
        const basePts = 400 + timeLeft * 15;
        const earnedScore = Math.round(
          basePts * activeStance.scoreMult * feverMult * bossMult * compoundMult
        );
        const earnedChips = Math.round(
          (scenario.isBoss ? 90 : 45) *
            activeStance.scoreMult *
            (nextStreak >= 3 ? 1.5 : 1) *
            (1 + (relics.compound_interest || 0) * 0.2 * nextStreak)
        );

        setScore((s) => s + earnedScore);
        setChips((c) => c + earnedChips);
        setStreak(nextStreak);
        setMaxStreak((m) => Math.max(m, nextStreak));
        setCorrectCount((c) => c + 1);
        setOutcome("correct");
        setLastEarnedText(
          `+${earnedScore.toLocaleString()} PTS · +${earnedChips} CHIPS`
        );

        // Award Academy checklist completion once player clears Floor 1 (Round 3+)
        if (roundNum >= 3 && !certifiedRef.current) {
          certifiedRef.current = true;
          window.dispatchEvent(new Event("academy-passed-sim"));
        }
      } else {
        if (guardsLeft > 0) {
          setGuardsLeft((g) => g - 1);
          setOutcome("guarded");
          setLastEarnedText("Safety Net blocked Shield loss!");
        } else {
          setStreak(0);
          setHp((prev) => Math.max(0, prev - 1));
          setOutcome("wrong");
          setLastEarnedText("-1 Shield");
        }
      }
    },
    [
      phase,
      outcome,
      scenario,
      streak,
      relics.compound_interest,
      timeLeft,
      activeStance.scoreMult,
      roundNum,
      guardsLeft,
    ]
  );

  const handleSkipRound = useCallback(() => {
    if (
      phase !== "battle" ||
      outcome !== "none" ||
      !scenario ||
      skipsLeft <= 0
    )
      return;
    triggerHaptic("light");
    setSkipsLeft((s) => s - 1);
    setOutcome("skipped");
    setLastEarnedText("Baton Pass · Streak Kept");
  }, [phase, outcome, scenario, skipsLeft]);

  const handleContinueAfterRound = useCallback(() => {
    triggerHaptic("light");
    if (hp <= 0) {
      commitBestIfNeeded(score, Math.max(1, roundNum - 1), maxStreak);
      setPhase("gameover");
      return;
    }

    // After every 3rd round (Boss round), open the Persona Perk Draft!
    if (roundNum % 3 === 0) {
      const choices = pickDraftRelics(relics, 3);
      setDraftChoices(choices);
      setPhase("draft");
      return;
    }

    spawnRound(roundNum + 1, relics, selectedStanceId);
  }, [
    hp,
    commitBestIfNeeded,
    score,
    roundNum,
    maxStreak,
    relics,
    spawnRound,
    selectedStanceId,
  ]);

  const advanceFromDraft = useCallback(
    (nextRelics: Partial<Record<RelicId, number>>) => {
      // Refresh floor-based charges (Safety Net & Baton Pass) for the new 3-round floor
      setGuardsLeft(nextRelics.safety_net || 0);
      setSkipsLeft(nextRelics.baton_pass || 0);
      if (spawnRound(roundNum + 1, nextRelics, selectedStanceId)) {
        setPhase("battle");
      }
    },
    [roundNum, selectedStanceId, spawnRound]
  );

  const handlePickRelic = (relic: RelicDef) => {
    triggerHaptic("medium");
    const nextRelics: Partial<Record<RelicId, number>> = {
      ...relics,
      [relic.id]: (relics[relic.id] || 0) + 1,
    };
    setRelics(nextRelics);

    if (relic.id === "second_wind") {
      setMaxHp((m) => m + 1);
      setHp((h) => h + 1);
    }

    advanceFromDraft(nextRelics);
  };

  const handleSkipDraftForChips = () => {
    triggerHaptic("light");
    setChips((c) => c + 120);
    advanceFromDraft(relics);
  };

  const handleBuyHeal = () => {
    if (chips < 150 || hp >= maxHp) return;
    triggerHaptic("medium");
    setChips((c) => c - 150);
    setHp((h) => Math.min(maxHp, h + 1));
  };

  const handleRerollDraft = () => {
    if (chips < 80) return;
    triggerHaptic("light");
    setChips((c) => c - 80);
    setDraftChoices(pickDraftRelics(relics, 3));
  };

  const handleInspectInAnalyzer = useCallback(() => {
    triggerHaptic("light");
    window.dispatchEvent(new Event("open-analyzer"));
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    if (phase !== "battle") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (outcome === "none") {
        if (e.key === "1") {
          e.preventDefault();
          handleGuess("WIN");
        } else if (e.key === "2") {
          e.preventDefault();
          handleGuess("LOSS");
        } else if (e.key === "3") {
          e.preventDefault();
          handleGuess("SCAM");
        } else if (e.key === "4") {
          e.preventDefault();
          handleInspectInAnalyzer();
        } else if (e.key === "5" && skipsLeft > 0) {
          e.preventDefault();
          handleSkipRound();
        }
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleContinueAfterRound();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    phase,
    outcome,
    skipsLeft,
    handleGuess,
    handleInspectInAnalyzer,
    handleSkipRound,
    handleContinueAfterRound,
  ]);

  const handleNavigate = (tab: "theory" | "value-list") => {
    if (tab === "value-list") {
      window.document.dispatchEvent(
        new CustomEvent("navigate", { detail: "value-list" })
      );
    } else {
      window.dispatchEvent(
        new CustomEvent("set-tutorial-tab", { detail: tab })
      );
    }
  };

  const ownedRelicList = useMemo(
    () =>
      RELIC_CATALOG.filter((r) => (relics[r.id] || 0) > 0).map((r) => ({
        ...r,
        stacks: relics[r.id] || 0,
      })),
    [relics]
  );

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground h-full flex-1 gap-3">
        <div className="w-4 h-4 rotate-45 border-2 border-foreground bg-foreground/20" />
        <p className="font-mono text-[11px] uppercase tracking-widest">
          Loading...
        </p>
      </div>
    );
  }

  // =========================================================================
  // 1. SPLASH / STANCE LOADOUT SCREEN
  // =========================================================================
  if (phase === "splash") {
    return (
      <div className="flex-1 flex flex-col justify-center max-w-4xl mx-auto w-full py-2 sm:p-4">
        <div className="relative md:-rotate-[0.5deg]">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-0 translate-x-[8px] translate-y-[8px] bg-foreground/18 border border-foreground/30 p-panel pointer-events-none"
          />
          <div className="relative bg-card border-2 border-foreground p-cut-sm sm:p-panel overflow-hidden flex flex-col">
            <div className="relative overflow-hidden bg-background p-halftone px-5 sm:px-7 py-5 border-b-2 border-foreground flex flex-wrap items-center justify-between gap-4">
              <BrandLogo className="pointer-events-none absolute -right-10 -top-12 w-56 h-56 text-foreground/[0.05] -rotate-[14deg]" />
              <div className="relative z-10 flex items-center gap-4">
                <div className="relative shrink-0 -rotate-[3deg]">
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 translate-x-[3px] translate-y-[3px] bg-foreground/25 border border-foreground/35 rounded-[2px]"
                  />
                  <div className="relative z-10 w-14 h-14 rounded-[2px] border-2 border-foreground overflow-hidden bg-popover">
                    <img
                      src={AQUA_AVATAR_URL}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                      alt="Aqua"
                    />
                  </div>
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="p-skew inline-flex w-fit bg-foreground text-background px-2 py-0.5 font-mono text-[9.5px] font-black uppercase tracking-[0.2em] mb-1">
                    <span className="p-unskew block leading-none">
                      Roguelite Gauntlet
                    </span>
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-foreground leading-none">
                    Mock Trade Battle
                  </h2>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground mt-1">
                    Endless Floors · Boss Offers Every 3 Rounds · Perk Drafts
                  </span>
                </div>
              </div>

              {/* Personal Best Strip */}
              <div className="relative z-10 flex items-center gap-4 bg-card border border-border-strong p-cut-sm px-3.5 py-2 font-mono tabular-nums">
                <div className="flex flex-col">
                  <span className="text-[8.5px] uppercase tracking-widest text-muted-foreground">
                    Best Score
                  </span>
                  <span className="text-[15px] font-black italic text-foreground leading-tight">
                    {bestRecord.bestScore.toLocaleString()}
                  </span>
                </div>
                <div className="w-px h-6 bg-border-strong" />
                <div className="flex flex-col">
                  <span className="text-[8.5px] uppercase tracking-widest text-muted-foreground">
                    Best Rd
                  </span>
                  <span className="text-[15px] font-black italic text-foreground leading-tight">
                    {bestRecord.bestRound > 0 ? `RD ${bestRecord.bestRound}` : "-"}
                  </span>
                </div>
                <div className="w-px h-6 bg-border-strong" />
                <div className="flex flex-col">
                  <span className="text-[8.5px] uppercase tracking-widest text-muted-foreground">
                    Max Streak
                  </span>
                  <span className="text-[15px] font-black italic text-emerald-500 leading-tight">
                    ×{bestRecord.bestStreak}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-7 flex flex-col gap-5 p-slash-bg">
              <p className="text-[13.5px] text-foreground/90 leading-relaxed font-medium max-w-2xl">
                Protect your Vault Shields through escalating trade encounters.
                Clear every 3-round Boss Offer to draft permanent run relics,
                spend Trade Chips to patch shields or reroll, and chase a higher
                streak.
              </p>

              {/* Starting Stance Picker */}
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[10px] font-black uppercase tracking-[0.18em] text-muted-foreground">
                  ◆ Select Starting Stance
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {RUN_STANCES.map((st, idx) => {
                    const active = selectedStanceId === st.id;
                    const tilt =
                      idx === 0
                        ? "md:-rotate-[0.8deg]"
                        : idx === 1
                        ? "md:rotate-[0.6deg]"
                        : "md:-rotate-[0.5deg]";
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setSelectedStanceId(st.id);
                        }}
                        className={`text-left p-4 p-cut-sm border-2 p-zine-hover cursor-pointer flex flex-col gap-1.5 ${tilt} ${
                          active
                            ? "bg-foreground text-background border-foreground rotate-0 p-hard-shadow-sm"
                            : "bg-card text-foreground border-border-strong"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-black italic uppercase tracking-wider leading-none">
                            {st.name}
                          </span>
                          <span
                            className={`w-2 h-2 rotate-45 shrink-0 ${
                              active ? "bg-background" : "bg-muted-foreground"
                            }`}
                          />
                        </div>
                        <span
                          className={`font-mono text-[10px] font-black uppercase tracking-wider ${
                            active
                              ? "text-background/80"
                              : "text-muted-foreground"
                          }`}
                        >
                          {st.tagline}
                        </span>
                        <span
                          className={`text-[11.5px] leading-snug mt-0.5 ${
                            active
                              ? "text-background/85"
                              : "text-muted-foreground"
                          }`}
                        >
                          {st.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-border-strong flex flex-wrap items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-3 text-[10.5px] font-mono text-muted-foreground">
                  <span>
                    <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                      1-4
                    </kbd>{" "}
                    Commands
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                      ↵
                    </kbd>{" "}
                    Next
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => startRun()}
                  className="p-skew p-hard-press p-hard-shadow-sm w-full sm:w-auto px-8 py-3 bg-foreground text-background border-2 border-foreground font-black italic text-[13px] uppercase tracking-[0.14em] flex items-center justify-center gap-2 cursor-pointer md:-rotate-[1deg]"
                >
                  <span className="p-unskew flex items-center gap-2">
                    Start Run <IconArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. POST-BOSS RELIC DRAFT & CHIP SHOP SCREEN
  // =========================================================================
  if (phase === "draft") {
    const clearedFloor = Math.floor(roundNum / 3);
    const canHeal = chips >= 150 && hp < maxHp;
    const canReroll = chips >= 80;

    return (
      <div className="animate-fade-in pb-6 max-w-5xl mx-auto font-sans select-none flex flex-col flex-1 justify-center w-full">
        <div className="relative">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-0 translate-x-[8px] translate-y-[8px] bg-foreground/18 border border-foreground/30 p-panel pointer-events-none"
          />
          <div className="relative z-10 bg-card border-2 border-foreground p-cut-sm sm:p-panel overflow-hidden flex flex-col">
            {/* Header */}
            <div className="relative bg-background p-halftone border-b-2 border-foreground px-5 sm:px-7 py-5 flex flex-wrap items-center justify-between gap-4 overflow-hidden">
              <BrandLogo className="pointer-events-none absolute -right-10 -top-12 w-56 h-56 text-foreground/[0.045] -rotate-[12deg]" />
              <div className="relative z-10 flex flex-col gap-1">
                <span className="p-skew inline-flex w-fit bg-emerald-600 text-white px-2.5 py-0.5 font-mono text-[9.5px] font-black uppercase tracking-[0.2em]">
                  <span className="p-unskew block leading-none">
                    Floor {clearedFloor} Boss Cleared
                  </span>
                </span>
                <h2 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-foreground leading-none">
                  Draft 1 Run Relic
                </h2>
              </div>

              <div className="relative z-10 flex items-center gap-4 bg-card border border-border-strong p-cut-sm px-4 py-2 font-mono tabular-nums">
                <div className="flex flex-col">
                  <span className="text-[8.5px] uppercase tracking-widest text-muted-foreground">
                    Shields
                  </span>
                  <div className="flex items-center gap-1.5 mt-1">
                    {Array.from({ length: maxHp }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-2.5 h-2.5 rotate-45 border ${
                          i < hp
                            ? "bg-foreground border-foreground"
                            : "bg-transparent border-border-strong"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="w-px h-7 bg-border-strong" />
                <div className="flex flex-col">
                  <span className="text-[8.5px] uppercase tracking-widest text-muted-foreground">
                    Trade Chips
                  </span>
                  <span className="text-[16px] font-black italic text-foreground leading-tight">
                    {chips.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* 3 Relic Choice Cards */}
            <div className="p-5 sm:p-7 flex flex-col gap-6 p-slash-bg">
              {draftChoices.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {draftChoices.map((relic, idx) => {
                    const owned = relics[relic.id] || 0;
                    const tilt =
                      idx === 0
                        ? "md:-rotate-[1.2deg]"
                        : idx === 1
                        ? "md:rotate-[0.7deg]"
                        : "md:-rotate-[0.8deg]";
                    return (
                      <button
                        key={relic.id}
                        type="button"
                        onClick={() => handlePickRelic(relic)}
                        className={`group relative text-left flex flex-col justify-between p-5 bg-card border-2 border-foreground p-cut-sm p-zine-hover cursor-pointer overflow-hidden ${tilt}`}
                      >
                        <BrandLogo className="pointer-events-none absolute -right-8 -bottom-8 w-32 h-32 text-foreground/[0.04] -rotate-[12deg]" />
                        <span
                          aria-hidden="true"
                          className="p-ghost-num absolute right-3 top-1 text-[52px] font-black italic leading-none opacity-35"
                        >
                          0{idx + 1}
                        </span>

                        <div className="relative z-10 flex flex-col gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`p-skew px-2 py-0.5 text-[9px] font-mono font-black uppercase tracking-wider border ${
                                relic.rarity === "WILD"
                                  ? "bg-[#b91c1c] text-white border-[#f87171]"
                                  : relic.rarity === "RARE"
                                  ? "bg-foreground text-background border-foreground"
                                  : "bg-background text-foreground border-border-strong"
                              }`}
                            >
                              <span className="p-unskew block leading-none">
                                {relic.rarity}
                              </span>
                            </span>
                            {owned > 0 && (
                              <span className="font-mono text-[9.5px] font-black text-muted-foreground">
                                OWNED ×{owned}
                              </span>
                            )}
                          </div>

                          <h3 className="text-[18px] font-black italic uppercase tracking-tight text-foreground leading-tight mt-1">
                            {relic.name}
                          </h3>

                          <span className="font-mono text-[10.5px] font-black uppercase tracking-wider text-emerald-500">
                            {relic.tag}
                          </span>

                          <p className="text-[12.5px] text-muted-foreground leading-relaxed mt-1">
                            {relic.desc}
                          </p>
                        </div>

                        <div className="relative z-10 mt-5 pt-3 border-t border-border-strong flex items-center justify-between text-[10.5px] font-mono font-black uppercase tracking-wider text-foreground">
                          <span>Equip Relic</span>
                          <IconArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 bg-card border-2 border-border-strong p-cut-sm text-center">
                  <p className="text-[14px] font-black italic uppercase text-foreground">
                    All Relics Maxed Out!
                  </p>
                  <p className="text-[12.5px] text-muted-foreground mt-1">
                    Bank bonus Chips and charge straight into Floor{" "}
                    {clearedFloor + 1}.
                  </p>
                </div>
              )}

              {/* Chip Shop Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border-strong">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!canHeal}
                    onClick={handleBuyHeal}
                    className="p-skew p-hard-press px-4 py-2 bg-background hover:bg-foreground hover:text-background disabled:opacity-40 disabled:cursor-not-allowed border border-border-strong hover:border-foreground text-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew block">
                      Patch +1 Shield (150 Chips)
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!canReroll}
                    onClick={handleRerollDraft}
                    className="p-skew p-hard-press px-4 py-2 bg-background hover:bg-foreground hover:text-background disabled:opacity-40 disabled:cursor-not-allowed border border-border-strong hover:border-foreground text-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew block">
                      Reroll Relics (80 Chips)
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSkipDraftForChips}
                  className="p-skew p-hard-press px-4 py-2 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-muted-foreground hover:text-background text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                >
                  <span className="p-unskew block">
                    Skip Draft (+120 Chips)
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. RUN OVER SUMMARY SCREEN
  // =========================================================================
  if (phase === "gameover") {
    const accuracy =
      answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    const floorReached = Math.ceil(roundNum / 3);

    return (
      <div className="animate-fade-in pb-6 max-w-4xl mx-auto font-sans select-none flex flex-col flex-1 justify-center h-full">
        <div className="relative md:-rotate-[0.6deg]">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-0 translate-x-[8px] translate-y-[8px] bg-foreground/18 border border-foreground/30 p-panel pointer-events-none"
          />
          <div className="relative bg-card border-2 border-foreground p-cut-sm sm:p-panel p-6 sm:p-10 flex flex-col items-center text-center overflow-hidden p-slash-bg">
            <BrandLogo className="pointer-events-none absolute -right-14 -bottom-16 w-[300px] h-[300px] text-foreground/[0.045] -rotate-[12deg]" />
            <span
              aria-hidden="true"
              className="p-ghost-num hidden sm:block absolute left-4 -top-4 text-[108px] font-black italic leading-none opacity-35"
            >
              F{floorReached}
            </span>

            <div className="relative z-10 flex flex-col items-center w-full max-w-xl">
              <div className="flex items-center gap-2 mb-3">
                <span className="p-skew bg-[#b91c1c] text-white border border-[#f87171] px-3 py-1 font-mono text-[10px] font-black uppercase tracking-[0.2em]">
                  <span className="p-unskew block leading-none">
                    Shields Shattered
                  </span>
                </span>
                {isNewRecord && (
                  <span className="p-skew bg-foreground text-background px-3 py-1 font-mono text-[10px] font-black uppercase tracking-[0.2em]">
                    <span className="p-unskew block leading-none">
                      New Record
                    </span>
                  </span>
                )}
              </div>

              <h2 className="text-[34px] sm:text-[46px] font-black italic uppercase text-foreground tracking-tight leading-none tabular-nums">
                {score.toLocaleString()}{" "}
                <span className="text-[16px] text-muted-foreground not-italic font-mono">
                  PTS
                </span>
              </h2>

              {/* Run Telemetry Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border-strong border border-border-strong p-cut-sm overflow-hidden w-full my-6 font-mono tabular-nums">
                <div className="bg-background p-3 flex flex-col">
                  <span className="text-[9px] uppercase text-muted-foreground">
                    Reached
                  </span>
                  <span className="text-[16px] font-black italic text-foreground">
                    RD {roundNum}
                  </span>
                </div>
                <div className="bg-background p-3 flex flex-col">
                  <span className="text-[9px] uppercase text-muted-foreground">
                    Accuracy
                  </span>
                  <span className="text-[16px] font-black italic text-foreground">
                    {accuracy}%
                  </span>
                </div>
                <div className="bg-background p-3 flex flex-col">
                  <span className="text-[9px] uppercase text-muted-foreground">
                    Max Streak
                  </span>
                  <span className="text-[16px] font-black italic text-emerald-500">
                    ×{maxStreak}
                  </span>
                </div>
                <div className="bg-background p-3 flex flex-col">
                  <span className="text-[9px] uppercase text-muted-foreground">
                    Stance
                  </span>
                  <span className="text-[14px] font-black italic text-foreground uppercase">
                    {activeStance.name}
                  </span>
                </div>
              </div>

              {ownedRelicList.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                  {ownedRelicList.map((r) => (
                    <span
                      key={r.id}
                      className="p-skew bg-background border border-border-strong px-2.5 py-1 font-mono text-[10px] font-black uppercase text-foreground"
                    >
                      <span className="p-unskew block leading-none">
                        {r.name}
                        {r.stacks > 1 ? ` ×${r.stacks}` : ""}
                      </span>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto px-1">
                <button
                  type="button"
                  onClick={() => startRun()}
                  className="p-skew p-hard-press p-hard-shadow-sm w-full sm:w-auto px-7 py-2.5 bg-foreground text-background border-2 border-foreground font-black italic uppercase tracking-wider text-[12px] cursor-pointer"
                >
                  <span className="p-unskew block">Run It Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhase("splash")}
                  className="p-skew p-hard-press w-full sm:w-auto px-6 py-2.5 bg-card hover:bg-foreground hover:text-background text-foreground font-black italic uppercase tracking-wider text-[12px] border-2 border-border-strong hover:border-foreground cursor-pointer"
                >
                  <span className="p-unskew block">Change Stance</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate("value-list")}
                  className="p-skew p-hard-press w-full sm:w-auto px-5 py-2.5 bg-background hover:bg-popover text-muted-foreground hover:text-foreground font-black italic uppercase tracking-wider text-[11.5px] border border-border-strong cursor-pointer"
                >
                  <span className="p-unskew block">Value List</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. ACTIVE BATTLE: POKÉMON STAGING × PERSONA 5 RADIAL WHEEL + ROGUELITE HUD
  // =========================================================================
  if (!scenario) return null;

  const giveVal =
    (scenario.give.unit.value as number) * scenario.give.qty +
    scenario.giveAdds.reduce(
      (sum, a) => sum + (a.unit.value as number) * a.qty,
      0
    );
  const getVal =
    (scenario.get.unit.value as number) * scenario.get.qty +
    scenario.getAdds.reduce(
      (sum, a) => sum + (a.unit.value as number) * a.qty,
      0
    );
  const maxVal = Math.max(giveVal, getVal, 1);
  const deltaVal = getVal - giveVal;
  const pctDiff = giveVal > 0 ? ((deltaVal / giveVal) * 100).toFixed(1) : "0.0";
  const isPositiveDelta = deltaVal >= 0;

  const floorNum = Math.ceil(roundNum / 3);
  const maxSec = getRoundDuration(scenario.isBoss, relics, selectedStanceId);
  const isUrgent = timeLeft <= 5 && outcome === "none";
  const timeRatio = Math.max(0, Math.min(100, (timeLeft / maxSec) * 100));
  const isFever = streak >= 3;

  const hasLens = (relics.analyst_lens || 0) > 0;
  const hasRadar = (relics.shark_radar || 0) > 0;
  const hasMagnifier = (relics.value_magnifier || 0) > 0;
  const rarityDelta =
    (scenario.get.unit.rarity ?? 10) - (scenario.give.unit.rarity ?? 10);

  let phaseLabel = scenario.isBoss ? `FLOOR ${floorNum} BOSS` : "YOUR TURN";
  let phaseCrimson = scenario.isBoss;
  if (outcome !== "none") {
    phaseLabel =
      outcome === "correct"
        ? "1 MORE!"
        : outcome === "guarded"
        ? "GUARDED"
        : outcome === "skipped"
        ? "BATON PASS"
        : outcome === "timeout"
        ? "TIME OUT"
        : "SHIELD HIT";
    phaseCrimson = outcome === "wrong" || outcome === "timeout";
  } else if (isUrgent) {
    phaseLabel = `HURRY · ${timeLeft}S`;
    phaseCrimson = true;
  } else if (isFever) {
    phaseLabel = `FEVER ×2 · ${streak} STREAK`;
    phaseCrimson = false;
  }

  return (
    <div className="animate-fade-in pb-6 max-w-[1160px] mx-auto font-sans select-none flex flex-col flex-1 w-full justify-center">
      <div className="relative">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[8px] translate-y-[8px] bg-foreground/15 border border-foreground/30 p-panel pointer-events-none"
        />

        <div
          className={`relative z-10 bg-card border-2 p-cut-sm sm:p-panel overflow-hidden flex flex-col shadow-[0_28px_80px_-24px_rgba(0,0,0,0.9)] ${
            scenario.isBoss ? "border-[#f87171]" : "border-foreground"
          }`}
        >
          {/* ===== BATTLEFIELD STAGE ===== */}
          <div className="relative flex flex-col justify-between min-h-[460px] sm:min-h-[500px] lg:min-h-[520px] px-4 sm:px-7 pt-4 sm:pt-5 pb-5 overflow-hidden bg-background">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div className="absolute inset-x-0 top-0 h-[54%] p-halftone opacity-75" />
              <div className="absolute inset-x-[-10%] top-[47%] bottom-[-12%] -rotate-[2.5deg] bg-card/85 border-t-2 border-foreground/25 p-slash-bg" />
              <div className="hidden lg:block absolute -inset-y-12 left-[34%] w-[260px] rotate-[28deg] bg-foreground/[0.03] border-x border-foreground/10" />
              <BrandLogo className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[420px] h-[340px] sm:h-[420px] text-foreground/[0.04] -rotate-[12deg]" />
              <span className="p-ghost-num hidden sm:block absolute left-5 bottom-2 text-[112px] font-black italic leading-none opacity-25">
                {String(roundNum).padStart(2, "0")}
              </span>
            </div>

            {/* TOP BAR: Slanted Target Strip + Shields/Chips + Phase Pennant */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-5">
              <motion.div
                key={`title-${roundNum}`}
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: -20, rotate: -2.5 }
                }
                animate={
                  prefersReduced
                    ? { opacity: 1 }
                    : { opacity: 1, x: 0, rotate: -1.6 }
                }
                transition={{ duration: 0.2, ease: MOTION_EASING_ARRAY.easeOut }}
                className={`inline-flex items-stretch p-skew bg-card border-2 shadow-[4px_4px_0_var(--foreground)] max-w-full ${
                  scenario.isBoss ? "border-[#f87171]" : "border-foreground"
                }`}
              >
                <div
                  className={`px-2.5 sm:px-3 py-1 flex items-center shrink-0 ${
                    scenario.isBoss
                      ? "bg-[#b91c1c] text-white"
                      : "bg-foreground text-background"
                  }`}
                >
                  <span className="p-unskew font-mono font-black text-[10.5px] sm:text-[11.5px] tracking-wider leading-none tabular-nums">
                    {scenario.isBoss
                      ? `BOSS · FL ${floorNum}`
                      : `FL ${floorNum} · RD ${roundNum}`}
                  </span>
                </div>
                <div className="px-3 sm:px-4 py-1 flex items-center gap-2 min-w-0">
                  <span className="p-unskew text-[13px] sm:text-[16px] font-black italic uppercase tracking-tight text-foreground leading-none truncate">
                    {scenario.title}
                  </span>
                  <span className="p-unskew hidden sm:inline-flex items-center gap-1 font-mono text-[9.5px] font-black uppercase text-muted-foreground shrink-0">
                    <span
                      className="w-1.5 h-1.5 rotate-45 inline-block"
                      style={{ backgroundColor: scenario.tierColor }}
                    />
                    {scenario.tierLabel}
                  </span>
                </div>
              </motion.div>

              {/* Center-Right: Vault Shields + Chips + Phase Pennant */}
              <div className="flex items-center gap-2.5 sm:gap-3 ml-auto flex-wrap justify-end">
                {/* Vault Shields */}
                <div
                  className="p-skew bg-card border-2 border-foreground px-3 py-1 flex items-center gap-2"
                  title={`Vault Shields: ${hp}/${maxHp}`}
                >
                  <span className="p-unskew flex items-center gap-1.5 leading-none">
                    <span className="font-mono text-[9px] font-black uppercase text-muted-foreground mr-0.5">
                      HP
                    </span>
                    {Array.from({ length: maxHp }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-2.5 h-2.5 rotate-45 border transition-colors ${
                          i < hp
                            ? "bg-foreground border-foreground"
                            : "bg-transparent border-[#dc2626]/65"
                        }`}
                      />
                    ))}
                    {guardsLeft > 0 && (
                      <span className="ml-1 font-mono text-[8.5px] font-black text-emerald-500 uppercase">
                        +{guardsLeft}G
                      </span>
                    )}
                  </span>
                </div>

                {/* Chips */}
                <div className="p-skew bg-card border border-border-strong px-2.5 py-1 hidden sm:flex items-center">
                  <span className="p-unskew font-mono text-[10px] font-black text-foreground tabular-nums leading-none">
                    {chips.toLocaleString()}{" "}
                    <span className="text-muted-foreground">CHIPS</span>
                  </span>
                </div>

                {/* Phase Pennant */}
                <motion.div
                  key={`phase-${phaseLabel}`}
                  initial={
                    prefersReduced ? { opacity: 0 } : { opacity: 0, x: 18 }
                  }
                  animate={
                    prefersReduced ? { opacity: 1 } : { opacity: 1, x: 0 }
                  }
                  transition={{
                    duration: 0.18,
                    ease: MOTION_EASING_ARRAY.easeOut,
                  }}
                  className="shrink-0 rotate-[1.2deg]"
                >
                  <div
                    className={`p-skew px-3.5 sm:px-4 py-1 border-2 shadow-[-4px_4px_0_rgba(0,0,0,0.45)] ${
                      phaseCrimson
                        ? "bg-[#b91c1c] text-white border-[#f87171]"
                        : outcome === "correct"
                        ? "bg-emerald-600 text-white border-emerald-300"
                        : "bg-foreground text-background border-background/85"
                    }`}
                  >
                    <span className="p-unskew flex items-center gap-1.5 text-[10.5px] sm:text-[11.5px] font-black italic uppercase tracking-[0.14em] leading-none">
                      <span className="w-1.5 h-1.5 rotate-45 bg-current" />
                      {phaseLabel}
                    </span>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* UPPER HALF: Opponent HUD Top-Left | Opponent Standee Top-Right */}
            <div className="relative z-10 flex flex-col-reverse sm:flex-row items-center sm:items-start justify-between gap-5 sm:gap-6 lg:px-4">
              <div className="w-full sm:w-auto flex-1 flex justify-center sm:justify-start lg:pt-2">
                <BattleHudPlate
                  unit={scenario.get.unit}
                  qty={scenario.get.qty}
                  adds={scenario.getAdds}
                  totalVal={getVal}
                  maxVal={maxVal}
                  side="enemy"
                  isBoss={scenario.isBoss}
                  radarHint={hasRadar ? scenario.radarHint : undefined}
                  liveForecast={hasLens ? scenario.forecast : null}
                  showDeepIntel={hasMagnifier}
                  rarityDelta={rarityDelta}
                />
              </div>

              <div className="flex justify-center sm:justify-end sm:pr-4 lg:pr-12 sm:pt-3">
                <BattleStandee
                  unit={scenario.get.unit}
                  qty={scenario.get.qty}
                  adds={scenario.getAdds}
                  side="enemy"
                  isBoss={scenario.isBoss}
                  reducedMotion={prefersReduced}
                />
              </div>
            </div>

            {/* LOWER HALF: Player Standee + Persona 5 Radial Wheel Left | Player HUD Right */}
            <div className="relative z-20 flex flex-col lg:flex-row items-center lg:items-end justify-between gap-6 lg:gap-4 mt-5 sm:mt-6 lg:-mt-4 lg:px-4">
              <div className="relative w-full lg:w-auto flex flex-col sm:flex-row items-center sm:items-end justify-center lg:justify-start gap-5 sm:gap-4 lg:gap-2">
                <div className="relative z-10 shrink-0">
                  <BattleStandee
                    unit={scenario.give.unit}
                    qty={scenario.give.qty}
                    adds={scenario.giveAdds}
                    side="player"
                    reducedMotion={prefersReduced}
                  />
                </div>

                {/* PERSONA 5 RADIAL COMMAND BLADES */}
                <div className="relative z-30 w-full sm:w-[255px] lg:w-[248px] lg:-ml-4 lg:mb-3">
                  <AnimatePresence mode="wait">
                    {outcome === "none" ? (
                      <motion.div
                        key={`wheel-${roundNum}`}
                        initial={
                          prefersReduced
                            ? { opacity: 0 }
                            : { opacity: 0, x: -18, scale: 0.92 }
                        }
                        animate={
                          prefersReduced
                            ? { opacity: 1 }
                            : { opacity: 1, x: 0, scale: 1 }
                        }
                        exit={
                          prefersReduced
                            ? { opacity: 0 }
                            : { opacity: 0, x: -12, scale: 0.94 }
                        }
                        transition={{
                          duration: 0.18,
                          ease: MOTION_EASING_ARRAY.easeOut,
                        }}
                        className="relative grid grid-cols-2 sm:grid-cols-1 gap-2.5 lg:gap-2"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 80 180"
                          className="pointer-events-none hidden lg:block absolute -left-10 top-1/2 -translate-y-1/2 w-16 h-[175px] overflow-visible"
                          fill="none"
                        >
                          <path
                            d="M10 92 L72 16"
                            stroke="var(--foreground)"
                            strokeOpacity="0.45"
                            strokeWidth="2"
                          />
                          <path
                            d="M6 95 L76 74"
                            stroke="var(--foreground)"
                            strokeOpacity="0.3"
                            strokeWidth="1.5"
                          />
                          <path
                            d="M8 98 L74 128"
                            stroke="#b91c1c"
                            strokeOpacity="0.7"
                            strokeWidth="2"
                          />
                          <path
                            d="M12 102 L68 166"
                            stroke="var(--foreground)"
                            strokeOpacity="0.3"
                            strokeWidth="1.5"
                          />
                        </svg>

                        <PersonaCommandBlade
                          keyCap="1"
                          label="Accept"
                          sublabel="Take trade"
                          fanStyle="lg:-rotate-[10deg] lg:-translate-x-2 lg:-translate-y-1"
                          variant="primary"
                          onClick={() => handleGuess("WIN")}
                          reducedMotion={prefersReduced}
                        />
                        <PersonaCommandBlade
                          keyCap="2"
                          label="Decline"
                          sublabel="Pass offer"
                          fanStyle="lg:-rotate-[2.5deg] lg:translate-x-3"
                          variant="outline"
                          onClick={() => handleGuess("LOSS")}
                          reducedMotion={prefersReduced}
                        />
                        <PersonaCommandBlade
                          keyCap="3"
                          label="Scam!"
                          sublabel="Call trap"
                          fanStyle="lg:rotate-[4.5deg] lg:translate-x-2"
                          variant="crimson"
                          onClick={() => handleGuess("SCAM")}
                          reducedMotion={prefersReduced}
                        />
                        <PersonaCommandBlade
                          keyCap="4"
                          label="Analyze"
                          sublabel="Open calc"
                          fanStyle="lg:rotate-[11deg] lg:-translate-x-3 lg:translate-y-1"
                          variant="subtle"
                          onClick={handleInspectInAnalyzer}
                          reducedMotion={prefersReduced}
                        />
                        {skipsLeft > 0 && (
                          <button
                            type="button"
                            onClick={handleSkipRound}
                            className="col-span-2 sm:col-span-1 mt-1 p-skew p-hard-press px-3 py-1.5 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-[10px] font-mono font-black uppercase tracking-wider text-foreground cursor-pointer lg:translate-x-2"
                          >
                            <span className="p-unskew block leading-none">
                              [5] Baton Pass Skip ({skipsLeft} left)
                            </span>
                          </button>
                        )}
                      </motion.div>
                    ) : (
                      <motion.div
                        key={`stamp-${roundNum}`}
                        initial={
                          prefersReduced
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 1.25, rotate: -10 }
                        }
                        animate={
                          prefersReduced
                            ? { opacity: 1 }
                            : { opacity: 1, scale: 1, rotate: -5 }
                        }
                        transition={{
                          type: "spring",
                          stiffness: 480,
                          damping: 22,
                        }}
                        className="flex flex-col items-center lg:items-start gap-2 py-4 lg:pl-4"
                      >
                        <div
                          className={`p-skew px-5 py-2.5 border-2 shadow-[5px_5px_0_var(--foreground)] ${
                            outcome === "correct"
                              ? "bg-emerald-600 text-white border-white"
                              : outcome === "guarded" || outcome === "skipped"
                              ? "bg-foreground text-background border-background"
                              : "bg-[#b91c1c] text-white border-[#f87171]"
                          }`}
                        >
                          <span className="p-unskew block text-[20px] sm:text-[24px] font-black italic uppercase tracking-wider leading-none">
                            {outcome === "correct"
                              ? "1 MORE!"
                              : outcome === "guarded"
                              ? "GUARDED!"
                              : outcome === "skipped"
                              ? "SKIPPED!"
                              : outcome === "timeout"
                              ? "TIME UP!"
                              : "MISS!"}
                          </span>
                        </div>
                        {lastEarnedText && (
                          <span className="p-skew bg-background border border-border-strong px-2.5 py-0.5 font-mono text-[10px] font-black uppercase text-foreground">
                            <span className="p-unskew block leading-none">
                              {lastEarnedText}
                            </span>
                          </span>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Bottom-Right: Player Stat HUD Plate */}
              <div className="w-full lg:w-auto flex-1 flex justify-center lg:justify-end lg:pb-1">
                <BattleHudPlate
                  unit={scenario.give.unit}
                  qty={scenario.give.qty}
                  adds={scenario.giveAdds}
                  totalVal={giveVal}
                  maxVal={maxVal}
                  side="player"
                  spreadBadge={{
                    text: isPositiveDelta
                      ? `+${deltaVal.toLocaleString()}`
                      : deltaVal.toLocaleString(),
                    pct: isPositiveDelta ? `+${pctDiff}%` : `${pctDiff}%`,
                    positive: isPositiveDelta,
                  }}
                  timerRatio={timeRatio}
                  timeLeft={timeLeft}
                  isUrgent={isUrgent}
                  showDeepIntel={hasMagnifier}
                />
              </div>
            </div>
          </div>

          {/* ===== BOTTOM CONSOLE: Dialogue / Verdict + Active Relics + Score Plate ===== */}
          <div className="relative z-20 border-t-2 border-foreground bg-card p-halftone px-4 sm:px-6 py-3.5 sm:py-4 flex flex-col gap-3">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              {/* Dialogue / Verdict Box */}
              <div className="flex-1 min-w-0 bg-background border-2 border-foreground p-cut-sm px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3.5">
                <div className="relative shrink-0 self-start sm:self-center -rotate-[3deg]">
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/25 rounded-[2px]"
                  />
                  <img
                    src={AQUA_AVATAR_URL}
                    alt="Goddess Aqua"
                    referrerPolicy="no-referrer"
                    className="relative z-10 w-11 h-11 rounded-[2px] border-2 border-foreground object-cover object-top bg-popover"
                  />
                </div>

                {outcome === "none" ? (
                  <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                    <span className="font-mono text-[9.5px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                      ◆ What&apos;s your call on {scenario.get.unit.name}?
                    </span>
                    <p className="text-[13px] font-bold text-foreground leading-snug">
                      {scenario.desc}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-1 min-w-0">
                    <div className="flex flex-col min-w-0 flex-1 gap-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[12px] font-black italic uppercase tracking-wider ${
                            outcome === "correct"
                              ? "text-emerald-500"
                              : outcome === "wrong" || outcome === "timeout"
                              ? "text-[#dc2626]"
                              : "text-foreground"
                          }`}
                        >
                          {outcome === "correct"
                            ? "Spot On!"
                            : outcome === "guarded"
                            ? "Shield Saved!"
                            : outcome === "skipped"
                            ? "Round Skipped"
                            : outcome === "timeout"
                            ? "Time Expired!"
                            : `Wrong Call (Best: ${
                                scenario.correct === "WIN"
                                  ? "Accept"
                                  : scenario.correct === "LOSS"
                                  ? "Decline"
                                  : "Scam!"
                              })`}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-foreground/95 leading-snug font-medium">
                        {scenario.explanation}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleContinueAfterRound}
                      className="p-skew p-hard-press p-hard-shadow-sm shrink-0 px-5 py-2.5 bg-foreground text-background border-2 border-foreground font-black italic text-[11.5px] uppercase tracking-[0.1em] cursor-pointer"
                    >
                      <span className="p-unskew flex items-center justify-center gap-1.5 leading-none">
                        {hp <= 0
                          ? "Run Summary"
                          : roundNum % 3 === 0
                          ? "Draft Relic"
                          : "Next Round"}
                        <IconArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Bottom-Right Player Score / Streak Card */}
              <div className="relative shrink-0 flex items-center justify-between md:justify-end gap-3">
                <div className="relative sm:-rotate-[2deg]">
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute inset-0 translate-x-[4px] translate-y-[4px] bg-foreground pointer-events-none"
                  />
                  <div className="relative z-10 flex items-center gap-3 bg-background border-2 border-foreground px-3 py-2">
                    <div className="w-10 h-10 rounded-[2px] border-2 border-foreground overflow-hidden bg-muted shrink-0 -rotate-[3deg]">
                      {profile ? (
                        <UserAvatar
                          avatarUrl={profile.avatar_url}
                          username={profile.username}
                          discordId={profile.discord_id}
                          className="w-full h-full"
                        />
                      ) : (
                        <img
                          src={AQUA_AVATAR_URL}
                          alt="Trader"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      )}
                    </div>

                    <div className="flex flex-col gap-0.5 min-w-[116px]">
                      <div className="flex items-baseline justify-between gap-2 leading-none">
                        <span className="font-mono text-[8.5px] font-black uppercase tracking-widest text-muted-foreground">
                          Score
                        </span>
                        <span className="text-[16px] font-black italic font-mono text-foreground tabular-nums leading-none">
                          {score.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[9.5px] font-mono font-black uppercase leading-none pt-1 border-t border-border">
                        <span className="text-muted-foreground">Streak</span>
                        <span
                          className={`tabular-nums ${
                            isFever ? "text-emerald-500" : "text-foreground"
                          }`}
                        >
                          ×{streak}
                        </span>
                      </div>
                      <div className="hidden sm:flex items-center gap-1 pt-1 text-[8.5px] font-mono font-black text-muted-foreground">
                        <kbd className="px-1 bg-card border border-border-strong text-foreground">
                          1-4
                        </kbd>
                        <span>CMD</span>
                        <kbd className="px-1 bg-card border border-border-strong text-foreground ml-1">
                          ↵
                        </kbd>
                        <span>NEXT</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Equipped Relics Strip + Quick End Run */}
            {(ownedRelicList.length > 0 || roundNum > 1) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-[9.5px] font-mono">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="uppercase tracking-widest text-muted-foreground font-black mr-1">
                    Relics:
                  </span>
                  {ownedRelicList.length === 0 ? (
                    <span className="text-muted-foreground">
                      Clear Boss (RD 3) to draft
                    </span>
                  ) : (
                    ownedRelicList.map((r) => (
                      <span
                        key={r.id}
                        data-tooltip={r.desc}
                        data-tooltip-side="top"
                        className="p-skew bg-background border border-border-strong px-2 py-0.5 text-foreground font-black uppercase cursor-help"
                      >
                        <span className="p-unskew block leading-none">
                          {r.name}
                          {r.stacks > 1 ? ` ×${r.stacks}` : ""}
                        </span>
                      </span>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    commitBestIfNeeded(score, Math.max(1, roundNum - 1), maxStreak);
                    setPhase("gameover");
                  }}
                  className="text-muted-foreground hover:text-[#dc2626] uppercase font-black tracking-wider cursor-pointer transition-colors"
                >
                  End Run
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
