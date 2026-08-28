// Inbound receiver: HomeFlow → Atlas.
//
// Signature is verified over the canonical raw bytes BEFORE parsing or any
// mutation. Acceptance is durable and fast; processing happens off-request.
import { createFileRoute } from "@tanstack/react-router";
import { INBOUND_EVENT_TYPES, EnvelopeError, parseIntegrationEnvelope } from "@/modules/integration/homeflow/envelope";
import {
  HEADER_DELIVERY_ID,
  HEADER_EVENT_TYPE,
  HEADER_SIGNATURE,
  HEADER_SIGNATURE_VERSION,
  HEADER_TIMESTAMP,
  SIGNATURE_VERSION,
  verifySignedRequest,
} from "@/modules/integration/homeflow/signature";

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/public/v1/integrations/homeflow/events")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { readInboundSecret, readReplayToleranceSeconds } = await import(
          "@/modules/integration/homeflow/config"
        );
        const secret = readInboundSecret();
        const tolerance = readReplayToleranceSeconds();

        // Raw bytes first — the signature covers exactly what arrived.
        const rawBody = await request.text();

        const verification = await verifySignedRequest({
          secret,
          rawBody,
          headers: {
            deliveryId: request.headers.get(HEADER_DELIVERY_ID),
            timestamp: request.headers.get(HEADER_TIMESTAMP),
            eventType: request.headers.get(HEADER_EVENT_TYPE),
            signatureVersion: request.headers.get(HEADER_SIGNATURE_VERSION),
            signature: request.headers.get(HEADER_SIGNATURE),
          },
          toleranceSeconds: tolerance,
        });

        if (!verification.ok) {
          const status = verification.failure === "secret_not_configured" ? 503 : 401;
          return json({ accepted: false, outcome: "refused", reason: verification.failure }, status);
        }

        let parsed;
        try {
          parsed = parseIntegrationEnvelope(JSON.parse(rawBody), {
            expectedSource: "homeflow",
            allowedEventTypes: INBOUND_EVENT_TYPES,
          });
        } catch (err) {
          if (err instanceof EnvelopeError) {
            return json({ accepted: false, outcome: "refused", reason: err.kind, detail: err.message, field: err.field ?? null }, err.status);
          }
          return json({ accepted: false, outcome: "refused", reason: "invalid_envelope", detail: "body is not valid JSON" }, 400);
        }

        // Purpose / permission boundary. Deny by default.
        if (!parsed.purpose.startsWith("homeflow.")) {
          return json({ accepted: false, outcome: "refused", reason: "purpose_not_permitted" }, 403);
        }

        // Tenant registry + capability authorisation. Also deny by default:
        // an unregistered tenant cannot cross the boundary at all.
        const { readTenantRegistryRaw } = await import("@/modules/integration/homeflow/config");
        const { authorizeInboundEvent, parseTenantRegistry } = await import(
          "@/modules/integration/homeflow/tenant-registry"
        );
        const authorization = authorizeInboundEvent(parseTenantRegistry(readTenantRegistryRaw()), {
          tenant_ref: parsed.tenant_ref,
          purpose: parsed.purpose,
          event_type: parsed.event_type,
          permission_context: parsed.permission_context,
        });
        if (!authorization.allowed) {
          return json(
            { accepted: false, outcome: "refused", reason: authorization.reason, detail: authorization.detail },
            authorization.reason === "registry_not_configured" || authorization.reason === "registry_invalid" ? 503 : 403,
          );
        }

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { acceptInboundEnvelope } = await import("@/modules/integration/homeflow/inbound.server");
          const result = await acceptInboundEnvelope(supabaseAdmin as any, parsed, {
            deliveryId: verification.deliveryId!,
            signatureVersion: SIGNATURE_VERSION,
            verifiedAt: new Date().toISOString(),
            toleranceSeconds: tolerance,
          });

          return json(
            {
              accepted: result.outcome === "accepted",
              outcome: result.outcome,
              event_id: parsed.event_id,
              correlation_id: parsed.correlation_id,
              atlas_inbound_id: result.inboundId,
              acknowledgement_delivery_id: result.ackDeliveryId,
            },
            result.outcome === "accepted" ? 202 : 200,
          );
        } catch (err) {
          console.error("[integration/homeflow] durable acceptance failed", err);
          // Retryable: HomeFlow should re-deliver; dedup keeps it idempotent.
          return json({ accepted: false, outcome: "retryable_failure", reason: "storage_unavailable" }, 503);
        }
      },
    },
  },
});
