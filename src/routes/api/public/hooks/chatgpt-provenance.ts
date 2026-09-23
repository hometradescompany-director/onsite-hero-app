// Server-to-server intake seam for live ChatGPT turn provenance.
//
// This endpoint is intentionally narrow. It does not scrape ChatGPT and it does
// not grant Atlas account access. A separately authorised source adapter must
// deliver one completed turn at a time using an opaque account/conversation/message
// identity and the exact turn text.

import { createFileRoute } from "@tanstack/react-router";
import { captureChatTurn } from "@/modules/provenance-intake/chat-turn.server";
import type { ChatTurnCaptureInput } from "@/modules/provenance-intake/chat-turn";

function suppliedSecret(request: Request): string {
  return (
    request.headers.get("x-provenance-secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    ""
  );
}

export const Route = createFileRoute("/api/public/hooks/chatgpt-provenance")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env["CHATGPT_PROVENANCE_INGEST_SECRET"] ?? "";
        const supplied = suppliedSecret(request);
        if (!expected || !supplied || supplied !== expected) {
          return Response.json({ ok: false, reason: "unauthorised" }, { status: 401 });
        }

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ ok: false, reason: "invalid_json" }, { status: 400 });
        }

        try {
          const receipt = await captureChatTurn(body as ChatTurnCaptureInput);
          return Response.json({ ok: true, receipt }, { status: 202 });
        } catch (error) {
          const detail = error instanceof Error ? error.message : "capture_failed";
          return Response.json({ ok: false, reason: detail }, { status: 422 });
        }
      },
    },
  },
});
