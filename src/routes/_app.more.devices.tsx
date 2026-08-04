// Devices Console — the human projection of the Devices registry.
//
// KERNEL.md §7: trust = capability validity + heartbeat freshness + human
// approval. This surface is the first consumer of `device.seen`.
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader, LivePulse } from "@/components/htc";
import { Radio, ShieldCheck, ShieldOff, AlertTriangle, Cpu } from "lucide-react";
import { toast } from "sonner";
import {
  listDevices, trustDevice, revokeDevice, sweepDeviceLiveness,
  deriveTrust, summariseFleet, formatAge,
  type DeviceRow, type Liveness, type TrustStanding,
} from "@/modules/devices";
import { DEFAULT_POLICIES, listLivenessPolicies, type LivenessPolicyMap } from "@/modules/devices";
import { DecayAuditLog } from "@/modules/devices/components/DecayAuditLog";
import { LivenessThresholdSettings } from "@/modules/devices/components/LivenessThresholdSettings";
import { DeviceAlertRules } from "@/modules/devices/components/DeviceAlertRules";


export const Route = createFileRoute("/_app/more/devices")({
  component: DevicesConsole,
  head: () => ({
    meta: [
      { title: "Devices Console — Atlas Hub" },
      { name: "description", content: "Heartbeat freshness, capability validity and human approval for every device on the Atlas event spine." },
      { property: "og:title", content: "Devices Console — Atlas Hub" },
      { property: "og:description", content: "Live heartbeat and trust standing for every registered device." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const LIVENESS_TONE: Record<Liveness, string> = {
  live: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  idle: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  stale: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  silent: "bg-red-500/15 text-red-400 border-red-500/30",
  never_seen: "bg-muted text-muted-foreground border-border",
};

const STANDING_TONE: Record<TrustStanding, string> = {
  trusted: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  provisional: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  degraded: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  untrusted: "bg-red-500/15 text-red-400 border-red-500/30",
};

const LIVENESS_LABEL: Record<Liveness, string> = {
  live: "Live", idle: "Idle", stale: "Stale", silent: "Silent", never_seen: "Never seen",
};

const FILTERS: (Liveness | "all")[] = ["all", "live", "idle", "stale", "silent", "never_seen"];

function DevicesConsole() {
  const fetchDevices = useServerFn(listDevices);
  const doTrust = useServerFn(trustDevice);
  const doRevoke = useServerFn(revokeDevice);
  const sweep = useServerFn(sweepDeviceLiveness);
  const fetchPolicies = useServerFn(listLivenessPolicies);
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Liveness | "all">("all");

  const devices = useQuery({
    queryKey: ["devices"],
    queryFn: () => fetchDevices(),
    // The heartbeat is only meaningful if the projection keeps re-deriving it.
    refetchInterval: 30_000,
    staleTime: 10_000,
  });

  // Announcing decay is a side effect of observing it: each sweep emits
  // device.stale / device.silent once per device per heartbeat, then stays
  // quiet (dedup keys) until the device speaks again.
  useQuery({
    queryKey: ["devices.liveness.sweep"],
    queryFn: () => sweep(),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });


  const policyQuery = useQuery({
    queryKey: ["devices.liveness.policies"],
    queryFn: () => fetchPolicies(),
    staleTime: 60_000,
  });
  const policies = (policyQuery.data?.policies ?? DEFAULT_POLICIES) as LivenessPolicyMap;

  const rows = useMemo(() => (devices.data?.rows ?? []) as DeviceRow[], [devices.data]);
  const now = new Date();
  const fleet = useMemo(() => summariseFleet(rows, new Date(), policies), [rows, policies]);

  const readings = useMemo(
    () => rows.map((row) => ({ row, trust: deriveTrust(row, now, policies) }))
      .sort((a, b) => (b.trust.ageSeconds ?? Infinity) - (a.trust.ageSeconds ?? Infinity)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, policies],
  );

  const visible = filter === "all" ? readings : readings.filter((r) => r.trust.liveness === filter);

  const mutate = useMutation({
    mutationFn: async (input: { id: string; action: "trust" | "untrust" | "revoke" }) => {
      if (input.action === "revoke") return doRevoke({ data: { id: input.id, reason: "Revoked from Devices Console" } });
      return doTrust({ data: { id: input.id, trust: input.action === "trust" } });
    },
    onSuccess: () => {
      toast.success("Device updated");
      qc.invalidateQueries({ queryKey: ["devices"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="pb-16">
      <PageHeader
        title="Devices Console"
        subtitle="Heartbeat freshness · capability · human approval"
        back="/more"
        right={<LivePulse />}
      />

      <div className="grid grid-cols-2 gap-3 px-4 lg:grid-cols-4">
        <MetricCard label="Devices" value={String(fleet.total)} icon={Cpu} />
        <MetricCard label="Live" value={String(fleet.byLiveness.live)} icon={Radio} />
        <MetricCard label="Trusted" value={String(fleet.byStanding.trusted)} icon={ShieldCheck} />
        <MetricCard label="Needs attention" value={String(fleet.needingAttention)} icon={AlertTriangle} />
      </div>

      <div className="px-4 pt-6">
        <SectionHeader
          eyebrow="Derived from the last device.seen event"
          title="Fleet"
          live
        />
      </div>

      <div className="flex flex-wrap gap-2 px-4 pb-3">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3 py-1 text-xs transition ${
              filter === f
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-border bg-background/40 text-muted-foreground hover:text-foreground"
            }`}
          >
            {f === "all" ? "All" : LIVENESS_LABEL[f]}
          </button>
        ))}
      </div>

      <div className="space-y-3 px-4">
        {devices.isLoading && (
          <HtcCard><p className="p-4 text-sm text-muted-foreground">Reading the heartbeat…</p></HtcCard>
        )}

        {!devices.isLoading && visible.length === 0 && (
          <HtcCard>
            <div className="p-6 text-center">
              <Radio className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {rows.length === 0
                  ? "No devices registered yet. The console will come alive the moment one emits device.seen."
                  : "No devices at this freshness level."}
              </p>
            </div>
          </HtcCard>
        )}

        {visible.map(({ row, trust }) => (
          <HtcCard key={row.id}>
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{row.name ?? row.device_id}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {row.device_id}{row.kind ? ` · ${row.kind}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] ${LIVENESS_TONE[trust.liveness]}`}>
                    {LIVENESS_LABEL[trust.liveness]}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] ${STANDING_TONE[trust.standing]}`}>
                    {trust.standing}
                  </span>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">{trust.reason}</p>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span>Last seen {formatAge(trust.ageSeconds)}</span>
                <span>Expected every {Math.round(trust.expectedIntervalSeconds / 60)}m</span>
                <span>{row.capabilities.length} capabilit{row.capabilities.length === 1 ? "y" : "ies"}</span>
                <span>Writes {trust.acceptsWrites ? "accepted" : "held"}</span>
              </div>

              {row.status !== "revoked" && (
                <div className="flex gap-2">
                  <button
                    disabled={mutate.isPending}
                    onClick={() => mutate.mutate({ id: row.id, action: row.status === "trusted" ? "untrust" : "trust" })}
                    className="flex items-center gap-1.5 rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {row.status === "trusted" ? "Withdraw approval" : "Approve"}
                  </button>
                  <button
                    disabled={mutate.isPending}
                    onClick={() => mutate.mutate({ id: row.id, action: "revoke" })}
                    className="flex items-center gap-1.5 rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs text-red-400 transition hover:border-red-500/40 disabled:opacity-50"
                  >
                    <ShieldOff className="h-3.5 w-3.5" />
                    Revoke
                  </button>
                </div>
              )}
            </div>
          </HtcCard>
        ))}
      </div>

      <LivenessThresholdSettings />

      <DeviceAlertRules />


      <DecayAuditLog />
    </div>
  );
}
