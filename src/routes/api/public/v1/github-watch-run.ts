// Scheduled trigger for the read-only GitHub watch.
//
// Called by the database scheduler. It performs no writes against GitHub: it
// re-observes, stores the fingerprint, and raises alerts on change.
import { createFileRoute } from "@tanstack/react-router";

function unauthorised() {
  return new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/public/v1/github-watch-run")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key =
          request.headers.get("apikey") ??
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        const expected =
          process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"] ?? "";
        if (!key || !expected || key !== expected) return unauthorised();

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { runDueWatches } = await import("@/modules/software/github-watch.server");
          const outcomes = await runDueWatches(supabaseAdmin);
          return new Response(
            JSON.stringify({
              ok: true,
              ran: outcomes.length,
              changed: outcomes.filter((o) => o.changed).length,
              outcomes: outcomes.map((o) => ({
                focusAccount: o.focusAccount,
                status: o.status,
                changed: o.changed,
                changeCount: o.changes.length,
                observedAt: o.observedAt,
              })),
            }),
            { headers: { "Content-Type": "application/json" } },
          );
        } catch (e) {
          return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
