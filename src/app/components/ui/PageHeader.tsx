import * as React from "react";
import { cn } from "./utils";

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Optional: render title in Luckiest Guy display font for prominent branded headers. */
  displayTitle?: boolean;
  icon?: React.ReactNode;
  status?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  displayTitle = false,
  icon,
  status,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border",
        className
      )}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        {icon && (
          <div
            aria-hidden="true"
            className="w-9 h-9 rounded-[8px] bg-card border border-border flex items-center justify-center text-primary shrink-0"
          >
            {icon}
          </div>
        )}
        <div className="flex flex-col min-w-0 gap-0.5">
          <div className="flex items-center flex-wrap gap-2.5 min-w-0">
            <h1
              className={cn(
                "text-foreground leading-tight",
                displayTitle
                  ? "font-display text-[24px] md:text-[26px] tracking-[0.02em]"
                  : "font-sans font-bold text-[20px] md:text-[22px] tracking-[-0.02em]"
              )}
            >
              {title}
            </h1>
            {status}
          </div>
          {subtitle && (
            <p className="text-[13px] text-muted-foreground leading-snug max-w-2xl">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {actions}
        </div>
      )}
    </header>
  );
}
