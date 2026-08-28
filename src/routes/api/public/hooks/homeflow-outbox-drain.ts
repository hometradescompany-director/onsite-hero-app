// Internal infrastructure: drain the Atlas → HomeFlow outbox.
//
// This is not a HomeFlow business event. It is authenticated with the existing
// server-only CRON_SECRET convention; there is no unauthenticated trigger.
import { createFileRoute } from "@tanstack/react-router";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/public/hooks/homeflow-outbox-drain")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env["CRON_SECRET"] ?? "";
        const provided =
          request.headers.get("x-cron-secret") ??
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        if (!expected || !provided || !safeEqual(provided, expected)) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { drainOutbox } = await import("@/modules/integration/homeflow/drain.server");
          const summary = await drainOutbox({ db: supabaseAdmin as any, limit: 25 });
          // Threshold watch runs after the drain so the window reflects this pass.
          const { checkFailureThresholds } = await import(
            "@/modules/integration/homeflow/failure-threshold.server"
          );
          const thresholds = await checkFailureThresholds({ db: supabaseAdmin as any });
          return Response.json({
            ok: true,
            ...summary,
            thresholds: {
              counts: thresholds.counts,
              triggered: thresholds.triggered,
              notified: thresholds.notified,
              suppressed: thresholds.suppressed,
            },
          });
        } catch (err) {
          console.error("[integration/homeflow] drain failed", err);
          return new Response(JSON.stringify({ error: "drain failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
