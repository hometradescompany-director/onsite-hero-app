// Devices — decay transition audit log panel.
//
// Every device.stale / device.silent emission, with its timestamp and the
// subscriptions that were listening when it fired. Read-only: the spine owns
// the record, this only reviews it.
import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { History, Radio, Bell, BellOff, Link2, ChevronDown } from "lucide-react";
import {
  listDeviceDecayAudit,
  formatAge,
  useDecayStream,
  type DecayAuditEntry,
  type DecayImpact,
  type ImpactKind,
} from "@/modules/devices";

const RUNGS = ["all", "stale", "silent"] as const;
type Rung = (typeof RUNGS)[number];

/** An audit entry paired with the actions it impacted. */
type AuditRow = DecayAuditEntry & {
  impacts: DecayImpact[];
  impactCounts: Record<ImpactKind, number>;
};

const RUNG_TONE: Record<string, string> = {
  stale: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  silent: "bg-red-500/15 text-red-400 border-red-500/30",
};

const IMPACT_TONE: Record<ImpactKind, string> = {
  blocked: "border-red-500/30 bg-red-500/10 text-red-400",
  alert: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  recovery: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  action: "border-border bg-background/40 text-muted-foreground",
};

const IMPACT_LABEL: Record<ImpactKind, string> = {
  blocked: "blocked",
  alert: "alerts",
  recovery: "recovery",
  action: "other",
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
  const [open, setOpen] = useState<Set<string>>(() => new Set());

  const toggle = useCallback((id: string) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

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

  const entries = (audit.data?.entries ?? []) as AuditRow[];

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

              {/* Impact: what the system did while the device sat in this state. */}
              <div className="mt-1 rounded-lg border border-border/60 bg-background/30 p-2.5">
                {e.impacts.length === 0 ? (
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Link2 className="h-3 w-3" /> No system actions recorded in this transition window
                  </p>
                ) : (
                  <>
                    <button
                      onClick={() => toggle(e.eventId)}
                      className="flex w-full items-center justify-between gap-2 text-left"
                    >
                      <span className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <Link2 className="h-3 w-3 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          {e.impacts.length} impacted action{e.impacts.length === 1 ? "" : "s"}
                        </span>
                        {(Object.keys(e.impactCounts) as ImpactKind[])
                          .filter((k) => e.impactCounts[k] > 0)
                          .map((k) => (
                            <span
                              key={k}
                              className={`rounded-full border px-2 py-0.5 ${IMPACT_TONE[k]}`}
                            >
                              {e.impactCounts[k]} {IMPACT_LABEL[k]}
                            </span>
                          ))}
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${
                          open.has(e.eventId) ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {open.has(e.eventId) && (
                      <ul className="mt-2 space-y-1.5 border-t border-border/50 pt-2">
                        {e.impacts.map((i) => (
                          <li key={i.eventId} className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-mono text-[11px]">{i.name}</p>
                              {i.summary && (
                                <p className="truncate text-[11px] text-muted-foreground">{i.summary}</p>
                              )}
                            </div>
                            <span className="shrink-0 text-[11px] text-muted-foreground">
                              +{formatAge(i.offsetSeconds)} · {stamp(i.occurredAt)}
                            </span>
                          </li>
                        ))}
                        <li className="pt-1">
                          <Link
                            to="/more/device-events"
                            className="text-[11px] text-primary hover:underline"
                          >
                            Open the device events console →
                          </Link>
                        </li>
                      </ul>
                    )}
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
