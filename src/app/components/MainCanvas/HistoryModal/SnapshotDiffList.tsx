import { HistorySnapshot } from "../../../../hooks/useUnitHistory";
import { GRID_STATUS_CFG } from "../../../../data";
import {
  ChangedField,
  formatSnapValue,
  formatLiquidityLabel,
  getSnapNumericValue,
} from "./formatters";

export function SnapshotDiffList({
  curr,
  prev,
  changed,
  compact = false,
}: {
  curr: HistorySnapshot;
  prev: HistorySnapshot;
  changed: ChangedField[];
  compact?: boolean;
}) {
  const currNum = getSnapNumericValue(curr);
  const prevNum = getSnapNumericValue(prev);
  const valDelta =
    currNum !== null && prevNum !== null && prevNum > 0 ? currNum - prevNum : null;
  const valPct =
    valDelta !== null && prevNum !== null && prevNum > 0
      ? (valDelta / prevNum) * 100
      : null;

  const rarityDiff = (curr.rarity ?? 0) - (prev.rarity ?? 0);

  const currCfg = GRID_STATUS_CFG[curr.status as keyof typeof GRID_STATUS_CFG];
  const prevCfg = GRID_STATUS_CFG[prev.status as keyof typeof GRID_STATUS_CFG];

  return (
    <div
      className={
        compact
          ? "flex flex-col gap-2"
          : "flex flex-wrap items-center gap-x-5 gap-y-2"
      }
    >
      {changed.includes("Value") && (
        <div className="flex items-center justify-between sm:justify-start gap-2 text-[12px] whitespace-nowrap">
          <span className="shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-widest text-muted-foreground">
            Value
          </span>
          <div className="flex items-center gap-1.5 font-mono tabular-nums">
            <span className="text-muted-foreground line-through decoration-muted-foreground/40">
              {formatSnapValue(prev)}
            </span>
            <span className="text-muted-foreground">→</span>
            <span className="font-black text-foreground">
              {formatSnapValue(curr)}
            </span>
            {valPct !== null && (
              <span
                className={`text-[10.5px] font-black ${
                  valPct >= 0 ? "text-emerald-500" : "text-red-400"
                }`}
              >
                ({valPct >= 0 ? "+" : "-"}
                {Math.abs(valPct).toFixed(1)}%)
              </span>
            )}
          </div>
        </div>
      )}

      {changed.includes("Status") && (
        <div className="flex items-center justify-between sm:justify-start gap-2 text-[12px] whitespace-nowrap">
          <span className="shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-widest text-muted-foreground">
            Status
          </span>
          <div className="flex items-center gap-1.5 px-0.5">
            <span
              className="game-skew game-sheen text-[10px] font-bold font-mono uppercase tracking-wider px-2 py-0.5 rounded-[2px] border inline-flex items-center"
              style={{
                backgroundColor: prevCfg?.bg || "#ffe599",
                color: "#ffffff",
                borderColor: prevCfg?.border || "rgba(0, 0, 0, 0.2)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25)",
              }}
            >
              <span className="game-unskew leading-none game-text-outline">
                {prevCfg?.label || prev.status || "Stable"}
              </span>
            </span>
            <span className="text-muted-foreground font-mono text-xs">→</span>
            <span
              className="game-skew game-sheen text-[10px] font-bold font-mono uppercase tracking-wider px-2 py-0.5 rounded-[2px] border inline-flex items-center"
              style={{
                backgroundColor: currCfg?.bg || "#ffe599",
                color: "#ffffff",
                borderColor: currCfg?.border || "rgba(0, 0, 0, 0.2)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25)",
              }}
            >
              <span className="game-unskew leading-none game-text-outline">
                {currCfg?.label || curr.status || "Stable"}
              </span>
            </span>
          </div>
        </div>
      )}

      {changed.includes("Rarity") && (
        <div className="flex items-center justify-between sm:justify-start gap-2 text-[12px] whitespace-nowrap">
          <span className="shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-widest text-muted-foreground">
            Rarity
          </span>
          <div className="flex items-center gap-1.5 font-mono tabular-nums">
            <span className="text-muted-foreground">{prev.rarity ?? 0}</span>
            <span className="text-muted-foreground">→</span>
            <span className="font-black text-foreground">{curr.rarity ?? 0}</span>
            {rarityDiff !== 0 && (
              <span
                className={`text-[10.5px] font-black ${
                  rarityDiff > 0 ? "text-emerald-500" : "text-red-400"
                }`}
              >
                ({rarityDiff > 0 ? "+" : "-"}
                {Math.abs(rarityDiff)})
              </span>
            )}
          </div>
        </div>
      )}

      {changed.includes("Liquidity") && (
        <div className="flex items-center justify-between sm:justify-start gap-2 text-[12px] whitespace-nowrap">
          <span className="shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-widest text-muted-foreground">
            Liquidity
          </span>
          <div className="flex items-center gap-1.5 font-mono">
            <span className="text-muted-foreground">
              {formatLiquidityLabel(prev.liquidity)}
            </span>
            <span className="text-muted-foreground">→</span>
            <span className="font-black text-foreground">
              {formatLiquidityLabel(curr.liquidity)}
            </span>
          </div>
        </div>
      )}

      {changed.includes("Notice") && (
        <div className="flex flex-col gap-1 text-[12px] w-full">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Notice
          </span>
          <div className="bg-popover/60 p-2.5 rounded-[2px] border border-border-strong">
            <span className="text-foreground/90 italic leading-snug">
              {curr.notice ? `"${curr.notice}"` : "Notice cleared"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
