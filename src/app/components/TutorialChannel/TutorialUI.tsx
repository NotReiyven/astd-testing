import React, { useState } from "react";
import { GRID_STATUS_CFG } from "../../../data";

const IconCheckCircle = ({
  className = "w-4 h-4",
}: {
  className?: string;
}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="8" cy="8" r="6.25" />
    <path d="M5.5 8.2L7.2 9.9L10.8 6.3" />
  </svg>
);

const IconCircle = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <circle cx="8" cy="8" r="6.25" />
  </svg>
);

const IconChevronRight = ({
  className = "w-4 h-4",
}: {
  className?: string;
}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M6 12L10 8L6 4" />
  </svg>
);

export function MissionCard({
  title,
  instruction,
  hint,
  isDone,
  accent: _accent,
  action,
}: {
  title: string;
  instruction: string;
  hint: string;
  isDone: boolean;
  accent: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={`p-4 p-cut-sm border p-zine-hover relative flex flex-col justify-between ${
        isDone
          ? "bg-card/70 border-border"
          : "bg-card border-border-strong"
      }`}
    >
      <div>
        <div className="flex items-center justify-between mb-2">
          <span
            className={`text-[10px] font-black uppercase tracking-widest transition-colors duration-300 ${
              isDone ? "text-muted-foreground" : "text-foreground"
            }`}
          >
            {title}
          </span>
          {isDone ? (
            <IconCheckCircle className="w-4 h-4 text-emerald-500 shrink-0 animate-scale-in" />
          ) : (
            <IconCircle className="w-4 h-4 text-muted-foreground shrink-0" />
          )}
        </div>
        <p
          className={`text-[13px] font-medium leading-snug transition-colors duration-300 ${
            isDone ? "text-muted-foreground" : "text-foreground"
          }`}
        >
          {instruction}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between min-h-[28px] gap-2">
        <span className="text-[11px] text-muted-foreground font-mono">
          {hint}
        </span>
        {action && !isDone && <div className="px-0.5">{action}</div>}
      </div>
    </div>
  );
}

export function StaticStatusBadge({ status }: { status: string }) {
  const cfg = GRID_STATUS_CFG[status as keyof typeof GRID_STATUS_CFG];
  if (!cfg) return null;
  return (
    <span
      className="game-skew game-sheen text-[10px] font-black italic tracking-wider uppercase px-2.5 py-0.5 border-2 shadow-xs shrink-0 inline-flex items-center select-none text-white"
      style={{
        backgroundColor: cfg.bg,
        borderColor: cfg.border,
      }}
    >
      <span className="game-unskew leading-none game-text-outline">{cfg.label}</span>
    </span>
  );
}

export function TheoryEmbed({
  color: _color,
  icon,
  title,
  content,
  historyTitle,
  historyContent,
}: {
  color: string;
  icon: React.ReactNode;
  title: string;
  content: React.ReactNode;
  historyTitle?: string;
  historyContent?: string;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-card border border-border-strong p-cut-sm p-hard-shadow-sm flex flex-col overflow-hidden">
      <div className="flex items-stretch">
        <div className="p-5 md:p-6 flex-1 flex flex-col">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-[2px] bg-popover/70 border border-border-strong flex items-center justify-center shrink-0">
              {icon}
            </div>
            <h3 className="text-[16px] font-black text-foreground uppercase tracking-wider">
              {title}
            </h3>
          </div>

          <p className="text-[14px] text-foreground/90 leading-[1.8] mb-5">
            {content}
          </p>

          {historyTitle && historyContent && (
            <div className="mt-auto border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="flex items-center justify-between w-full text-left group focus-visible:outline-none cursor-pointer"
              >
                <div className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground transition-colors">
                  <span className="text-[11px] font-black uppercase tracking-widest">
                    {historyTitle}
                  </span>
                </div>
                <IconChevronRight
                  className={`w-4 h-4 text-muted-foreground transition-transform duration-300 ${
                    isExpanded ? "rotate-90" : ""
                  }`}
                />
              </button>

              <div
                className="transition-[max-height,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden"
                style={{
                  maxHeight: isExpanded ? "200px" : "0px",
                  opacity: isExpanded ? 1 : 0,
                }}
              >
                <div className="mt-3 bg-popover/50 p-3.5 p-cut-sm border border-border text-[12.5px] text-muted-foreground leading-relaxed italic">
                  &ldquo;{historyContent}&rdquo;
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function TooltipText({
  text,
  tip,
  color,
}: {
  text: string;
  tip: string;
  color: string;
}) {
  return (
    <span
      className="relative inline-block group cursor-help font-bold underline decoration-dashed decoration-1 underline-offset-4 transition-colors"
      style={{ color, textDecorationColor: `${color}80` }}
    >
      {text}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-[220px] max-w-[calc(100vw-24px)] bg-popover border border-border-strong text-foreground text-[12px] font-medium p-3 rounded-[2px] p-hard-shadow-sm opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 text-center leading-relaxed">
        {tip}
        <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-[6px] border-transparent border-t-popover" />
      </div>
    </span>
  );
}
