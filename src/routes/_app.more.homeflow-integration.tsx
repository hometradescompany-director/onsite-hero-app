// Atlas ↔ HomeFlow webhook bridge — integration health surface.
// Read-only inspection plus an authorised replay of an existing delivery.
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc/HtcCard";
import { Button } from "@/components/ui/button";
import {
  getHomeflowIntegrationHealth,
  replayHomeflowDelivery,
} from "@/modules/integration/homeflow/health.functions";
import { DeliveryMetricsPanel } from "@/components/homeflow/DeliveryMetricsPanel";

export const Route = createFileRoute("/_app/more/homeflow-integration")({
  component: IntegrationHealthConsole,
  head: () => ({
    meta: [
      { title: "HomeFlow webhook bridge — Atlas integration health" },
      {
        name: "description",
        content:
          "Inbound and outbound delivery health for the Atlas ↔ HomeFlow webhook bridge: configuration state, queue counts, last error category and authorised replay.",
      },
      { property: "og:title", content: "HomeFlow webhook bridge — Atlas integration health" },
      {
        property: "og:description",
        content: "Configuration, delivery counts, correlation drill-down and authorised replay for the Atlas ↔ HomeFlow bridge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Chip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] ${
        ok ? "border-primary/40 text-primary" : "border-border text-muted-foreground"
      }`}
    >
      {label}: {ok ? "configured" : "not configured"}
    </span>
  );
}

function IntegrationHealthConsole() {
  const fetchHealth = useServerFn(getHomeflowIntegrationHealth);
  const replay = useServerFn(replayHomeflowDelivery);
  const queryClient = useQueryClient();
  const [note, setNote] = useState<string | null>(null);

  const health = useQuery({
    queryKey: ["homeflow-integration-health"],
    queryFn: () => fetchHealth(),
    retry: false,
  });

  const replayMutation = useMutation({
    mutationFn: (outboxId: string) => replay({ data: { outboxId } }),
    onSuccess: (summary) => {
      setNote(`Replay complete — delivered ${summary.delivered}, retrying ${summary.retrying}.`);
      void queryClient.invalidateQueries({ queryKey: ["homeflow-integration-health"] });
    },
    onError: () => setNote("Replay refused. Admin standing is required."),
  });

  return (
    <div className="px-3 pb-8">
      <PageHeader
        title="HomeFlow webhook bridge"
        subtitle="atlas-homeflow-integration/v1 · signed both directions · durable outbox"
      />

      <HtcCard variant="quiet" className="mb-3 p-3 text-[11px]">
        <Link to="/more/homeflow-integration-registry" className="font-semibold text-primary underline">
          Open the Webhook Registry
        </Link>{" "}
        <span className="text-muted-foreground">
          — filter, sort and page canonical receipts, trace delivery lineage, and run bounded bulk replay.
        </span>
      </HtcCard>

      {health.isLoading && (
        <HtcCard variant="quiet" className="p-3 text-[11px] text-muted-foreground">Reading integration health…</HtcCard>
      )}
      {health.isError && (
        <HtcCard variant="quiet" className="p-3 text-[11px] text-muted-foreground">
          Integration health is visible to administrators only.
        </HtcCard>
      )}

      {health.data && (
        <div className="space-y-3">
          <HtcCard variant="quiet" className="p-3">
            <div className="mb-2 text-[11px] font-semibold">Configuration</div>
            <div className="flex flex-wrap gap-1.5">
              <Chip label="Receiver endpoint" ok={health.data.config.endpointConfigured} />
              <Chip label="Inbound secret" ok={health.data.config.inboundSecretConfigured} />
              <Chip label="Outbound secret" ok={health.data.config.outboundSecretConfigured} />
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
              Endpoint host {health.data.config.endpointHost ?? "—"} via{" "}
              {health.data.config.endpointVariable ?? "no variable"} · replay tolerance{" "}
              {health.data.config.replayToleranceSeconds}s · schema {health.data.contract}. Secret values are
              never read, returned or logged here.
            </p>
          </HtcCard>

          <HtcCard variant="quiet" className="p-3">
            <div className="mb-2 text-[11px] font-semibold">Delivery state</div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              {Object.entries(health.data.counts).map(([key, value]) => (
                <div key={key} className="rounded-md border border-border/60 p-2">
                  <div className="text-muted-foreground">{key.replace("_", " ")}</div>
                  <div className="text-sm font-semibold">{value as number}</div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              Last inbound {health.data.lastInboundAt ?? "—"} · last outbound delivery{" "}
              {health.data.lastOutboundDeliveredAt ?? "—"} · last error category{" "}
              {health.data.lastErrorCategory ?? "none"}
            </p>
          </HtcCard>

          <DeliveryMetricsPanel />

          <HtcCard variant="quiet" className="p-3">
            <div className="mb-2 text-[11px] font-semibold">Failure thresholds</div>
            <p className="mb-2 text-[10px] text-muted-foreground">
              Rolling {health.data.failureThresholds?.config?.windowMinutes ?? 60}-minute window. Crossing a threshold
              raises one SyncAlert per code per window; the alert carries counts only, never payload or credentials.
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-md border border-border/60 p-2">
                <div className="text-muted-foreground">dead-lettered in window</div>
                <div className="text-sm font-semibold">
                  {health.data.failureThresholds?.counts?.deadLettered ?? 0} /{" "}
                  {health.data.failureThresholds?.config?.deadLetterThreshold ?? "—"}
                </div>
              </div>
              <div className="rounded-md border border-border/60 p-2">
                <div className="text-muted-foreground">blocked in window</div>
                <div className="text-sm font-semibold">
                  {health.data.failureThresholds?.counts?.blocked ?? 0} /{" "}
                  {health.data.failureThresholds?.config?.blockedThreshold ?? "—"}
                </div>
              </div>
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">
              {(health.data.failureThresholds?.triggered ?? []).length > 0
                ? `Threshold exceeded: ${(health.data.failureThresholds?.triggered ?? [])
                    .map((t: any) => `${t.code} (${t.count}/${t.threshold})`)
                    .join(", ")}`
                : "Within thresholds."}{" "}
              Alert target {health.data.failureThresholds?.alertTargetConfigured ? "configured" : "not configured"} ·
              thresholds {health.data.failureThresholds?.config?.configured ? "configured" : "default"} · top error{" "}
              {health.data.failureThresholds?.counts?.topErrorCategory ?? "none"}
            </p>
          </HtcCard>



          <HtcCard variant="quiet" className="p-3">
            <div className="mb-2 text-[11px] font-semibold">Tenant registry</div>
            <p className="mb-2 text-[10px] text-muted-foreground">
              Deny-by-default. An inbound event is accepted only when its tenant, purpose and required observation
              capability are all registered here.
            </p>
            <ul className="space-y-1.5">
              {(health.data.tenantRegistry?.tenants ?? []).map((tenant: any) => (
                <li key={tenant.tenant_ref} className="rounded-md border border-border/60 p-2 text-[10px]">
                  <div className="font-medium">
                    {tenant.tenant_ref} · {tenant.enabled ? "enabled" : "disabled"}
                  </div>
                  <div className="text-muted-foreground">
                    purposes {tenant.purposes.join(", ") || "—"} · capabilities {tenant.capabilities.join(", ") || "—"}
                  </div>
                </li>
              ))}
              {(health.data.tenantRegistry?.tenants ?? []).length === 0 && (
                <li className="text-[10px] text-muted-foreground">
                  {health.data.tenantRegistry?.configured
                    ? "Registry configured but unreadable — inbound events are refused."
                    : "No tenant registered — all inbound HomeFlow events are refused."}
                </li>
              )}
            </ul>
          </HtcCard>

          <HtcCard variant="quiet" className="p-3">
            <div className="mb-2 text-[11px] font-semibold">Dead-letter &amp; failed deliveries</div>
            <ul className="space-y-1.5">
              {(health.data.deadLetters ?? []).map((row: any) => (
                <li key={row.id} className="rounded-md border border-border/60 p-2 text-[10px]">
                  <div className="font-medium">
                    {row.eventType} · {row.status}
                  </div>
                  <div className="text-muted-foreground">
                    classification {row.retryClassification} · attempts {row.attemptCount}/{row.maxAttempts} (
                    {row.attemptsRemaining} left) · next attempt {row.nextAttemptAt ?? "none scheduled"} · retry-after{" "}
                    {row.retryAfterSeconds === null ? "—" : `${row.retryAfterSeconds}s`}
                  </div>
                  <div className="text-muted-foreground">
                    status {row.lastStatusCode ?? "—"} · category {row.lastErrorCategory ?? "—"} ·{" "}
                    {row.diagnostic ?? "no diagnostic recorded"}
                  </div>
                  {row.replayable && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-1.5 h-7 text-[10px]"
                      disabled={replayMutation.isPending}
                      onClick={() => replayMutation.mutate(row.id)}
                    >
                      Replay without minting a new event
                    </Button>
                  )}
                </li>
              ))}
              {(health.data.deadLetters ?? []).length === 0 && (
                <li className="text-[10px] text-muted-foreground">No failed or dead-lettered deliveries.</li>
              )}
            </ul>
          </HtcCard>

          <HtcCard variant="quiet" className="p-3">
            <div className="mb-2 text-[11px] font-semibold">Outbound ledger</div>
            {note && <p className="mb-2 text-[10px] text-primary">{note}</p>}
            <ul className="space-y-1.5">
              {(health.data.recentOutbound as any[]).slice(0, 12).map((row) => (
                <li key={row.id} className="rounded-md border border-border/60 p-2 text-[10px]">
                  <div className="font-medium">{row.event_type}</div>
                  <div className="text-muted-foreground">
                    {row.status} · attempts {row.attempt_count} · correlation {String(row.correlation_id).slice(0, 8)} ·
                    causation {row.causation_id ? String(row.causation_id).slice(0, 8) : "unknown"}
                  </div>
                  {(row.status === "failed" || row.status === "dead_letter") && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-1.5 h-7 text-[10px]"
                      disabled={replayMutation.isPending}
                      onClick={() => replayMutation.mutate(row.id)}
                    >
                      Replay this delivery
                    </Button>
                  )}
                </li>
              ))}
              {(health.data.recentOutbound as any[]).length === 0 && (
                <li className="text-[10px] text-muted-foreground">No outbound deliveries recorded yet.</li>
              )}
            </ul>
          </HtcCard>

          <HtcCard variant="quiet" className="p-3">
            <div className="mb-2 text-[11px] font-semibold">Inbound ledger</div>
            <ul className="space-y-1.5">
              {(health.data.recentInbound as any[]).map((row) => (
                <li key={row.id} className="rounded-md border border-border/60 p-2 text-[10px]">
                  <div className="font-medium">{row.event_type}</div>
                  <div className="text-muted-foreground">
                    {row.processing_state} · {row.received_at} · correlation{" "}
                    {String(row.correlation_id).slice(0, 8)}
                  </div>
                </li>
              ))}
              {(health.data.recentInbound as any[]).length === 0 && (
                <li className="text-[10px] text-muted-foreground">No inbound events received yet.</li>
              )}
            </ul>
          </HtcCard>
        </div>
      )}
    </div>
  );
}
