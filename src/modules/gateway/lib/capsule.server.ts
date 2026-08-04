// Context capsules — bounded, redacted, provenance-carrying continuity packages.
//
// A capsule is never a database dump. It is the smallest set of facts that
// answers the caller's stated intent, each fact naming its source and confidence.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CapsuleFact, ContextCapsule, Json } from "../types";
import { GatewayRefusal } from "./pipeline.server";

export const MAX_CAPSULE_FACTS = 40;

/** Fields that never leave Atlas, whatever the caller's capability. */
const REDACTED_FIELDS = [
  "email", "phone", "mobile", "portal_token", "public_token", "token",
  "password", "abn", "bank", "account_number", "notes_private",
];

function redact(row: Record<string, unknown>): { data: Record<string, Json>; removed: string[] } {
  const data: Record<string, Json> = {};
  const removed: string[] = [];
  for (const [key, value] of Object.entries(row)) {
    if (REDACTED_FIELDS.some((f) => key.toLowerCase().includes(f))) {
      removed.push(key);
      continue;
    }
    data[key] = value as Json;
  }
  return { data, removed };
}

function fact(
  kind: string,
  id: string | null,
  summary: string,
  occurredAt: string | null,
  source: string,
  confidence: number,
  row: Record<string, unknown>,
): { fact: CapsuleFact; removed: string[] } {
  const { data, removed } = redact(row);
  return {
    fact: { kind, id, summary, occurredAt, source, confidence, data },
    removed,
  };
}

interface BuildInput {
  admin: SupabaseClient;
  subjectKind: string;
  subjectId: string | null;
  intent: string | null;
  limit: number;
}

/**
 * Build a capsule for one subject. Only these kinds are capsule-eligible;
 * doctrine and autobiographical material are structurally absent, not filtered.
 */
export async function buildCapsule(input: BuildInput): Promise<ContextCapsule> {
  const db = input.admin as any;
  const facts: CapsuleFact[] = [];
  const redactions = new Set<string>();

  const push = (built: { fact: CapsuleFact; removed: string[] }) => {
    built.removed.forEach((r) => redactions.add(r));
    facts.push(built.fact);
  };

  switch (input.subjectKind) {
    case "property": {
      if (!input.subjectId) {
        throw new GatewayRefusal({ reason: "subject_id required for property capsules", stage: "input" }, 400);
      }
      const { data: property } = await db
        .from("properties").select("*").eq("id", input.subjectId).maybeSingle();
      if (!property) {
        throw new GatewayRefusal({ reason: "property not found", stage: "subject" }, 404);
      }
      push(fact("property", property.id,
        [property.address_line1, property.suburb, property.state].filter(Boolean).join(", ") || "Property",
        property.created_at ?? null, "registry:properties", 0.95, property));

      const { data: jobs } = await db
        .from("jobs").select("id,title,status,scheduled_start,created_at")
        .eq("property_id", input.subjectId).order("created_at", { ascending: false }).limit(input.limit);
      for (const job of jobs ?? []) {
        push(fact("job", job.id, `${job.title ?? "Job"} — ${job.status}`, job.created_at, "registry:jobs", 0.9, job));
      }

      const { data: maintenance } = await db
        .from("maintenance_records").select("*")
        .eq("property_id", input.subjectId).order("created_at", { ascending: false }).limit(input.limit);
      for (const m of maintenance ?? []) {
        push(fact("maintenance", m.id, m.description ?? "Maintenance record", m.performed_at ?? m.created_at,
          "registry:maintenance_records", 0.85, m));
      }
      break;
    }

    case "customer": {
      if (!input.subjectId) {
        throw new GatewayRefusal({ reason: "subject_id required for customer capsules", stage: "input" }, 400);
      }
      const { data: customer } = await db
        .from("customers").select("*").eq("id", input.subjectId).maybeSingle();
      if (!customer) throw new GatewayRefusal({ reason: "customer not found", stage: "subject" }, 404);
      push(fact("customer", customer.id, customer.name ?? "Customer", customer.created_at,
        "registry:customers", 0.95, customer));

      const { data: quotes } = await db
        .from("quotes").select("id,quote_number,status,total,created_at")
        .eq("customer_id", input.subjectId).order("created_at", { ascending: false }).limit(input.limit);
      for (const q of quotes ?? []) {
        push(fact("quote", q.id, `Quote ${q.quote_number ?? ""} — ${q.status}`, q.created_at,
          "registry:quotes", 0.9, q));
      }
      break;
    }

    case "job": {
      if (!input.subjectId) {
        throw new GatewayRefusal({ reason: "subject_id required for job capsules", stage: "input" }, 400);
      }
      const { data: job } = await db.from("jobs").select("*").eq("id", input.subjectId).maybeSingle();
      if (!job) throw new GatewayRefusal({ reason: "job not found", stage: "subject" }, 404);
      push(fact("job", job.id, `${job.title ?? "Job"} — ${job.status}`, job.created_at, "registry:jobs", 0.95, job));

      const { data: events } = await db
        .from("system_events").select("id,name,payload,occurred_at")
        .eq("cell_id", input.subjectId).order("occurred_at", { ascending: false }).limit(input.limit);
      for (const e of events ?? []) {
        push(fact("event", e.id, e.name, e.occurred_at, "spine:system_events", 1, e));
      }
      break;
    }

    case "continuity": {
      // The broad "what is happening" capsule: the recent spine tail.
      const { data: events } = await db
        .from("system_events").select("id,name,pillar,cell_kind,cell_id,occurred_at")
        .order("occurred_at", { ascending: false }).limit(input.limit);
      for (const e of events ?? []) {
        push(fact("event", e.id, `${e.name} (${e.pillar})`, e.occurred_at, "spine:system_events", 1, e));
      }
      break;
    }

    default:
      throw new GatewayRefusal(
        { reason: `subject kind "${input.subjectKind}" has no capsule builder`, stage: "subject" },
        400,
      );
  }

  const truncated = facts.length > MAX_CAPSULE_FACTS;
  return {
    subjectKind: input.subjectKind,
    subjectId: input.subjectId,
    intent: input.intent,
    generatedAt: new Date().toISOString(),
    truncated,
    facts: facts.slice(0, MAX_CAPSULE_FACTS),
    redactions: Array.from(redactions).sort(),
  };
}

/** Every capsule handed out is recorded — who received what, and when. */
export async function recordCapsule(
  admin: SupabaseClient,
  clientId: string,
  requestId: string,
  capsule: ContextCapsule,
): Promise<void> {
  await (admin as any).from("gateway_capsules").insert({
    request_id: requestId,
    client_id: clientId,
    subject_kind: capsule.subjectKind,
    subject_id: capsule.subjectId,
    intent: capsule.intent,
    item_count: capsule.facts.length,
    contents: {
      truncated: capsule.truncated,
      redactions: capsule.redactions,
      fact_kinds: capsule.facts.map((f) => f.kind),
    },
  });

  await (admin as any).from("system_events").insert({
    name: "gateway.capsule.issued",
    pillar: "steward",
    cell_kind: "gateway_client",
    cell_id: clientId,
    payload: {
      request_id: requestId,
      subject_kind: capsule.subjectKind,
      subject_id: capsule.subjectId,
      fact_count: capsule.facts.length,
      truncated: capsule.truncated,
    },
    dedup_key: `gateway.capsule:${requestId}`,
  });
}
