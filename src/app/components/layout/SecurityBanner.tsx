// ================================================
// FILE: src/app/components/layout/SecurityBanner.tsx
// ================================================

import { useEffect, useState } from "react";
import { AlertOctagon, Info } from "lucide-react";
import { isSupabaseCircuitOpen, supabase } from "../../../lib/supabase";
import { safeOpenExternal } from "../../../store/useExternalLinkStore";

interface SecurityAlert {
  id: string;
  is_active: boolean;
  message: string;
  severity: "info" | "warning" | "critical";
  link_url?: string;
  link_text?: string;
}

export const SecurityBanner = () => {
  const [alert, setAlert] = useState<SecurityAlert | null>(null);

  useEffect(() => {
    const fetchAlert = async () => {
      if (isSupabaseCircuitOpen()) return;
      const { data, error } = await supabase
        .from("global_alerts")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        setAlert(data as SecurityAlert);
      }
    };

    void fetchAlert();

    const channelToken = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const handleProjectRestricted = () => {
      if (channel) {
        const toClean = channel;
        channel = null;
        void supabase.removeChannel(toClean);
      }
    };
    window.addEventListener(
      "supabase-project-restricted",
      handleProjectRestricted
    );

    try {
      for (const ch of supabase.getChannels()) {
        if (
          ch.topic.startsWith("realtime:global-alerts-") ||
          ch.topic === "realtime:public:global_alerts"
        ) {
          void supabase.removeChannel(ch);
        }
      }
    } catch {
      // Ignore cleanup error
    }

    try {
      channel = supabase
        .channel(`global-alerts-${channelToken}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "global_alerts" },
          (payload) => {
            if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
              const newRecord = payload.new as SecurityAlert;
              if (newRecord.is_active) {
                setAlert(newRecord);
              } else {
                setAlert((prev) => (prev?.id === newRecord.id ? null : prev));
              }
            } else if (payload.eventType === "DELETE") {
              setAlert((prev) => (prev?.id === payload.old.id ? null : prev));
            }
          }
        )
        .subscribe();
    } catch {
      // Ignore channel subscribe failure
    }

    return () => {
      window.removeEventListener(
        "supabase-project-restricted",
        handleProjectRestricted
      );
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, []);

  if (!alert) return null;

  const toneClasses = {
    critical: "bg-destructive text-destructive-foreground border-b border-destructive",
    warning: "bg-warning text-warning-foreground border-b border-warning",
    info: "bg-primary text-primary-foreground border-b border-primary",
  };

  const Icon = alert.severity === "info" ? Info : AlertOctagon;

  const getSafeUrl = (url: string | undefined): string | null => {
    if (!url) return null;
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.href;
      }
      return null;
    } catch {
      return null;
    }
  };

  const safeUrl = getSafeUrl(alert.link_url);

  return (
    <div
      role="alert"
      className={`w-full px-4 py-2 flex items-center justify-center gap-2.5 z-40 shrink-0 ${toneClasses[alert.severity]}`}
    >
      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
      <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 min-w-0">
        <p className="text-[12.5px] sm:text-[13px] font-medium leading-snug">
          {alert.message}
        </p>
        {safeUrl && (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              e.preventDefault();
              safeOpenExternal(safeUrl);
            }}
            className="text-[12px] underline underline-offset-2 font-semibold hover:opacity-80 transition-opacity whitespace-nowrap cursor-pointer shrink-0"
          >
            {alert.link_text || "Read more"}
          </a>
        )}
      </div>
    </div>
  );
};
