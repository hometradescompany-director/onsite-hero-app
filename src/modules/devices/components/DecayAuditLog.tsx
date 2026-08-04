// Devices — decay transition audit log panel.
//
// Every device.stale / device.silent emission, with its timestamp and the
// subscriptions that were listening when it fired. Read-only: the spine owns
// the record, this only reviews it.
import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { HtcCard, SectionHeader } from "@/components/htc";
import { History, Radio, Bell, BellOff } from "lucide-react";
import {
  listDeviceDecayAudit,
  formatAge,
  useDecayStream,
  type DecayAuditEntry,
} from "@/modules/devices";

const RUNGS = ["all", "stale", "silent"] as const;
type Rung = (typeof RUNGS)[number];

const RUNG_TONE: Record<string, string> = {
  stale: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  silent: "bg-red-500/15 text-red-400 border-red-500/30",
};

function stamp(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

export function DecayAuditLog() {
  const fetchAudit = useServerFn(listDeviceDecayAudit);
  const [rung, setRung] = useState<Rung>("all");

  const audit = useQuery({
    queryKey: ["devices.decay-audit", rung],
    queryFn: () => fetchAudit({ data: { rung, limit: 100 } }),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  // Live spine subscription: a landed transition refetches immediately, so the
  // 60s poll becomes a safety net rather than the primary path.
  const { refetch } = audit;
  const { live, lastEventAt } = useDecayStream(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const entries = (audit.data?.entries ?? []) as DecayAuditEntry[];
  const counts = audit.data?.counts;


  return (
    <div className="pt-8">
      <div className="px-4">
        <SectionHeader
          eyebrow={
            counts
              ? `${counts.total} transition${counts.total === 1 ? "" : "s"} · ${counts.stale} stale · ${counts.silent} silent`
              : "Durable record on the event spine"
          }
          title="Decay audit log"
        />

        <div className="flex items-center gap-2 pb-3 text-[11px] text-muted-foreground">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              live ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground/40"
            }`}
            aria-hidden
          />
          <span>{live ? "Streaming live from the spine" : "Reconnecting to the spine…"}</span>
          {lastEventAt && <span>· last transition {stamp(lastEventAt)}</span>}
        </div>
      </div>



      <div className="flex flex-wrap gap-2 px-4 pb-3">
        {RUNGS.map((r) => (
          <button
            key={r}
            onClick={() => setRung(r)}
            className={`rounded-full border px-3 py-1 text-xs capitalize transition ${
              rung === r
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-border bg-background/40 text-muted-foreground hover:text-foreground"
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="space-y-3 px-4">
        {audit.isLoading && (
          <HtcCard><p className="p-4 text-sm text-muted-foreground">Reading the decay record…</p></HtcCard>
        )}

        {!audit.isLoading && entries.length === 0 && (
          <HtcCard>
            <div className="p-6 text-center">
              <History className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No decay transitions recorded yet. Each sweep writes here the moment a device crosses into stale or silent.
              </p>
            </div>
          </HtcCard>
        )}

        {entries.map((e) => (
          <HtcCard key={e.eventId}>
            <div className="flex flex-col gap-2 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {e.deviceName ?? e.deviceKey ?? "Unknown device"}
                  </p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {e.deviceKey ?? e.deviceCellId}{e.deviceKind ? ` · ${e.deviceKind}` : ""}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${RUNG_TONE[e.rung] ?? "border-border text-muted-foreground"}`}>
                  {e.from ? `${e.from} → ${e.rung}` : e.rung}
                </span>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1"><History className="h-3 w-3" />{stamp(e.occurredAt)}</span>
                <span className="flex items-center gap-1"><Radio className="h-3 w-3" />Silent for {formatAge(e.ageSeconds)}</span>
                {e.overdueFactor !== null && <span>{e.overdueFactor}× overdue</span>}
                {e.lastSeenAt && <span>Last seen {stamp(e.lastSeenAt)}</span>}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {e.subscribers.length === 0 ? (
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <BellOff className="h-3 w-3" /> No active subscribers at emission
                  </span>
                ) : (
                  <>
                    <Bell className="h-3 w-3 text-muted-foreground" />
                    {e.subscribers.map((s) => (
                      <span
                        key={`${s.registryKind}:${s.pattern}`}
                        className="rounded-full border border-border bg-background/40 px-2 py-0.5 text-[11px] text-muted-foreground"
                        title={`${s.pattern}${s.handler ? ` → ${s.handler}` : ""}`}
                      >
                        {s.registryKind}{s.handler ? ` · ${s.handler}` : ""}
                      </span>
                    ))}
                  </>
                )}
              </div>
            </div>
          </HtcCard>
        ))}
      </div>
    </div>
  );
}
