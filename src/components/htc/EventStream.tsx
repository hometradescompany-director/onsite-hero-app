// HTC Hub — Steward event stream (mini live feed).
// Private notifications refresh the existing authenticated query; no polling.
import { useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listRecentSystemEvents } from "@/modules/steward/lib/list.functions";
import { LivePulse } from "./LivePulse";
import { HtcCard } from "./HtcCard";
import { cn } from "@/lib/utils";
import { Activity } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";
import { useFeedNotifications } from "@/modules/steward/lib/use-feed-notifications";

function timeAgo(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60); if (m < 60) return `${m}m`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h`;
  const d = Math.round(h / 24); return `${d}d`;
}

const pillarTone: Record<string, string> = {
  operations: "text-primary",
  intelligence: "text-info",
  communications: "text-success",
  strategy: "text-warning",
  steward: "text-muted-foreground",
};

interface Props { limit?: number; className?: string; }

export function EventStream({ limit = 8, className }: Props) {
  const { user, session, isStaff, loading } = useAuth();
  const element = useRef<HTMLDivElement>(null);
  const queryKey = useMemo(() => ["steward.events.mini", user?.id, limit], [user?.id, limit]);
  const enabled = !loading && isStaff && !!user;
  const list = useServerFn(listRecentSystemEvents);
  const q = useQuery({
    queryKey,
    queryFn: () => list({ data: { limit } }),
    enabled,
    refetchInterval: false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
    staleTime: 4000,
  });
  useFeedNotifications({ userId: user?.id, accessToken: session?.access_token, enabled, queryKey, element });

  // The stream must degrade quietly: an unauthorised or failed read is a
  // "quiet spine", never a crashed console.
  const events = Array.isArray(q.data?.events) ? q.data.events : [];

  return (
    <HtcCard ref={element} variant="glass" className={cn("p-4", className)}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="grid place-items-center h-7 w-7 rounded-lg bg-primary/10 text-primary">
            <Activity className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground/80 font-medium">Steward</p>
            <p className="text-[13px] font-semibold leading-tight">Event stream</p>
          </div>
        </div>
        <LivePulse />
      </div>
      {q.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-8 rounded-lg shimmer" />
          ))}
        </div>
      ) : events.length ? (
        <ul className="space-y-1.5">
          {events.slice(0, limit).map((e) => (
            <li key={e.id} className="animate-rise flex items-center gap-2 text-[12px]">
              <span className={cn("shrink-0 h-1.5 w-1.5 rounded-full", pillarTone[e.pillar] ?? "text-muted-foreground", "bg-current opacity-70")} />
              <span className="font-medium truncate flex-1">{e.name}</span>
              {e.cell_kind && <span className="text-[10px] text-muted-foreground truncate max-w-[40%]">{e.cell_kind}</span>}
              <span className="num text-[10px] text-muted-foreground shrink-0">{timeAgo(e.occurred_at)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12px] text-muted-foreground text-center py-4">Quiet. No recent events.</p>
      )}
    </HtcCard>
  );
}
