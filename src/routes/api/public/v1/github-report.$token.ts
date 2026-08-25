// GET /api/public/v1/github-report/:token — redeem a one-time report link.
//
// Serves a frozen snapshot that was already observed. No GitHub probe runs
// here, no credential is exposed, and the token dies on first successful read.
import { createFileRoute } from "@tanstack/react-router";
import { consumeReportShare } from "@/modules/software/github-share.server";

const NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "Content-Type": "application/json",
};

export const Route = createFileRoute("/api/public/v1/github-report/$token")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const outcome = await consumeReportShare(supabaseAdmin, String(params.token ?? ""));

        if (outcome.kind === "served") {
          const filename = `github-installation-${outcome.focusAccount.replace(/[^a-z0-9_-]/gi, "-")}.json`;
          return new Response(JSON.stringify(outcome.payload, null, 2), {
            status: 200,
            headers: { ...NO_STORE, "Content-Disposition": `attachment; filename="${filename}"` },
          });
        }

        const body =
          outcome.kind === "already-consumed"
            ? { error: "link_already_used", statement: "This one-time link was already redeemed.", consumedAt: outcome.consumedAt }
            : outcome.kind === "expired"
              ? { error: "link_expired", statement: "This link expired before it was used.", expiresAt: outcome.expiresAt }
              : { error: "link_not_found", statement: "No such link. It may never have existed, or it was already redeemed and cleared." };

        return new Response(JSON.stringify(body, null, 2), {
          status: outcome.kind === "not-found" ? 404 : 410,
          headers: NO_STORE,
        });
      },
    },
  },
});
