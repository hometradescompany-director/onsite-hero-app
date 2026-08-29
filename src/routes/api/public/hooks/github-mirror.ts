// Scheduled GitHub redundancy pass.
//
// Authenticated with the existing server-only CRON_SECRET convention; there is
// no unauthenticated trigger. The pass creates the configured private mirror
// repository when missing, verifies it against the pinned commit, and records
// the result on the Atlas event spine. It never edits project files.
import { createFileRoute } from "@tanstack/react-router";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/public/hooks/github-mirror")({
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
          const { runMirrorSync } = await import("@/modules/software/github-mirror/mirror.server");
          const outcome = await runMirrorSync({ db: supabaseAdmin as any, actorUserId: null });
          return Response.json({
            ok: true,
            state: outcome.report.state,
            statement: outcome.statement,
            repositoryCreated: outcome.repositoryCreated,
            recorded: outcome.recorded,
            target: outcome.report.target,
            pinned: outcome.report.pinned,
            blockers: outcome.report.blockers,
          });
        } catch (err) {
          console.error("[github-mirror] scheduled pass failed", err);
          return new Response(JSON.stringify({ error: "mirror pass failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
