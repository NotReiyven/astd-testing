/* eslint-disable react-refresh/only-export-components */
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

export const badgeVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] border font-sans font-semibold leading-none select-none shrink-0",
  {
    variants: {
      variant: {
        neutral: "bg-muted text-secondary-foreground border-border",
        primary: "bg-primary/14 text-primary border-primary/30",
        success: "bg-success/14 text-success border-success/30",
        warning: "bg-warning/14 text-warning border-warning/35",
        destructive: "bg-destructive/14 text-destructive border-destructive/30",
        info: "bg-info/14 text-info border-info/30",
        give: "bg-give/14 text-give border-give/35",
        outline: "bg-transparent text-muted-foreground border-border-strong",
      },
      size: {
        sm: "px-1.5 py-0.5 text-[10.5px]",
        md: "px-2 py-1 text-[11.5px]",
      },
    },
    defaultVariants: {
      variant: "neutral",
      size: "sm",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({
  className,
  variant,
  size,
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot && (
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-current shrink-0"
        />
      )}
      {children}
    </span>
  );
}
