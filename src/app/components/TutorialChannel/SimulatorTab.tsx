import { useState, useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { StaticStatusBadge } from "./TutorialUI";
import { useUnits } from "../../../context/UnitContext";
import { useAuthStore } from "../../../store/useAuthStore";
import { MasterUnit } from "../../../types";
import { getProxyImage, handleImageError, getTier, TIER_CONFIG } from "../../../data";
import { getAvatarStyle, getInitials } from "../TradeAnalyzer/summaryUtils";
import { useTradeStore } from "../../../store/useTradeStore";
import {
  generateMockTrade,
  Scenario,
  TierFocus,
  TradeSlot,
  Verdict,
} from "./simulatorEngine";
import { triggerHaptic } from "../../../data/helpers";
import { BrandLogo } from "../shared/BrandLogo";
import { UserAvatar } from "../shared/UserAvatar";
import {
  usePrefersReducedMotion,
  MOTION_EASING_ARRAY,
} from "../../../lib/motionTokens";

const AQUA_AVATAR_URL =
  "https://static.wikia.nocookie.net/allstartd/images/c/c7/Water_Goddess.png";
const PRACTICE_STATS_KEY = "astd_mock_trade_stats_v1";

const ENEMY_HUD_CLIP = "polygon(0 0, calc(100% - 26px) 0, 100% 100%, 0 100%)";
const PLAYER_HUD_CLIP = "polygon(26px 0, 100% 0, 100% 100%, 0 100%)";

interface PracticeRecord {
  bestStreak: number;
  totalCorrect: number;
  totalAnswered: number;
}

function readPracticeRecord(): PracticeRecord {
  try {
    const raw = localStorage.getItem(PRACTICE_STATS_KEY);
    if (!raw) return { bestStreak: 0, totalCorrect: 0, totalAnswered: 0 };
    const parsed = JSON.parse(raw);
    return {
      bestStreak: Number(parsed.bestStreak) || 0,
      totalCorrect: Number(parsed.totalCorrect) || 0,
      totalAnswered: Number(parsed.totalAnswered) || 0,
    };
  } catch {
    return { bestStreak: 0, totalCorrect: 0, totalAnswered: 0 };
  }
}

function writePracticeRecord(rec: PracticeRecord) {
  try {
    localStorage.setItem(PRACTICE_STATS_KEY, JSON.stringify(rec));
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
              className="absolute inset-0 w-full h-full object-cover z-10"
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
  reducedMotion,
}: {
  unit: MasterUnit;
  qty: number;
  adds?: TradeSlot[];
  side: "enemy" | "player";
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
          : { opacity: 0, x: isPlayer ? -32 : 32, scale: 0.94 }
      }
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
      transition={{ duration: 0.25, ease: MOTION_EASING_ARRAY.easeOut }}
      className={`relative flex items-end select-none shrink-0 ${
        isPlayer ? "flex-row" : "flex-row-reverse"
      }`}
    >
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
        <div
          className={`relative z-20 ${
            isPlayer
              ? "w-[116px] h-[116px] sm:w-[138px] sm:h-[138px] lg:w-[156px] lg:h-[156px] -rotate-[2.5deg]"
              : "w-[104px] h-[104px] sm:w-[122px] sm:h-[122px] lg:w-[136px] lg:h-[136px] rotate-[2.5deg]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute inset-0 p-cut-sm pointer-events-none bg-foreground border border-foreground ${
              isPlayer
                ? "translate-x-[6px] translate-y-[6px]"
                : "-translate-x-[6px] translate-y-[6px]"
            }`}
          />

          <div className="relative z-10 w-full h-full p-cut-sm bg-[#0b0c0e] border-2 border-foreground overflow-hidden">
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
                className="absolute inset-0 w-full h-full object-cover z-10"
                style={{ objectPosition: "center 15%" }}
                onError={(e) => handleImageError(e, unit.id)}
              />
            )}
            <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/85 to-transparent z-20 pointer-events-none" />
            <span className="absolute bottom-1.5 left-2 right-2 z-30 font-mono text-[9px] font-black uppercase tracking-widest text-white/90 truncate game-text-outline">
              {isPlayer ? "YOUR SIDE" : "THEIR OFFER"}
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
              fill="var(--foreground)"
              fillOpacity="0.12"
            />
            <ellipse
              cx="130"
              cy="32"
              rx="122"
              ry="24"
              fill="var(--background)"
              stroke="var(--foreground)"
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
}: {
  unit: MasterUnit;
  qty: number;
  adds?: TradeSlot[];
  totalVal: number;
  maxVal: number;
  side: "enemy" | "player";
  spreadBadge?: { text: string; pct: string; positive: boolean };
}) {
  const isEnemy = side === "enemy";
  const clip = isEnemy ? ENEMY_HUD_CLIP : PLAYER_HUD_CLIP;
  const barPct =
    maxVal > 0 ? Math.max(8, Math.min(100, (totalVal / maxVal) * 100)) : 50;
  const liq = getLiqIndicator(unit.liquidity);

  return (
    <div
      className={`relative w-full max-w-[400px] ${
        isEnemy ? "lg:-rotate-[1deg]" : "lg:rotate-[0.8deg]"
      }`}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none bg-foreground/25 ${
          isEnemy
            ? "translate-x-[6px] translate-y-[6px]"
            : "-translate-x-[6px] translate-y-[6px]"
        }`}
        style={{ clipPath: clip }}
      />

      <div
        className="relative z-10 p-[2px] bg-foreground"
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

          {/* Row 3: Value Meter */}
          <div className="flex items-center gap-2.5 pt-0.5">
            <span className="p-skew bg-foreground text-background px-1.5 py-[2px] font-mono text-[9px] font-black uppercase tracking-wider shrink-0">
              <span className="p-unskew block leading-none">VAL</span>
            </span>

            <div className="flex-1 h-2.5 bg-background border border-foreground/80 p-skew overflow-hidden">
              <div
                className="h-full bg-foreground transition-[width] duration-400 ease-out"
                style={{ width: `${barPct}%` }}
              />
            </div>

            <span className="font-mono text-[15px] sm:text-[16px] font-black italic text-foreground tabular-nums shrink-0 leading-none">
              {totalVal.toLocaleString()}
            </span>
          </div>

          {/* Companion Adds */}
          {adds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-foreground/15">
              <span className="font-mono text-[8.5px] font-black uppercase tracking-wider text-muted-foreground shrink-0">
                + Adds
              </span>
              {adds.map((add, i) => {
                const addVal = (add.unit.value as number) * add.qty;
                const addProxy = getProxyImage(add.unit.id, add.unit.imageUrl);
                return (
                  <span
                    key={`${add.unit.id}-${i}`}
                    className="inline-flex items-center gap-1 bg-background border border-foreground/20 px-1.5 py-[2px] rounded-[2px] text-[9.5px] font-mono text-foreground max-w-full"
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

          {/* Player HUD Spread Footer */}
          {!isEnemy && spreadBadge && (
            <div className="flex items-center justify-between gap-2 pt-1.5 mt-0.5 border-t border-foreground/15 text-[10.5px] font-mono tabular-nums">
              <span className="text-muted-foreground uppercase text-[9.5px] font-bold">
                Value Diff
              </span>
              <span
                className={`font-black ${
                  spreadBadge.positive ? "text-emerald-500" : "text-[#dc2626]"
                }`}
              >
                {spreadBadge.text} ({spreadBadge.pct})
              </span>
            </div>
          )}

          {/* Enemy HUD Subtitle Footer */}
          {isEnemy && (
            <div className="flex items-center justify-between text-[9.5px] font-mono uppercase tracking-wider text-muted-foreground pt-1 border-t border-foreground/15">
              <span className="truncate">
                {unit.subtitle || "Official Unit"}
              </span>
              <span className="shrink-0 font-bold text-foreground/80">
                THEIR OFFER
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Persona-style 3D depth-perception command blade.
 * Uses distinct jagged trapezoid clip-paths, true CSS perspective plane transforms,
 * varied foreground/midground/recessed depth scales, and parallax offset shadow plates
 * that separate further on hover (zero connecting lines).
 */
interface DepthBladeConfig {
  clip: string;
  desktopTransform: string;
  shadowOffset: string;
  zClass: string;
}

const DEPTH_BLADES: Record<number, DepthBladeConfig> = {
  // Upper-arc slab angled slightly back into space
  0: {
    clip: "polygon(0% 10%, 92% 0%, 100% 56%, 89% 100%, 4% 92%)",
    desktopTransform:
      "lg:[transform:rotateY(-16deg)_rotateX(5deg)_rotateZ(-7.5deg)_translateX(-4px)_scale(0.96)] lg:hover:[transform:rotateY(-4deg)_rotateX(0deg)_rotateZ(-4deg)_translateX(14px)_scale(1.04)]",
    shadowOffset:
      "translate-x-[6px] translate-y-[6px] group-hover:translate-x-[12px] group-hover:translate-y-[9px]",
    zClass: "z-20 hover:z-40",
  },
  // Closest focal foreground slab jutting toward the viewer
  1: {
    clip: "polygon(3% 0%, 95% 5%, 100% 54%, 93% 100%, 0% 93%)",
    desktopTransform:
      "lg:[transform:rotateY(-9deg)_rotateZ(-2deg)_translateX(18px)_scale(1.04)] lg:hover:[transform:rotateY(0deg)_rotateZ(-1deg)_translateX(30px)_scale(1.09)]",
    shadowOffset:
      "translate-x-[9px] translate-y-[8px] group-hover:translate-x-[15px] group-hover:translate-y-[11px]",
    zClass: "z-30 hover:z-40",
  },
  // Bold forward crimson slab tilted downward across the focal plane
  2: {
    clip: "polygon(0% 5%, 94% 0%, 100% 48%, 91% 100%, 3% 95%)",
    desktopTransform:
      "lg:[transform:rotateY(-11deg)_rotateZ(3.5deg)_translateX(12px)_scale(1.02)] lg:hover:[transform:rotateY(0deg)_rotateZ(1.5deg)_translateX(26px)_scale(1.08)]",
    shadowOffset:
      "translate-x-[8px] translate-y-[7px] group-hover:translate-x-[14px] group-hover:translate-y-[11px]",
    zClass: "z-30 hover:z-40",
  },
  // Lower-arc recessed slab tucked deeper in the fan
  3: {
    clip: "polygon(4% 0%, 91% 8%, 100% 55%, 90% 98%, 0% 100%)",
    desktopTransform:
      "lg:[transform:rotateY(-18deg)_rotateX(-5deg)_rotateZ(9deg)_translateX(-8px)_scale(0.93)] lg:hover:[transform:rotateY(-4deg)_rotateX(0deg)_rotateZ(4.5deg)_translateX(10px)_scale(1.02)]",
    shadowOffset:
      "translate-x-[5px] translate-y-[5px] group-hover:translate-x-[11px] group-hover:translate-y-[8px]",
    zClass: "z-10 hover:z-40",
  },
};

function PersonaDepthBlade({
  index,
  keyCap,
  label,
  sublabel,
  variant,
  onClick,
  reducedMotion,
}: {
  index: 0 | 1 | 2 | 3;
  keyCap: string;
  label: string;
  sublabel: string;
  variant: "primary" | "outline" | "crimson" | "subtle";
  onClick: () => void;
  reducedMotion: boolean;
}) {
  const cfg = DEPTH_BLADES[index];
  const outerBorder = variant === "crimson" ? "bg-[#f87171]" : "bg-foreground";
  const innerFill =
    variant === "primary"
      ? "bg-foreground text-background group-hover:bg-background group-hover:text-foreground"
      : variant === "crimson"
      ? "bg-[#b91c1c] text-white group-hover:bg-[#dc2626]"
      : variant === "subtle"
      ? "bg-background text-foreground group-hover:bg-foreground group-hover:text-background"
      : "bg-card text-foreground group-hover:bg-foreground group-hover:text-background";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full text-left cursor-pointer focus-visible:outline-none active:scale-95 ${
        cfg.zClass
      } ${
        reducedMotion
          ? "transition-colors duration-150"
          : `transition-transform duration-150 ease-out will-change-transform ${cfg.desktopTransform}`
      }`}
    >
      {/* Parallax depth shadow plate */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none transition-transform duration-150 ease-out ${
          cfg.shadowOffset
        } ${
          variant === "crimson"
            ? "bg-black/80"
            : variant === "primary"
            ? "bg-foreground/30 group-hover:bg-foreground/75"
            : "bg-foreground/22 group-hover:bg-foreground/70"
        }`}
        style={{ clipPath: cfg.clip }}
      />

      {/* Crisp Outer Frame */}
      <div
        className={`relative z-10 p-[2px] ${outerBorder}`}
        style={{ clipPath: cfg.clip }}
      >
        <div
          className={`relative flex items-center gap-2.5 pl-3.5 pr-7 py-2.5 transition-colors duration-150 ${innerFill}`}
          style={{ clipPath: cfg.clip }}
        >
          <span
            className={`w-6 h-6 shrink-0 flex items-center justify-center rounded-[2px] border-2 font-mono font-black text-[11px] leading-none -rotate-[8deg] transition-transform duration-150 group-hover:rotate-0 ${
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
            <span className="text-[15px] sm:text-[17px] font-black italic uppercase tracking-[0.06em] leading-none truncate">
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
    </button>
  );
}

type SimPhase = "splash" | "battle";
type RoundOutcome = "none" | "correct" | "wrong";

export function SimulatorTab() {
  const prefersReduced = usePrefersReducedMotion();
  const { units: ALL_UNITS, isLoading } = useUnits();
  const profile = useAuthStore((s) => s.profile);
  const { overwrite } = useTradeStore();

  const [record, setRecord] = useState<PracticeRecord>(readPracticeRecord);
  const [tierFocus, setTierFocus] = useState<TierFocus>("all");

  const [phase, setPhase] = useState<SimPhase>("splash");
  const [tradeNum, setTradeNum] = useState(1);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [outcome, setOutcome] = useState<RoundOutcome>("none");

  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);

  const usedPairsRef = useRef<Set<string>>(new Set());
  const recentVerdictsRef = useRef<Verdict[]>([]);
  const certifiedRef = useRef(false);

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

  const spawnTrade = useCallback(
    (nextNum: number, focus: TierFocus) => {
      if (usedPairsRef.current.size > 140) {
        usedPairsRef.current.clear();
      }
      const nextSc = generateMockTrade(
        ALL_UNITS,
        nextNum,
        usedPairsRef.current,
        recentVerdictsRef.current,
        focus
      );
      if (!nextSc) return false;
      recentVerdictsRef.current = [
        ...recentVerdictsRef.current.slice(-4),
        nextSc.correct,
      ];
      setTradeNum(nextNum);
      setScenario(nextSc);
      setOutcome("none");
      loadIntoAnalyzer(nextSc);
      return true;
    },
    [ALL_UNITS, loadIntoAnalyzer]
  );

  const startPractice = useCallback(
    (focusOverride?: TierFocus) => {
      const focus = focusOverride ?? tierFocus;
      usedPairsRef.current = new Set();
      recentVerdictsRef.current = [];
      setStreak(0);
      setCorrectCount(0);
      setAnsweredCount(0);

      if (spawnTrade(1, focus)) {
        setPhase("battle");
      }
    },
    [tierFocus, spawnTrade]
  );

  const handleGuess = useCallback(
    (guess: Verdict) => {
      if (phase !== "battle" || outcome !== "none" || !scenario) return;
      triggerHaptic("medium");

      const isRight = guess === scenario.correct;
      const nextAnswered = answeredCount + 1;
      const nextCorrect = correctCount + (isRight ? 1 : 0);
      const nextStreak = isRight ? streak + 1 : 0;

      setAnsweredCount(nextAnswered);
      setCorrectCount(nextCorrect);
      setStreak(nextStreak);
      setOutcome(isRight ? "correct" : "wrong");

      setRecord((prev) => {
        const updated: PracticeRecord = {
          bestStreak: Math.max(prev.bestStreak, nextStreak),
          totalCorrect: prev.totalCorrect + (isRight ? 1 : 0),
          totalAnswered: prev.totalAnswered + 1,
        };
        writePracticeRecord(updated);
        return updated;
      });

      // Unlock Academy checklist task once user gets 3 calls right
      if (nextCorrect >= 3 && !certifiedRef.current) {
        certifiedRef.current = true;
        window.dispatchEvent(new Event("academy-passed-sim"));
      }
    },
    [phase, outcome, scenario, answeredCount, correctCount, streak]
  );

  const handleNextTrade = useCallback(() => {
    triggerHaptic("light");
    spawnTrade(tradeNum + 1, tierFocus);
  }, [spawnTrade, tradeNum, tierFocus]);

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
        }
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleNextTrade();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, outcome, handleGuess, handleInspectInAnalyzer, handleNextTrade]);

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
  // 1. SIMPLE PRACTICE START SCREEN
  // =========================================================================
  if (phase === "splash") {
    const lifetimeAccuracy =
      record.totalAnswered > 0
        ? Math.round((record.totalCorrect / record.totalAnswered) * 100)
        : 0;

    return (
      <div className="flex-1 flex flex-col justify-center max-w-3xl mx-auto w-full py-2 sm:p-4">
        <div className="relative">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-0 translate-x-[7px] translate-y-[7px] bg-foreground/15 border border-foreground/30 p-panel pointer-events-none"
          />
          <div className="relative bg-card border-2 border-foreground p-cut-sm sm:p-panel overflow-hidden flex flex-col">
            <div className="relative overflow-hidden bg-background p-halftone px-5 sm:px-7 py-5 border-b-2 border-foreground flex flex-wrap items-center justify-between gap-4">
              <BrandLogo className="pointer-events-none absolute -right-10 -top-12 w-52 h-52 text-foreground/[0.05] -rotate-[14deg]" />
              <div className="relative z-10 flex items-center gap-4">
                <div className="w-13 h-13 rounded-[2px] border-2 border-foreground overflow-hidden bg-popover shrink-0 -rotate-[2deg]">
                  <img
                    src={AQUA_AVATAR_URL}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                    alt="Aqua"
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <h2 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-foreground leading-none">
                    Mock Trades
                  </h2>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground mt-1">
                    Practice spotting good deals, bad offers, and scams
                  </span>
                </div>
              </div>

              {/* Lifetime Practice Stats */}
              <div className="relative z-10 flex items-center gap-4 bg-card border border-foreground/25 p-cut-sm px-3.5 py-2 font-mono tabular-nums">
                <div className="flex flex-col">
                  <span className="text-[8.5px] uppercase tracking-widest text-muted-foreground">
                    Best Streak
                  </span>
                  <span className="text-[15px] font-black italic text-emerald-500 leading-tight">
                    ×{record.bestStreak}
                  </span>
                </div>
                <div className="w-px h-6 bg-foreground/20" />
                <div className="flex flex-col">
                  <span className="text-[8.5px] uppercase tracking-widest text-muted-foreground">
                    Accuracy
                  </span>
                  <span className="text-[15px] font-black italic text-foreground leading-tight">
                    {record.totalAnswered > 0 ? `${lifetimeAccuracy}%` : "-"}
                  </span>
                </div>
                <div className="w-px h-6 bg-foreground/20" />
                <div className="flex flex-col">
                  <span className="text-[8.5px] uppercase tracking-widest text-muted-foreground">
                    Practiced
                  </span>
                  <span className="text-[15px] font-black italic text-foreground leading-tight">
                    {record.totalAnswered}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-7 flex flex-col gap-5">
              <p className="text-[13.5px] text-foreground/90 leading-relaxed max-w-2xl">
                Test your trading instincts against simulated ASTD offers using
                live values, rarity, liquidity, and status tags. Call{" "}
                <strong className="text-foreground">Accept</strong>,{" "}
                <strong className="text-foreground">Decline</strong>, or{" "}
                <strong className="text-foreground">Scam!</strong> on each deal
                and see the breakdown right away.
              </p>

              {/* Simple Tier Focus Toggle */}
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                  Unit Pool
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: "all" as const,
                        name: "All Tiers",
                        desc: "Mix of S, A, B, and C tiers with smaller adds to keep trades close.",
                      },
                      {
                        id: "top" as const,
                        name: "High Tiers Only (S & A)",
                        desc: "Focus strictly on high-value S and A tier trades.",
                      },
                    ] as const
                  ).map((opt) => {
                    const active = tierFocus === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setTierFocus(opt.id);
                        }}
                        className={`text-left p-4 p-cut-sm border-2 transition-colors cursor-pointer flex flex-col gap-1 ${
                          active
                            ? "bg-foreground text-background border-foreground"
                            : "bg-background text-foreground border-foreground/25 hover:border-foreground"
                        }`}
                      >
                        <span className="text-[14px] font-black italic uppercase tracking-wide leading-none">
                          {opt.name}
                        </span>
                        <span
                          className={`text-[12px] leading-snug mt-0.5 ${
                            active
                              ? "text-background/80"
                              : "text-muted-foreground"
                          }`}
                        >
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-foreground/20 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-[10.5px] font-mono text-muted-foreground">
                  <span>
                    <kbd className="px-1.5 py-0.5 bg-background border border-foreground/25 text-foreground font-black">
                      1-4
                    </kbd>{" "}
                    Choose
                  </span>
                  <span>
                    <kbd className="px-1.5 py-0.5 bg-background border border-foreground/25 text-foreground font-black">
                      Enter
                    </kbd>{" "}
                    Next Trade
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => startPractice()}
                  className="p-skew p-hard-press p-hard-shadow-sm w-full sm:w-auto px-8 py-3 bg-foreground text-background border-2 border-foreground font-black italic text-[13px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="p-unskew flex items-center gap-2">
                    Start Practice <IconArrowRight className="w-4 h-4" />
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
  // 2. ACTIVE MOCK TRADE BATTLE STAGE (POKÉMON POSITIONING × PERSONA DEPTH UI)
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
  const sessionAccuracy =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  let phaseLabel = "YOUR CALL";
  let phaseCrimson = false;
  if (outcome === "correct") {
    phaseLabel = "CORRECT!";
  } else if (outcome === "wrong") {
    phaseLabel = "WRONG CALL";
    phaseCrimson = true;
  }

  return (
    <div className="animate-fade-in pb-6 max-w-[1160px] mx-auto font-sans select-none flex flex-col flex-1 w-full justify-center">
      <div className="relative">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[7px] translate-y-[7px] bg-foreground/15 border border-foreground/30 p-panel pointer-events-none"
        />

        <div className="relative z-10 bg-card border-2 border-foreground p-cut-sm sm:p-panel overflow-hidden flex flex-col shadow-[0_24px_70px_-24px_rgba(0,0,0,0.85)]">
          {/* ===== BATTLEFIELD STAGE ===== */}
          <div className="relative flex flex-col justify-between min-h-[450px] sm:min-h-[490px] lg:min-h-[510px] px-4 sm:px-7 pt-4 sm:pt-5 pb-5 overflow-hidden bg-background">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div className="absolute inset-x-0 top-0 h-[54%] p-halftone opacity-75" />
              <div className="absolute inset-x-[-10%] top-[47%] bottom-[-12%] -rotate-[2.5deg] bg-card/85 border-t-2 border-foreground/25 p-slash-bg" />
              <div className="hidden lg:block absolute -inset-y-12 left-[34%] w-[260px] rotate-[28deg] bg-foreground/[0.03] border-x border-foreground/10" />
              <BrandLogo className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[420px] h-[340px] sm:h-[420px] text-foreground/[0.04] -rotate-[12deg]" />
            </div>

            {/* TOP BAR: Trade Title + Clean Practice Stats + Status Pennant */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-5">
              <motion.div
                key={`title-${tradeNum}`}
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: -16, rotate: -2 }
                }
                animate={
                  prefersReduced
                    ? { opacity: 1 }
                    : { opacity: 1, x: 0, rotate: -1.4 }
                }
                transition={{ duration: 0.18, ease: MOTION_EASING_ARRAY.easeOut }}
                className="inline-flex items-stretch p-skew bg-card border-2 border-foreground shadow-[4px_4px_0_var(--foreground)] max-w-full"
              >
                <div className="px-2.5 sm:px-3 py-1 flex items-center shrink-0 bg-foreground text-background">
                  <span className="p-unskew font-mono font-black text-[10.5px] sm:text-[11.5px] tracking-wider leading-none tabular-nums">
                    TRADE #{tradeNum}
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

              <div className="flex items-center gap-2.5 sm:gap-3 ml-auto flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => setPhase("splash")}
                  className="p-skew px-2.5 py-1 bg-card hover:bg-foreground hover:text-background border border-foreground/25 text-muted-foreground font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <span className="p-unskew block leading-none">Back</span>
                </button>

                <motion.div
                  key={`phase-${phaseLabel}`}
                  initial={
                    prefersReduced ? { opacity: 0 } : { opacity: 0, x: 14 }
                  }
                  animate={
                    prefersReduced ? { opacity: 1 } : { opacity: 1, x: 0 }
                  }
                  transition={{
                    duration: 0.16,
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
                />
              </div>

              <div className="flex justify-center sm:justify-end sm:pr-4 lg:pr-12 sm:pt-3">
                <BattleStandee
                  unit={scenario.get.unit}
                  qty={scenario.get.qty}
                  adds={scenario.getAdds}
                  side="enemy"
                  reducedMotion={prefersReduced}
                />
              </div>
            </div>

            {/* LOWER HALF: Player Standee + Persona 3D Depth Buttons Left | Player HUD Right */}
            <div className="relative z-20 flex flex-col lg:flex-row items-center lg:items-end justify-between gap-6 lg:gap-4 mt-5 sm:mt-6 lg:-mt-4 lg:px-4">
              <div className="relative w-full lg:w-auto flex flex-col sm:flex-row items-center sm:items-end justify-center lg:justify-start gap-5 sm:gap-5 lg:gap-4">
                <div className="relative z-10 shrink-0">
                  <BattleStandee
                    unit={scenario.give.unit}
                    qty={scenario.give.qty}
                    adds={scenario.giveAdds}
                    side="player"
                    reducedMotion={prefersReduced}
                  />
                </div>

                {/* PERSONA 3D DEPTH-PERCEPTION COMMAND BLADES (ZERO CONNECTING LINES) */}
                <div
                  className="relative z-30 w-full sm:w-[258px] lg:w-[256px] lg:mb-3"
                  style={{ perspective: "820px" }}
                >
                  <AnimatePresence mode="wait">
                    {outcome === "none" ? (
                      <motion.div
                        key={`wheel-${tradeNum}`}
                        initial={
                          prefersReduced
                            ? { opacity: 0 }
                            : { opacity: 0, x: -16, scale: 0.94 }
                        }
                        animate={
                          prefersReduced
                            ? { opacity: 1 }
                            : { opacity: 1, x: 0, scale: 1 }
                        }
                        exit={
                          prefersReduced
                            ? { opacity: 0 }
                            : { opacity: 0, x: -10, scale: 0.95 }
                        }
                        transition={{
                          duration: 0.16,
                          ease: MOTION_EASING_ARRAY.easeOut,
                        }}
                        className="relative grid grid-cols-2 sm:grid-cols-1 gap-3 lg:gap-2.5"
                        style={{ transformStyle: "preserve-3d" }}
                      >
                        <PersonaDepthBlade
                          index={0}
                          keyCap="1"
                          label="Accept"
                          sublabel="Take trade"
                          variant="primary"
                          onClick={() => handleGuess("WIN")}
                          reducedMotion={prefersReduced}
                        />
                        <PersonaDepthBlade
                          index={1}
                          keyCap="2"
                          label="Decline"
                          sublabel="Pass offer"
                          variant="outline"
                          onClick={() => handleGuess("LOSS")}
                          reducedMotion={prefersReduced}
                        />
                        <PersonaDepthBlade
                          index={2}
                          keyCap="3"
                          label="Scam!"
                          sublabel="Call trap"
                          variant="crimson"
                          onClick={() => handleGuess("SCAM")}
                          reducedMotion={prefersReduced}
                        />
                        <PersonaDepthBlade
                          index={3}
                          keyCap="4"
                          label="Analyze"
                          sublabel="Open calc"
                          variant="subtle"
                          onClick={handleInspectInAnalyzer}
                          reducedMotion={prefersReduced}
                        />
                      </motion.div>
                    ) : (
                      <motion.div
                        key={`stamp-${tradeNum}`}
                        initial={
                          prefersReduced
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 1.2, rotate: -10 }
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
                              : "bg-[#b91c1c] text-white border-[#f87171]"
                          }`}
                        >
                          <span className="p-unskew block text-[20px] sm:text-[24px] font-black italic uppercase tracking-wider leading-none">
                            {outcome === "correct" ? "NICE CALL!" : "MISS!"}
                          </span>
                        </div>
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
                />
              </div>
            </div>
          </div>

          {/* ===== BOTTOM CONSOLE: Prompt / Result Breakdown + Clean Streak/Accuracy Card ===== */}
          <div className="relative z-20 border-t-2 border-foreground bg-card p-halftone px-4 sm:px-6 py-3.5 sm:py-4">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              {/* Prompt / Breakdown Box */}
              <div className="flex-1 min-w-0 bg-background border-2 border-foreground p-cut-sm px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3.5">
                <img
                  src={AQUA_AVATAR_URL}
                  alt="Goddess Aqua"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-[2px] border-2 border-foreground object-cover object-top bg-popover shrink-0 self-start sm:self-center -rotate-[2deg]"
                />

                {outcome === "none" ? (
                  <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                    <span className="font-mono text-[9.5px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                      What&apos;s your call on {scenario.get.unit.name}?
                    </span>
                    <p className="text-[13px] font-bold text-foreground leading-snug">
                      {scenario.desc}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-1 min-w-0">
                    <div className="flex flex-col min-w-0 flex-1 gap-1">
                      <span
                        className={`text-[12px] font-black italic uppercase tracking-wider ${
                          outcome === "correct"
                            ? "text-emerald-500"
                            : "text-[#dc2626]"
                        }`}
                      >
                        {outcome === "correct"
                          ? "Spot On!"
                          : `Best Call: ${
                              scenario.correct === "WIN"
                                ? "Accept"
                                : scenario.correct === "LOSS"
                                ? "Decline"
                                : "Scam!"
                            }`}
                      </span>
                      <p className="text-[12.5px] text-foreground/95 leading-snug font-medium">
                        {scenario.explanation}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextTrade}
                      className="p-skew p-hard-press p-hard-shadow-sm shrink-0 px-5 py-2.5 bg-foreground text-background border-2 border-foreground font-black italic text-[11.5px] uppercase tracking-[0.1em] cursor-pointer"
                    >
                      <span className="p-unskew flex items-center justify-center gap-1.5 leading-none">
                        Next Trade <IconArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Bottom-Right Clean Session Card */}
              <div className="relative shrink-0 flex items-center justify-between md:justify-end">
                <div className="flex items-center gap-3 bg-background border-2 border-foreground px-3.5 py-2.5">
                  <div className="w-10 h-10 rounded-[2px] border-2 border-foreground overflow-hidden bg-muted shrink-0">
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

                  <div className="flex flex-col gap-1 min-w-[116px] font-mono tabular-nums">
                    <div className="flex items-baseline justify-between gap-2 leading-none">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                        Streak
                      </span>
                      <span
                        className={`text-[15px] font-black italic leading-none ${
                          streak >= 3 ? "text-emerald-500" : "text-foreground"
                        }`}
                      >
                        ×{streak}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-[10px] font-black uppercase leading-none pt-1 border-t border-foreground/15">
                      <span className="text-muted-foreground">Accuracy</span>
                      <span className="text-foreground">
                        {answeredCount > 0
                          ? `${correctCount}/${answeredCount} (${sessionAccuracy}%)`
                          : "-"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
