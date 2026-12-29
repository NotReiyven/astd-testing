// ================================================
// FILE: src/app/components/ui/QuantitySelector.tsx
// ================================================

import React, { useState, useEffect, memo } from "react";
import { Minus, Plus } from "lucide-react";

interface QuantitySelectorProps {
  qty: number;
  onChange: (val: number) => void;
  minQty?: number;
  maxQty?: number;
  className?: string;
}

export const QuantitySelector = memo(
  ({
    qty,
    onChange,
    minQty = 1,
    maxQty = 9999,
    className = "",
  }: QuantitySelectorProps) => {
    const [val, setVal] = useState(qty.toString());

    useEffect(() => {
      setVal(qty.toString());
    }, [qty]);

    const handleBlur = () => {
      let parsed = parseInt(val, 10);
      if (isNaN(parsed) || parsed < minQty) parsed = minQty;
      if (parsed > maxQty) parsed = maxQty;

      setVal(parsed.toString());
      if (parsed !== qty) onChange(parsed);
    };

    const handleMinus = (e: React.MouseEvent) => {
      const delta = e.shiftKey ? 10 : 1;
      onChange(Math.max(minQty, qty - delta));
    };

    const handlePlus = (e: React.MouseEvent) => {
      const delta = e.shiftKey ? 10 : 1;
      onChange(Math.min(maxQty, qty + delta));
    };

    return (
      <div
        className={`inline-flex items-center bg-input rounded-[6px] p-0.5 border border-border flex-shrink-0 ${className}`}
      >
        <button
          type="button"
          onClick={handleMinus}
          disabled={qty <= minQty}
          title="Shift+Click to remove 10"
          aria-label="Decrease quantity"
          className="w-8 h-8 md:w-6 md:h-6 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-35 disabled:pointer-events-none rounded-[4px] transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5 md:w-3 md:h-3" aria-hidden="true" />
        </button>

        <input
          name="item_quantity"
          aria-label="Item quantity"
          type="text"
          inputMode="numeric"
          value={val}
          onChange={(e) => setVal(e.target.value.replace(/[^0-9]/g, ""))}
          onBlur={handleBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();

            if (e.key === "ArrowUp") {
              e.preventDefault();
              const delta = e.shiftKey ? 10 : 1;
              const newVal = Math.min(qty + delta, maxQty);
              setVal(newVal.toString());
              onChange(newVal);
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              const delta = e.shiftKey ? 10 : 1;
              const newVal = Math.max(qty - delta, minQty);
              setVal(newVal.toString());
              onChange(newVal);
            }
          }}
          title="Up/Down arrows to adjust. Shift for ±10"
          className="w-10 h-8 md:w-8 md:h-6 bg-transparent hover:bg-muted/60 focus:bg-popover text-center text-[13px] md:text-[12px] font-mono font-semibold text-foreground tabular-nums outline-none focus:ring-1 focus:ring-ring rounded-[4px] transition-[background-color,box-shadow] duration-150 cursor-text select-all"
        />

        <button
          type="button"
          onClick={handlePlus}
          disabled={qty >= maxQty}
          title="Shift+Click to add 10"
          aria-label="Increase quantity"
          className="w-8 h-8 md:w-6 md:h-6 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-35 disabled:pointer-events-none rounded-[4px] transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 md:w-3 md:h-3" aria-hidden="true" />
        </button>
      </div>
    );
  }
);
QuantitySelector.displayName = "QuantitySelector";
