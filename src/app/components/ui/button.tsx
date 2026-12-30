/* eslint-disable react-refresh/only-export-components */
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[6px] font-sans font-semibold tracking-[-0.005em] outline-none select-none cursor-pointer touch-manipulation disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground border border-primary/80 hover:brightness-110 shadow-xs",
        secondary:
          "bg-secondary text-secondary-foreground border border-border hover:bg-accent hover:text-accent-foreground hover:border-border-strong",
        outline:
          "bg-transparent text-foreground border border-border hover:bg-muted hover:border-border-strong",
        ghost:
          "bg-transparent text-muted-foreground border border-transparent hover:bg-muted hover:text-foreground",
        subtle:
          "bg-primary/12 text-primary border border-primary/25 hover:bg-primary/20 hover:border-primary/40",
        destructive:
          "bg-destructive text-destructive-foreground border border-destructive/80 hover:brightness-110 shadow-xs",
        link:
          "bg-transparent text-primary border-transparent underline-offset-4 hover:underline p-0 min-h-0 h-auto",
      },
      size: {
        xs: "min-h-[28px] px-2.5 py-1 text-[11.5px] gap-1.5",
        sm: "min-h-[32px] px-3 py-1.5 text-[12px] gap-1.5",
        default: "min-h-[36px] px-3.5 py-2 text-[13px] gap-2",
        lg: "min-h-[42px] px-5 py-2.5 text-[14px] gap-2",
        icon: "h-9 w-9 p-0 shrink-0",
        "icon-sm": "h-7 w-7 p-0 shrink-0 rounded-[5px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
