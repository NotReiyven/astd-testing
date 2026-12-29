import React, { useState } from "react";
import { SlidersHorizontal, ChevronDown, ChevronUp } from "lucide-react";
import { triggerHaptic } from "../../../data/helpers";

interface ResponsiveToolbarProps {
  title?: string;
  searchNode?: React.ReactNode;
  filterNodes?: React.ReactNode;
  actionNodes?: React.ReactNode;
  className?: string;
}

/**
 * Standardized responsive layout primitive for toolbars (search + filters + actions).
 * Handles mobile collapsing automatically without repeating logic across pages.
 */
export function ResponsiveToolbar({
  title = "Controls",
  searchNode,
  filterNodes,
  actionNodes,
  className = "",
}: ResponsiveToolbarProps) {
  const [isCollapsed, setIsCollapsed] = useState(true);

  return (
    <div
      className={`flex flex-col z-20 relative bg-card border-b border-border px-[var(--panel-p)] py-2.5 gap-[var(--gap-sm)] ${className}`}
    >
      {/* Mobile Header */}
      <div className="flex md:hidden items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-foreground truncate">
          {title}
        </span>
        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setIsCollapsed((prev) => !prev);
          }}
          aria-expanded={!isCollapsed}
          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-[6px] bg-input border border-border hover:border-border-strong text-foreground text-[12.5px] font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
          <span>{isCollapsed ? "Filters" : "Hide"}</span>
          {isCollapsed ? (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Collapsible Content */}
      <div
        className={`flex flex-col transition-[max-height,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden ${
          isCollapsed
            ? "max-h-0 opacity-0 md:max-h-none md:opacity-100 md:overflow-visible"
            : "max-h-[800px] opacity-100 pt-2 border-t border-border md:pt-0 md:border-none"
        }`}
      >
        <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-2.5 md:gap-3 w-full">
          {searchNode && (
            <div className="flex-1 w-full md:min-w-[200px] min-w-0">
              {searchNode}
            </div>
          )}

          {filterNodes && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto shrink-0">
              {filterNodes}
            </div>
          )}

          {actionNodes && (
            <div className="flex items-center gap-2 shrink-0 w-full md:w-auto pt-2 md:pt-0 border-t border-border md:border-none justify-between md:justify-start">
              {actionNodes}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
