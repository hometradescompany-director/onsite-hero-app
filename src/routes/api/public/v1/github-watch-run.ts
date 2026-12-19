// Scheduled trigger for the read-only GitHub watch.
//
// Called by the database scheduler. It performs no writes against GitHub: it
// re-observes, stores the fingerprint, and raises alerts on change.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/v1/github-watch-run")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const authError = await authenticateCronRequest(request);
        if (authError) return authError;

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { runDueWatches } = await import("@/modules/software/github-watch.server");
          const outcomes = await runDueWatches(supabaseAdmin);
          return new Response(
            JSON.stringify({
              ok: true,
              ran: outcomes.length,
              changed: outcomes.filter((o) => o.changed).length,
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
