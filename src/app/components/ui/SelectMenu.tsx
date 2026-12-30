/* eslint-disable react-refresh/only-export-components */
import React, {
  useState,
  useRef,
  useEffect,
  useId,
  useCallback,
  KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { triggerHaptic } from "../../../data/helpers";
import { cn } from "./utils";

export function useClickOutside(
  ref: React.RefObject<HTMLElement | null>,
  portalRef: React.RefObject<HTMLElement | null> | null,
  handler: () => void
) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    const listener = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (ref.current && ref.current.contains(target)) return;
      if (portalRef?.current && portalRef.current.contains(target)) return;
      handlerRef.current?.();
    };
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [ref, portalRef]);
}

export interface SelectMenuProps {
  icon?: React.ComponentType<{
    className?: string;
    "aria-hidden"?: boolean | "true" | "false";
  }>;
  value: string;
  options: Record<string, string>;
  onChange: (val: string) => void;
  defaultLabel?: string;
  ariaLabel?: string;
  className?: string;
  menuMinWidth?: number;
}

export function SelectMenu({
  icon: Icon,
  value,
  options,
  onChange,
  defaultLabel,
  ariaLabel,
  className = "",
  menuMinWidth = 188,
}: SelectMenuProps) {
  const listboxId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    placeAbove: boolean;
  }>({ top: 0, left: 0, width: 188, placeAbove: false });

  const ref = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const optionKeys = Object.keys(options);

  useClickOutside(ref, portalRef, () => setIsOpen(false));

  const optionCount = optionKeys.length;
  const computePosition = useCallback(() => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const width = Math.max(rect.width, menuMinWidth);
    const estimatedHeight = Math.min(optionCount * 34 + 14, 300);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const placeAbove =
      spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const clampedLeft = Math.max(
      12,
      Math.min(rect.left, window.innerWidth - width - 12)
    );
    const top = placeAbove ? rect.top - 6 : rect.bottom + 6;
    setCoords({ top, left: clampedLeft, width, placeAbove });
  }, [menuMinWidth, optionCount]);

  useEffect(() => {
    if (!isOpen) return;
    const handleReposition = () => computePosition();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [isOpen, computePosition]);

  const handleToggle = () => {
    triggerHaptic("light");
    if (!isOpen) {
      computePosition();
      setFocusedIndex(Math.max(0, optionKeys.indexOf(value)));
    }
    setIsOpen((prev) => !prev);
  };

  const handleSelect = (key: string) => {
    triggerHaptic("medium");
    onChange(key);
    setIsOpen(false);
    buttonRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        handleToggle();
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      buttonRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((prev) => (prev + 1) % optionKeys.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex(
        (prev) => (prev - 1 + optionKeys.length) % optionKeys.length
      );
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (focusedIndex >= 0 && optionKeys[focusedIndex]) {
        handleSelect(optionKeys[focusedIndex]);
      }
    }
  };

  const activeDescendant =
    isOpen && focusedIndex >= 0
      ? `${listboxId}-opt-${optionKeys[focusedIndex]}`
      : undefined;

  const displayLabel =
    value === "all" && defaultLabel
      ? defaultLabel
      : options[value] ?? defaultLabel;

  return (
    <div ref={ref} className={cn("relative w-full", className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-activedescendant={activeDescendant}
        className={cn(
          "w-full flex items-center justify-between bg-card hover:bg-popover p-cut-sm border px-3 h-[var(--ui-height-input,36px)] transition-[background-color,border-color,box-shadow] duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground",
          isOpen
            ? "border-foreground p-hard-shadow-sm bg-popover"
            : "border-border-strong hover:border-foreground"
        )}
      >
        <span className="flex items-center min-w-0 pointer-events-none flex-1 pr-2 gap-2">
          {Icon && (
            <Icon
              className="w-3.5 h-3.5 text-muted-foreground shrink-0"
              aria-hidden="true"
            />
          )}
          <span className="text-[11.5px] font-black italic uppercase tracking-wide text-foreground truncate leading-none">
            {displayLabel}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "w-3.5 h-3.5 text-muted-foreground shrink-0 transition-transform duration-150 pointer-events-none",
            isOpen && "rotate-180 text-foreground"
          )}
        />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={portalRef}
            id={listboxId}
            role="listbox"
            className={cn(
              "fixed z-[100025] animate-popover-in",
              coords.placeAbove && "-translate-y-full"
            )}
            style={{
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-[4px] translate-y-[4px] border border-border-strong bg-foreground/12 p-slash-bg pointer-events-none"
            />
            <div className="relative bg-popover border-2 border-foreground p-cut-sm p-1.5 flex flex-col gap-0.5 max-h-[300px] overflow-y-auto custom-scrollbar">
              {optionKeys.map((k, i) => {
                const isSelected = value === k;
                const isFocused = focusedIndex === i;
                return (
                  <button
                    key={k}
                    type="button"
                    id={`${listboxId}-opt-${k}`}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(k)}
                    onMouseEnter={() => setFocusedIndex(i)}
                    className={cn(
                      "flex items-center justify-between text-left px-2.5 py-2 border text-[11.5px] font-bold uppercase tracking-wide transition-all duration-100 cursor-pointer w-full",
                      isSelected
                        ? "bg-foreground text-background border-foreground font-black italic translate-x-[2px]"
                        : isFocused
                        ? "bg-card text-foreground border-foreground/60 translate-x-[2px]"
                        : "bg-transparent text-muted-foreground border-transparent hover:bg-card hover:text-foreground hover:border-border-strong"
                    )}
                  >
                    <span className="truncate pr-3">{options[k]}</span>
                    {isSelected && (
                      <Check
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
