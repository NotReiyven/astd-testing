import * as React from "react";
import { cn } from "./utils";
import { triggerHaptic } from "../../../data/helpers";

export interface SegmentedOption<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  count?: number;
  disabled?: boolean;
  ariaLabel?: string;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-0.5 p-1 rounded-[8px] bg-input border border-border overflow-x-auto hide-scrollbar",
        fullWidth && "w-full flex",
        className
      )}
    >
      {options.map((option) => {
        const isActive = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            disabled={option.disabled}
            aria-selected={isActive}
            aria-label={option.ariaLabel}
            onClick={() => {
              if (option.disabled || isActive) return;
              triggerHaptic("light");
              onChange(option.id);
            }}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] font-sans font-medium border transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer shrink-0 select-none disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              size === "sm"
                ? "min-h-[28px] px-2.5 py-1 text-[12px]"
                : "min-h-[32px] px-3 py-1.5 text-[12.5px]",
              fullWidth && "flex-1",
              isActive
                ? "bg-card-elevated text-foreground border-border-strong font-semibold shadow-xs"
                : "bg-transparent text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/60"
            )}
          >
            {option.icon && (
              <span
                aria-hidden="true"
                className={cn(
                  "shrink-0 flex items-center justify-center",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                {option.icon}
              </span>
            )}
            <span>{option.label}</span>
            {typeof option.count === "number" && (
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-[4px] font-mono text-[10.5px] font-semibold leading-none tabular-nums",
                  isActive
                    ? "bg-primary/14 text-primary"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
