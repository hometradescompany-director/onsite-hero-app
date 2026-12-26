// POST /api/public/v1/proposals — a model proposes a change into Atlas.
// GET  /api/public/v1/proposals — the caller reads back its own proposals.
//
// Proposals never apply themselves. They are evaluated, then wait for a human.
import { createFileRoute } from "@tanstack/react-router";
import {
  assessProposalRisk, isProhibitedProposalKind,
} from "@/modules/gateway/lib/capability";
import {
  clampLimit, GatewayRefusal, optionalString, readJson, requireString, serveGateway,
} from "@/modules/gateway/lib/pipeline.server";

export const Route = createFileRoute("/api/public/v1/proposals")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        return serveGateway(request, { verb: "propose", subjectKind: "proposal" }, async (ctx) => {
          const { data, error } = await (ctx.admin as any)
            .from("gateway_proposals")
            .select("id,kind,subject_kind,subject_id,title,risk,status,decision_notes,created_at,reviewed_at")
            .eq("client_id", ctx.client.id)
            .order("created_at", { ascending: false })
            .limit(clampLimit(url.searchParams.get("limit"), 25, 100));
          if (error) throw new Error(error.message);
          return { proposals: data ?? [] };
        });
      },

      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};
        return serveGateway(
          request,
          async () => {
            body = await readJson(request);
            return { verb: "propose" as const, subjectKind: "proposal" };
          },
          async (ctx) => {
            const kind = requireString(body, "kind", 80);
            if (isProhibitedProposalKind(kind)) {
              throw new GatewayRefusal(
                { reason: `proposals of kind "${kind}" are constitutionally prohibited`, stage: "sealed" },
                403,
              );
            }
            const title = requireString(body, "title", 300);
            const payload = (body["proposal"] ?? {}) as Record<string, unknown>;
            if (typeof payload !== "object" || Array.isArray(payload)) {
              throw new GatewayRefusal({ reason: '"proposal" must be an object', stage: "input" }, 400);
            }
            const serialised = JSON.stringify(payload);
            if (serialised.length > 40_000) {
              throw new GatewayRefusal({ reason: "proposal payload exceeds 40KB", stage: "input" }, 400);
            }
            const evidence = Array.isArray(body["evidence"]) ? body["evidence"].slice(0, 50) : [];
            const risk = assessProposalRisk(kind, serialised.length);
            const idempotencyKey =
              optionalString(body, "idempotency_key", 200) ??
              request.headers.get("idempotency-key");

            if (idempotencyKey) {
              const { data: existing } = await (ctx.admin as any)
                .from("gateway_proposals")
                .select("id,status,risk,created_at")
                .eq("idempotency_key", idempotencyKey)
                .eq("client_id", ctx.client.id)
                .maybeSingle();
              if (existing) return { ...existing, duplicate: true };
            }

            const { data, error } = await (ctx.admin as any)
              .from("gateway_proposals")
              .insert({
                client_id: ctx.client.id,
                kind,
                subject_kind: optionalString(body, "subject_kind", 60),
                subject_id: optionalString(body, "subject_id", 100),
                title,
                proposal: payload,
                evidence,
                risk,
                status: "pending",
                evaluation: {
                  request_id: ctx.requestId,
                  payload_bytes: serialised.length,
                  evidence_count: evidence.length,
                  auto_apply: false,
                },
                idempotency_key: idempotencyKey,
              })
              .select("id,status,risk,created_at")
              .single();
            if (error) throw new Error(error.message);

            await (ctx.admin as any).from("system_events").insert({
              name: "gateway.proposal.submitted",
              pillar: "steward",
              cell_kind: "gateway_proposal",
              cell_id: data.id,
              payload: { kind, title, risk, client_slug: ctx.client.slug, request_id: ctx.requestId },
              dedup_key: `gateway.proposal:${data.id}`,
            });

            return {
              ...data,
              duplicate: false,
              note: "Queued for review. Atlas applies nothing automatically.",
            };
          },
        );
      },
    },
  },
});
