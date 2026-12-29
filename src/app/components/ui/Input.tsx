import * as React from "react";
import { X } from "lucide-react";
import { cn } from "./utils";

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  leadingIcon?: React.ReactNode;
  trailingNode?: React.ReactNode;
  shortcut?: string;
  onClear?: () => void;
  clearLabel?: string;
  error?: string | boolean;
  containerClassName?: string;
  inputSize?: "sm" | "default" | "lg";
}

const SIZE_CLASSES: Record<NonNullable<InputProps["inputSize"]>, string> = {
  sm: "h-8 px-2.5 text-[12.5px] gap-1.5",
  default: "h-[var(--ui-height-input,36px)] px-3 text-[13px] gap-2",
  lg: "h-11 px-3.5 text-[14px] gap-2.5",
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      leadingIcon,
      trailingNode,
      shortcut,
      onClear,
      clearLabel = "Clear input",
      error,
      className,
      containerClassName,
      inputSize = "default",
      value,
      disabled,
      id,
      ...props
    },
    ref
  ) => {
    const hasValue =
      typeof value === "string"
        ? value.length > 0
        : typeof value === "number"
        ? true
        : false;
    const errorMessage = typeof error === "string" ? error : undefined;
    const hasError = Boolean(error);
    const errorId = id && errorMessage ? `${id}-error` : undefined;

    return (
      <div className={cn("flex flex-col gap-1.5 w-full min-w-0", containerClassName)}>
        <div
          className={cn(
            "flex items-center w-full min-w-0 rounded-[6px] bg-input border transition-[border-color,box-shadow,background-color] duration-150",
            SIZE_CLASSES[inputSize],
            hasError
              ? "border-destructive focus-within:border-destructive focus-within:ring-2 focus-within:ring-destructive/20"
              : "border-border hover:border-border-strong focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/20",
            disabled && "opacity-55 pointer-events-none"
          )}
        >
          {leadingIcon && (
            <span
              aria-hidden="true"
              className="text-muted-foreground shrink-0 flex items-center justify-center"
            >
              {leadingIcon}
            </span>
          )}

          <input
            ref={ref}
            id={id}
            value={value}
            disabled={disabled}
            aria-invalid={hasError || undefined}
            aria-describedby={errorId || props["aria-describedby"]}
            className={cn(
              "flex-1 min-w-0 h-full bg-transparent border-0 outline-none text-foreground placeholder:text-muted-foreground font-sans font-normal text-base md:text-inherit",
              className
            )}
            {...props}
          />

          {onClear && hasValue && !disabled && (
            <button
              type="button"
              onClick={onClear}
              aria-label={clearLabel}
              className="w-6 h-6 -mr-1 rounded-[4px] flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          {shortcut && !hasValue && (
            <kbd
              translate="no"
              className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-[4px] border border-border bg-muted text-muted-foreground font-mono text-[10px] font-medium leading-none shrink-0"
            >
              {shortcut}
            </kbd>
          )}

          {trailingNode}
        </div>

        {errorMessage && (
          <p
            id={errorId}
            role="alert"
            className="text-[12px] font-medium text-destructive leading-snug"
          >
            {errorMessage}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";
