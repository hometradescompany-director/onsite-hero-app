// POST /api/public/v1/authority — one narrow, auditable external authority read.
//
// The Gateway remains the authority over whether the CALLER may ask. This
// endpoint then answers whether the opaque subject is currently recognised for
// Swarm residence admission. It creates no role, grant, residence or product
// state and it never bypasses Swarm's local habitat policy.
import { createFileRoute } from "@tanstack/react-router";

import {
  ATLAS_AUTHORITY_CONTRACT,
  AtlasAuthorityContractError,
  parseAtlasAuthorityRequest,
  type AtlasAuthorityDecision,
  type AtlasAuthorityRequest,
} from "@/contracts/atlas-authority/v1";
import {
  GatewayRefusal,
  readJson,
  serveGateway,
} from "@/modules/gateway/lib/pipeline.server";

export const Route = createFileRoute("/api/public/v1/authority")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed: AtlasAuthorityRequest | null = null;

        return serveGateway(
          request,
          async () => {
            const body = await readJson(request);
            try {
              parsed = parseAtlasAuthorityRequest(body);
            } catch (error) {
              if (error instanceof AtlasAuthorityContractError) {
                throw new GatewayRefusal(
                  { reason: error.message, stage: error.privacy ? "privacy" : "input" },
                  error.status,
                );
              }
              throw error;
            }
            return { verb: "read" as const, subjectKind: "authority.swarm.residence" };
          },
          async (ctx) => {
            const decisionAt = new Date().toISOString();
            const resolved = await (ctx.admin as any)
              .from("external_entity_map")
              .select("atlas_entity_id,enabled")
              .eq("client_id", ctx.client.id)
              .eq("external_type", "agent_identity")
              .eq("external_id", parsed!.subject_ref)
              .maybeSingle();

            if (resolved.error) throw new Error(resolved.error.message);

            const row = resolved.data as
              | { atlas_entity_id: string; enabled: boolean }
              | null;

            const allowed = Boolean(row?.enabled);
            const decision: AtlasAuthorityDecision = {
              contract: ATLAS_AUTHORITY_CONTRACT,
              action: parsed!.action,
              subject_ref: parsed!.subject_ref,
              allowed,
              authority_ref: `gateway:${ctx.requestId}`,
              decided_at: decisionAt,
              reason: !row
                ? "Atlas has no enabled identity mapping for this opaque agent reference."
                : row.enabled
                  ? "Caller may ask and the opaque agent identity is currently enabled. Swarm still owns habitat and residence admission policy."
                  : "The Atlas identity mapping exists but is disabled.",
              atlas_entity_id: row?.atlas_entity_id ?? null,
            };
            return decision;
          },
        );
      },
    },
  },
});
