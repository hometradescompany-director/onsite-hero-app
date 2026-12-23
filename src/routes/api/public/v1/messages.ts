// GET /api/public/v1/messages — a recipient surface reads its own inbox.
//
// The receiving boundary for `atlas-message-envelope/v1`. A Gateway client sees
// only unexpired envelopes addressed to itself, and only with an explicit
// `read:message` grant. Envelopes carry references, never message content.
// Nothing is pushed: no transport or dispatch is wired.
import { createFileRoute } from "@tanstack/react-router";
import { GatewayRefusal, clampLimit, serveGateway } from "@/modules/gateway/lib/pipeline.server";
import { matchCapability } from "@/modules/gateway/lib/capability";
import {
  MESSAGE_SUBJECT_KIND,
  gatewayClientRef,
  resolveMessageRecipient,
} from "@/modules/gateway/lib/message-authority";
import { createSpineMessageStore } from "@/modules/gateway/lib/message-ledger.server";

export const Route = createFileRoute("/api/public/v1/messages")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        return serveGateway(request, { verb: "read", subjectKind: MESSAGE_SUBJECT_KIND }, async (ctx) => {
          const grant = matchCapability(ctx.capabilities, "read", MESSAGE_SUBJECT_KIND);
          const self = gatewayClientRef(ctx.client.slug);
          if (!grant || grant.subject_kind !== MESSAGE_SUBJECT_KIND || !resolveMessageRecipient(self)) {
            throw new GatewayRefusal(
              { reason: "this client is not a message recipient surface", stage: "capability", missingCapability: "read:message" },
              403,
            );
          }
          const limit = clampLimit(url.searchParams.get("limit"), 25, 100);
          const nowMs = Date.now();
          const store = createSpineMessageStore(ctx.admin);
          const rows = await store.listAdmittedSince(self, new Date(nowMs - 300_000).toISOString(), 1025);
          const envelopes = rows
            .map((row) => ({ raw: row.payload["raw"], envelope: row.payload["envelope"] as { expiresAtMs?: number } | undefined }))
            .filter((item) => typeof item.raw === "string" && typeof item.envelope?.expiresAtMs === "number" && item.envelope.expiresAtMs > nowMs)
            .slice(0, limit)
            .map((item) => item.raw as string);
          return { contract: "atlas-message-envelope/v1", recipient_ref: self, envelopes, limit };
        });
      },
    },
  },
});
