import React from "react";
import { BRANDING } from "../../../data/constants";
import { cn } from "../ui/utils";

export interface CalloutBannerProps {
  persona?: "zio" | "aqua" | "custom";
  title?: string;
  avatarUrl?: string;
  avatarAlt?: string;
  accent?: "primary" | "warning" | "destructive" | "info";
  children: React.ReactNode;
  compact?: boolean;
  className?: string;
}

const ACCENT_TITLE: Record<NonNullable<CalloutBannerProps["accent"]>, string> = {
  primary: "text-primary",
  warning: "text-warning",
  destructive: "text-destructive",
  info: "text-info",
};

export function CalloutBanner({
  persona = "zio",
  title,
  avatarUrl,
  avatarAlt,
  accent = "primary",
  children,
  compact = false,
  className,
}: CalloutBannerProps) {
  const resolvedAvatar =
    avatarUrl ??
    (persona === "aqua"
      ? BRANDING.GUIDE_AVATAR
      : persona === "zio"
      ? BRANDING.MASCOT_AVATAR
      : undefined);

  const resolvedTitle =
    title ??
    (persona === "aqua"
      ? `${BRANDING.GUIDE_NAME} · Guide`
      : persona === "zio"
      ? `${BRANDING.MASCOT_NAME} · Note`
      : undefined);

  const resolvedAlt =
    avatarAlt ??
    (persona === "aqua" ? BRANDING.GUIDE_NAME : BRANDING.MASCOT_NAME);

  return (
    <aside
      className={cn(
        "flex items-start bg-card border border-border rounded-[8px]",
        compact ? "p-3 gap-3" : "p-4 gap-3.5",
        className
      )}
    >
      {resolvedAvatar && (
        <img
          src={resolvedAvatar}
          alt={resolvedAlt}
          loading="lazy"
          decoding="async"
          className={cn(
            "rounded-[6px] object-cover object-top shrink-0 border border-border bg-muted",
            compact ? "w-9 h-9" : "w-11 h-11"
          )}
        />
      )}
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        {resolvedTitle && (
          <span
            className={cn(
              "text-[11px] font-semibold uppercase tracking-[0.06em]",
              ACCENT_TITLE[accent]
            )}
          >
            {resolvedTitle}
          </span>
        )}
        <div className="text-[13px] text-secondary-foreground leading-relaxed font-normal">
          {children}
        </div>
      </div>
    </aside>
  );
}
