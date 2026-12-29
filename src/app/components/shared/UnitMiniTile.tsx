import React, { memo } from "react";
import { UnitAvatar } from "./UnitAvatar";
import { cn } from "../ui/utils";

export interface UnitMiniTileProps {
  unitId: string;
  unitName: string;
  imageUrl?: string;
  qty?: number;
  valueLabel?: string;
  caption?: string;
  tierColor?: string;
  size?: "sm" | "md" | "lg";
  onClick?: (e: React.MouseEvent<HTMLButtonElement | HTMLDivElement>) => void;
  title?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UnitMiniTileProps["size"]>, string> = {
  sm: "w-11 h-11",
  md: "w-14 h-14",
  lg: "w-full aspect-square",
};

export const UnitMiniTile = memo(function UnitMiniTile({
  unitId,
  unitName,
  imageUrl,
  qty,
  valueLabel,
  caption,
  tierColor,
  size = "md",
  onClick,
  title,
  className,
}: UnitMiniTileProps) {
  const sharedClasses = cn(
    "group relative rounded-[6px] overflow-hidden bg-muted border border-border shrink-0 transition-[border-color,transform] duration-150",
    onClick &&
      "cursor-pointer hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]",
    SIZE_CLASSES[size],
    className
  );

  const style = tierColor
    ? ({ borderTopColor: tierColor, borderTopWidth: "2px" } as React.CSSProperties)
    : undefined;

  const inner = (
    <>
      <UnitAvatar
        unitId={unitId}
        unitName={unitName}
        imageUrl={imageUrl}
        fallbackClassName="absolute inset-0 flex items-center justify-center text-white font-semibold text-[11px] z-0"
        imageClassName="absolute inset-0 w-full h-full object-cover z-10 transition-transform duration-200 group-hover:scale-105"
      />

      {typeof qty === "number" && qty > 1 && (
        <span className="absolute top-1 right-1 z-30 px-1 py-0.5 rounded-[3px] bg-background/90 border border-border text-foreground font-mono text-[9.5px] font-bold leading-none tabular-nums">
          ×{qty}
        </span>
      )}

      {(caption || valueLabel) && (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/85 via-black/45 to-transparent z-20 pointer-events-none"
          />
          <div className="absolute inset-x-1 bottom-1 z-30 flex flex-col pointer-events-none min-w-0 text-left">
            {caption && (
              <span className="text-[9.5px] font-semibold text-white leading-tight truncate">
                {caption}
              </span>
            )}
            {valueLabel && (
              <span className="text-[9px] font-mono font-semibold text-white/85 leading-tight truncate tabular-nums">
                {valueLabel}
              </span>
            )}
          </div>
        </>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title || (qty && qty > 1 ? `${qty}× ${unitName}` : unitName)}
        aria-label={title || (qty && qty > 1 ? `${qty}× ${unitName}` : unitName)}
        className={sharedClasses}
        style={style}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      title={title || (qty && qty > 1 ? `${qty}× ${unitName}` : unitName)}
      className={sharedClasses}
      style={style}
    >
      {inner}
    </div>
  );
});
