import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { composeAuditableBody } from "../contract";
import { standing } from "../types";
import type { AuditableBody } from "../types";
import {
  readEdgeTimeline,
  readEventTimeline,
  readProvenance,
} from "./body.server";

export interface AuditableBodyInput {
  kind: string;
  id: string;
  label?: string;
  prefixes?: string[];
  limit?: number;
}

/**
 * The universal auditability contract for any body: what happened to it, what
 * it is bound to, and where its facts came from. Unreachable sources return an
 * explicit unobserved standing rather than a fabricated empty set.
 */
export const getAuditableBody = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: AuditableBodyInput) => ({
    kind: String(input.kind ?? "").slice(0, 64),
    id: String(input.id ?? "").slice(0, 128),
    label: String(input.label ?? input.id ?? "").slice(0, 200),
    prefixes: Array.isArray(input.prefixes) ? input.prefixes.slice(0, 20) : [],
    limit: Math.min(Math.max(Number(input.limit) || 40, 1), 200),
  }))
  .handler(async ({ data, context }): Promise<AuditableBody> => {
    const db = context.supabase as any;
    const read = {
      kind: data.kind,
      id: data.id,
      prefixes: data.prefixes,
      limit: data.limit,
    };

    const [events, edges, provenance] = await Promise.all([
      readEventTimeline(db, read).catch(() => null),
      readEdgeTimeline(db, read).catch(() => null),
      readProvenance(db, read).catch(() => null),
    ]);

    return composeAuditableBody({
      kind: data.kind,
      id: data.id,
      label: data.label || data.id,
      events,
      edges,
      provenance,
      origin: edges
        ? edges
            .filter((e) => e.direction === "inbound")
            .slice(0, 5)
            .map((e) => ({
              kind: e.otherKind,
              id: e.otherId,
              label: `${e.otherKind}:${e.otherId}`,
              reason: `Bound inbound by "${e.relation}" since ${e.since.slice(0, 10)}.`,
              standing: standing(
                "inferred",
                "derived:entity_relationships.inbound",
                0.7,
                "Origin read off an inbound binding, not a declared ancestry.",
              ),
            }))
        : null,
      consequence: edges
        ? edges
            .filter((e) => e.direction === "outbound")
            .slice(0, 5)
            .map((e) => ({
              target: `${e.otherKind}:${e.otherId}`,
              label: `${e.otherKind}:${e.otherId}`,
              reason: `Emits into "${e.relation}" since ${e.since.slice(0, 10)}.`,
              standing: standing(
                "inferred",
                "derived:entity_relationships.outbound",
                0.7,
                "Consequence read off an outbound binding, not a witnessed effect.",
              ),
            }))
        : null,
    });
  });
