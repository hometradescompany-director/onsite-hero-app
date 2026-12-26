// Component handoff receipts — derived, pure, non-mutating.
//
// Atlas already accepts, deduplicates and acknowledges consumer events at
// /api/public/v1/events. This projection makes those acknowledgements visible
// under the federation identity they belong to. A gateway client slug is bound
// to a software identity ONLY by exact equality with a declared softwareId;
// nicknames, display names and prefixes never bind. Unbound traffic stays
// visible and typed as unbound — it is never silently attributed.
//
// Only receipt metadata is projected. Event bodies never leave the spine.

import type { ProductFederationDeclaration } from "@/contracts/product-federation/v0";

export interface SpineEventRow {
  id: string;
  name: string;
  cell_kind: string | null;
  cell_id: string | null;
  occurred_at: string;
  created_at: string | null;
  payload: unknown;
}

export interface ReceiptRecord {
  atlasEventId: string;
  eventName: string;
  contract: string;
  sourceEventId: string;
  subjectRef: string | null;
  occurredAt: string;
  recordedAt: string | null;
}

export type ComponentIdentity =
  | { kind: "bound"; softwareId: string; displayName: string }
  | { kind: "unbound"; clientSlug: string };

export type ReceiptStanding = "receipt_recorded" | "no_receipt_recorded" | "anomalous";

export interface ComponentReceiptSummary {
  identity: ComponentIdentity;
  /** Gateway client slug when traffic exists; null for a declared-but-silent component. */
  clientSlug: string | null;
  standing: ReceiptStanding;
  acceptedCount: number;
  latestOccurredAt: string | null;
  receipts: ReceiptRecord[];
  anomalies: string[];
}

export interface ComponentReceiptLedger {
  components: ComponentReceiptSummary[];
  rejectedRows: { id: string; reason: string }[];
  noClaims: readonly string[];
}

export const RECEIPT_NO_CLAIMS = [
  "A receipt proves Atlas accepted one event envelope; it does not prove the sender's runtime, deployment or authority.",
  "Silence is typed as 'no receipt recorded', never as failure or absence of the component.",
  "Client slugs bind to an identity by exact softwareId match only.",
] as const;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function toReceipt(row: SpineEventRow): ReceiptRecord | string {
  if (!isRecord(row.payload)) return "payload is not an object";
  const p = row.payload;
  if (typeof p.contract !== "string" || !p.contract) return "payload.contract missing";
  if (typeof p.source_event_id !== "string" || !p.source_event_id)
    return "payload.source_event_id missing";
  if (Number.isNaN(Date.parse(row.occurred_at))) return "occurred_at is not a timestamp";
  return {
    atlasEventId: row.id,
    eventName: row.name,
    contract: p.contract,
    sourceEventId: p.source_event_id.toLowerCase(),
    subjectRef: typeof p.subject_ref === "string" ? p.subject_ref : null,
    occurredAt: row.occurred_at,
    recordedAt: row.created_at,
  };
}

/** Federation components that declare outbound event handoff are expected to be able to produce receipts. */
export function expectedReceiptComponents(
  registry: readonly ProductFederationDeclaration[],
): ProductFederationDeclaration[] {
  return registry.filter(
    (d) =>
      d.eventHandoff.contracts.length > 0 &&
      ["outbound", "bidirectional"].includes(d.eventHandoff.direction),
  );
}

export function projectComponentReceipts(
  rows: readonly SpineEventRow[],
  registry: readonly ProductFederationDeclaration[],
  perComponentLimit = 5,
): ComponentReceiptLedger {
  const byId = new Map(registry.map((d) => [d.softwareId, d]));
  const rejectedRows: ComponentReceiptLedger["rejectedRows"] = [];
  const grouped = new Map<string, ReceiptRecord[]>();

  for (const row of rows) {
    // Only gateway-ingested consumer events are receipts; internal spine events are not.
    if (row.cell_kind !== "gateway_client" || !row.cell_id) continue;
    // Gateway administrative events carry no contract field and are not receipts.
    if (!isRecord(row.payload) || row.payload.contract === undefined) continue;
    const receipt = toReceipt(row);
    if (typeof receipt === "string") {
      rejectedRows.push({ id: row.id, reason: receipt });
      continue;
    }
    const list = grouped.get(row.cell_id) ?? [];
    list.push(receipt);
    grouped.set(row.cell_id, list);
  }

  const summarize = (
    clientSlug: string | null,
    all: ReceiptRecord[],
    identity: ComponentIdentity,
  ): ComponentReceiptSummary => {
    const sorted = [...all].sort(
      (a, b) =>
        Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
        (a.atlasEventId < b.atlasEventId ? -1 : 1),
    );
    const anomalies: string[] = [];
    const seen = new Map<string, number>();
    for (const r of sorted) seen.set(r.sourceEventId, (seen.get(r.sourceEventId) ?? 0) + 1);
    for (const [id, n] of seen) {
      if (n > 1)
        anomalies.push(
          `source event ${id} recorded ${n} times; deduplication should have prevented this`,
        );
    }
    return {
      identity,
      clientSlug,
      standing:
        anomalies.length > 0
          ? "anomalous"
          : sorted.length > 0
            ? "receipt_recorded"
            : "no_receipt_recorded",
      acceptedCount: sorted.length,
      latestOccurredAt: sorted[0]?.occurredAt ?? null,
      receipts: sorted.slice(0, perComponentLimit),
      anomalies,
    };
  };

  const components: ComponentReceiptSummary[] = [];
  for (const [slug, list] of [...grouped].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const decl = byId.get(slug);
    components.push(
      summarize(
        slug,
        list,
        decl
          ? { kind: "bound", softwareId: decl.softwareId, displayName: decl.displayName }
          : { kind: "unbound", clientSlug: slug },
      ),
    );
  }
  const present = new Set(grouped.keys());
  for (const decl of expectedReceiptComponents(registry)) {
    if (present.has(decl.softwareId)) continue;
    components.push(
      summarize(null, [], {
        kind: "bound",
        softwareId: decl.softwareId,
        displayName: decl.displayName,
      }),
    );
  }

  return { components, rejectedRows, noClaims: RECEIPT_NO_CLAIMS };
}
