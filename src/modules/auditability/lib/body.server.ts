// Recursive Auditability — storage reads. Composes existing sources only.
import { standing } from "../types";
import { standingForEvent } from "./event-standing";
import type {
  AuditEdgeEntry,
  AuditEventEntry,
  AuditProvenanceEntry,
} from "../types";

interface Db {
  from: (t: string) => any;
}

export interface ReadInput {
  kind: string;
  id: string;
  /** Event name prefixes that belong to this body, e.g. ["device."]. */
  prefixes: string[];
  limit: number;
}

export async function readEventTimeline(
  db: Db,
  input: ReadInput,
): Promise<AuditEventEntry[]> {
  let q = db
    .from("system_events")
    .select("id, name, pillar, occurred_at, actor_user_id, cell_kind, cell_id, payload")
    .order("occurred_at", { ascending: false })
    .limit(input.limit);

  if (input.id && input.kind) {
    q = q.eq("cell_kind", input.kind).eq("cell_id", input.id);
  } else if (input.prefixes.length > 0) {
    q = q.or(
      input.prefixes
        .map((p) => `name.like.${p.replace(/[,)]/g, "")}%`)
        .join(","),
    );
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    pillar: r.pillar,
    occurredAt: r.occurred_at,
    actorUserId: r.actor_user_id ?? null,
    standing: standingForEvent(r.payload),
  }));
}

export async function readEdgeTimeline(
  db: Db,
  input: ReadInput,
): Promise<AuditEdgeEntry[]> {
  const [out, inb] = await Promise.all([
    db
      .from("entity_relationships")
      .select("id, relation, to_kind, to_id, created_at")
      .eq("from_kind", input.kind)
      .eq("from_id", input.id)
      .order("created_at", { ascending: false })
      .limit(input.limit),
    db
      .from("entity_relationships")
      .select("id, relation, from_kind, from_id, created_at")
      .eq("to_kind", input.kind)
      .eq("to_id", input.id)
      .order("created_at", { ascending: false })
      .limit(input.limit),
  ]);
  if (out.error) throw out.error;
  if (inb.error) throw inb.error;

  const edges: AuditEdgeEntry[] = [
    ...(out.data ?? []).map((r: any) => ({
      id: r.id,
      relation: r.relation,
      direction: "outbound" as const,
      otherKind: r.to_kind,
      otherId: r.to_id,
      since: r.created_at,
      standing: standing("observed", "entity_relationships", 1),
    })),
    ...(inb.data ?? []).map((r: any) => ({
      id: r.id,
      relation: r.relation,
      direction: "inbound" as const,
      otherKind: r.from_kind,
      otherId: r.from_id,
      since: r.created_at,
      standing: standing("observed", "entity_relationships", 1),
    })),
  ];
  return edges.sort((a, b) => b.since.localeCompare(a.since)).slice(0, input.limit);
}

export async function readProvenance(
  db: Db,
  input: ReadInput,
): Promise<AuditProvenanceEntry[]> {
  const { data, error } = await db
    .from("registry_provenance")
    .select("id, source, source_ref, confidence, captured_at")
    .eq("entity_kind", input.kind)
    .eq("entity_id", input.id)
    .order("captured_at", { ascending: false })
    .limit(input.limit);
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    source: r.source,
    sourceRef: r.source_ref ?? null,
    confidence: r.confidence ?? null,
    capturedAt: r.captured_at,
    standing: standing("observed", `registry_provenance:${r.source}`, r.confidence ?? null),
  }));
}
