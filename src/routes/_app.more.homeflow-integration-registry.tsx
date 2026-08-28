// Webhook Registry — inspectable projection over the canonical integration
// tables. Canonical evidence remains in integration_inbound_events /
// integration_outbox / integration_outbox_attempts; this route never writes to
// the inbound receipt table.
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc/HtcCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  bulkReplayHomeflowDeliveries,
  getWebhookReceiptLineage,
  listWebhookReceipts,
} from "@/modules/integration/homeflow/registry.functions";
import { SORTABLE_COLUMNS, VERIFICATION_OUTCOMES } from "@/modules/integration/homeflow/registry";

export const Route = createFileRoute("/_app/more/homeflow-integration-registry")({
  component: WebhookRegistry,
  head: () => ({
    meta: [
      { title: "Webhook Registry — Atlas integration receipts" },
      {
        name: "description",
        content:
          "Server-side filtering, sorting and pagination over canonical Atlas webhook receipts, with lineage into outbound deliveries and bounded bulk replay.",
      },
      { property: "og:title", content: "Webhook Registry — Atlas integration receipts" },
      {
        property: "og:description",
        content: "Inspect canonical inbound webhook receipts, delivery lineage and bounded bulk replay in Atlas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const FILTERS = [
  ["eventId", "Event ID"],
  ["deliveryId", "Delivery ID"],
  ["eventType", "Event type"],
  ["correlationId", "Correlation ID"],
  ["tenantRef", "Tenant ref"],
  ["processingState", "Processing state"],
  ["payloadHash", "Payload hash"],
] as const;

function Absent({ label = "unknown" }: { label?: string }) {
  return <span className="text-muted-foreground/70 italic">{label}</span>;
}

function WebhookRegistry() {
  const list = useServerFn(listWebhookReceipts);
  const lineageFn = useServerFn(getWebhookReceiptLineage);
  const bulk = useServerFn(bulkReplayHomeflowDeliveries);

  const [draft, setDraft] = useState<Record<string, string>>({});
  const [applied, setApplied] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<string>("received_at");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);
  const [outcome, setOutcome] = useState<string>("");
  const [openCorrelation, setOpenCorrelation] = useState<string | null>(null);
  const [replayIds, setReplayIds] = useState<string>("");
  const [note, setNote] = useState<string | null>(null);

  const params = useMemo(
    () => ({ ...applied, sort, direction, page, verificationOutcome: outcome || undefined }),
    [applied, sort, direction, page, outcome],
  );

  const receipts = useQuery({
    queryKey: ["webhook-registry", params],
    queryFn: () => list({ data: params }),
    retry: false,
  });

  const lineage = useQuery({
    queryKey: ["webhook-registry-lineage", openCorrelation],
    queryFn: () => lineageFn({ data: { correlationId: openCorrelation! } }),
    enabled: Boolean(openCorrelation),
    retry: false,
  });

  const replay = useMutation({
    mutationFn: (input: { outboxIds: string[]; dryRun: boolean }) => bulk({ data: input }),
    onSuccess: (r) =>
      setNote(
        `${r.mode === "dry_run" ? "Dry run" : "Queued"} — eligible ${r.plan.counts.eligible}, blocked ${r.plan.counts.blocked}, already satisfied ${r.plan.counts.already_satisfied}, rate limited ${r.plan.counts.rate_limited}. ${r.note}`,
      ),
    onError: () => setNote("Refused. Admin standing is required."),
  });

  const ids = replayIds
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="px-3 pb-10">
      <PageHeader
        title="Webhook Registry"
        subtitle="Projection over integration_inbound_events · outbox · attempts — canonical evidence is never rewritten here"
        back="/more/homeflow-integration"
      />

      <HtcCard variant="quiet" className="mb-3 p-3 text-[11px] text-muted-foreground">
        Source of truth: <code>integration_inbound_events</code> (receipts),{" "}
        <code>integration_outbox</code> (delivery/replay work), <code>integration_outbox_attempts</code> (attempts).
        This registry reads and schedules; it does not store a second copy.{" "}
        <Link to="/more/homeflow-integration" className="text-primary underline">
          Integration health
        </Link>
      </HtcCard>

      <HtcCard variant="glass" className="mb-3 p-3">
        <div className="grid gap-2 sm:grid-cols-3">
          {FILTERS.map(([key, label]) => (
            <label key={key} className="text-[10px] font-semibold uppercase text-muted-foreground">
              {label}
              <Input
                className="mt-1 h-8 text-[12px]"
                value={draft[key] ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
              />
            </label>
          ))}
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">
            Verification outcome
            <select
              className="mt-1 h-8 w-full rounded-md border border-border bg-background px-2 text-[12px]"
              value={outcome}
              onChange={(e) => {
                setOutcome(e.target.value);
                setPage(0);
              }}
            >
              <option value="">any</option>
              {VERIFICATION_OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              setPage(0);
              setApplied(Object.fromEntries(Object.entries(draft).filter(([, v]) => v.trim())));
            }}
          >
            Apply filters
          </Button>
          <select
            className="h-8 rounded-md border border-border bg-background px-2 text-[12px]"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            {SORTABLE_COLUMNS.map((c) => (
              <option key={c} value={c}>
                sort: {c}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" onClick={() => setDirection((d) => (d === "asc" ? "desc" : "asc"))}>
            {direction}
          </Button>
        </div>
      </HtcCard>

      {receipts.isError && (
        <HtcCard variant="quiet" className="p-3 text-[11px] text-destructive">
          Registry refused. Admin standing is required.
        </HtcCard>
      )}

      {receipts.data?.unavailableFilters.length ? (
        <HtcCard variant="quiet" className="mb-3 p-3 text-[11px] text-muted-foreground">
          {receipts.data.unavailableFilters.map((f) => (
            <div key={f.filter}>
              <strong>{f.filter}</strong>: {f.reason}
            </div>
          ))}
        </HtcCard>
      ) : null}

      <HtcCard variant="glass" className="overflow-x-auto p-0">
        <table className="w-full text-left text-[11px]">
          <thead className="border-b border-border/60 text-[10px] uppercase text-muted-foreground">
            <tr>
              {["received", "event type", "event id", "delivery id", "ver", "tenant", "state", "verification", "hash"].map(
                (h) => (
                  <th key={h} className="px-2 py-2 font-semibold">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {(receipts.data?.rows ?? []).map((row) => (
              <tr
                key={row.id}
                className="cursor-pointer border-b border-border/30 hover:bg-muted/40"
                onClick={() => setOpenCorrelation(row.correlation_id)}
              >
                <td className="px-2 py-1.5">{new Date(row.received_at).toISOString()}</td>
                <td className="px-2 py-1.5">{row.event_type}</td>
                <td className="px-2 py-1.5 font-mono">{row.event_id.slice(0, 8)}</td>
                <td className="px-2 py-1.5 font-mono">{row.delivery_id.slice(0, 12)}</td>
                <td className="px-2 py-1.5">{row.event_version}</td>
                <td className="px-2 py-1.5">{row.tenant_ref ?? <Absent label="tenant unknown" />}</td>
                <td className="px-2 py-1.5">{row.processing_state}</td>
                <td className="px-2 py-1.5">{row.verification_outcome}</td>
                <td className="px-2 py-1.5">
                  <Absent label="not recorded" />
                </td>
              </tr>
            ))}
            {!receipts.isLoading && !(receipts.data?.rows ?? []).length && (
              <tr>
                <td colSpan={9} className="px-2 py-4 text-center text-muted-foreground">
                  No receipts match this query.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </HtcCard>

      <div className="mt-2 flex items-center gap-2 text-[11px]">
        <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
          Previous
        </Button>
        <span className="text-muted-foreground">page {page + 1}</span>
        <Button size="sm" variant="outline" disabled={!receipts.data?.hasMore} onClick={() => setPage((p) => p + 1)}>
          Next
        </Button>
      </div>

      {openCorrelation && (
        <HtcCard variant="glass" className="mt-4 p-3 text-[11px]">
          <div className="mb-2 flex items-center justify-between">
            <strong>Lineage · correlation {openCorrelation.slice(0, 8)}</strong>
            <Button size="sm" variant="ghost" onClick={() => setOpenCorrelation(null)}>
              Close
            </Button>
          </div>
          {lineage.isLoading && <p className="text-muted-foreground">Reading canonical lineage…</p>}
          {(lineage.data?.outbox ?? []).map((o: any) => (
            <div key={o.id} className="border-t border-border/40 py-1.5">
              <div className="font-mono">{o.id.slice(0, 8)} · {o.event_type} · {o.status} · attempts {o.attempt_count}/{o.max_attempts}</div>
              {(lineage.data?.attempts ?? [])
                .filter((a: any) => a.outbox_id === o.id)
                .map((a: any) => (
                  <div key={a.id} className="pl-4 text-muted-foreground">
                    #{a.attempt_number} {a.outcome} {a.status_code ?? "—"} · {a.triggered_by}
                  </div>
                ))}
            </div>
          ))}
          {!lineage.isLoading && !(lineage.data?.outbox ?? []).length && (
            <p className="text-muted-foreground">No outbound work is linked to this correlation yet.</p>
          )}
        </HtcCard>
      )}

      <HtcCard variant="glass" className="mt-4 p-3">
        <strong className="text-[12px]">Bulk replay</strong>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Outbox IDs, comma or newline separated. Dry run mutates nothing. Confirmed queueing is idempotent per
          operator, set and minute, and bounded to 50 globally / 20 per tenant per request.
        </p>
        <textarea
          className="mt-2 h-20 w-full rounded-md border border-border bg-background p-2 font-mono text-[11px]"
          value={replayIds}
          onChange={(e) => setReplayIds(e.target.value)}
        />
        <div className="mt-2 flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={!ids.length || replay.isPending}
            onClick={() => replay.mutate({ outboxIds: ids, dryRun: true })}
          >
            Dry run
          </Button>
          <Button
            size="sm"
            disabled={!ids.length || replay.isPending}
            onClick={() => replay.mutate({ outboxIds: ids, dryRun: false })}
          >
            Queue replay
          </Button>
        </div>
        {note && <p className="mt-2 text-[11px] text-muted-foreground">{note}</p>}
      </HtcCard>
    </div>
  );
}
