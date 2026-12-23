// POST /api/public/v1/message-receipts — a recipient surface attests one state.
//
// Each of accepted, delivered, observed and acted is attested on its own, by
// the envelope's own recipient, with an `observe:message_receipt` grant whose
// scope names that exact state. One state never implies another.
import { createFileRoute } from "@tanstack/react-router";
import type { MessageReceiptV1 } from "@/contracts/message-envelope/v1/receipts";
import { GatewayRefusal, readJson, serveGateway } from "@/modules/gateway/lib/pipeline.server";
import { MESSAGE_RECEIPT_SUBJECT_KIND, buildReceiptVerifier } from "@/modules/gateway/lib/message-authority";
import { recordReceipt } from "@/modules/gateway/lib/message-ledger";
import { createSpineMessageStore } from "@/modules/gateway/lib/message-ledger.server";

const RECEIPT_KEYS = ["contract", "actorRef", "envelopeId", "recipientRef", "state", "attesterRef", "evidenceRef", "atMs"];

export const Route = createFileRoute("/api/public/v1/message-receipts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};
        return serveGateway(
          request,
          async () => {
            body = await readJson(request);
            return { verb: "observe" as const, subjectKind: MESSAGE_RECEIPT_SUBJECT_KIND };
          },
          async (ctx) => {
            const keys = Object.keys(body);
            const strings = ["contract", "actorRef", "envelopeId", "recipientRef", "state", "attesterRef", "evidenceRef"];
            if (keys.length !== RECEIPT_KEYS.length || !RECEIPT_KEYS.every((key) => keys.includes(key)) ||
              !strings.every((key) => typeof body[key] === "string" && (body[key] as string).length <= 200) ||
              typeof body["atMs"] !== "number" || (body["atMs"] as number) > Date.now() + 5_000) {
              throw new GatewayRefusal({ reason: "body must be exactly one atlas-message-receipt/v1", stage: "input" }, 400);
            }
            const receipt = body as unknown as MessageReceiptV1;
            const result = await recordReceipt(
              createSpineMessageStore(ctx.admin),
              receipt,
              buildReceiptVerifier({ kind: "gateway-client", slug: ctx.client.slug, capabilities: ctx.capabilities }),
            );
            if (result.outcome === "refused") {
              throw new GatewayRefusal(
                { reason: `receipt refused: ${result.reason}`, stage: result.reason === "unverified" ? "capability" : "input" },
                result.reason === "unverified" ? 403 : result.reason === "conflict" ? 409 : 422,
              );
            }
            return { contract: "atlas-message-receipt/v1", outcome: result.outcome, state: receipt.state, envelope_id: receipt.envelopeId };
          },
        );
      },
    },
  },
});
