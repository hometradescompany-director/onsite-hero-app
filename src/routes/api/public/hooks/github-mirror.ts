// Scheduled GitHub redundancy verification.
//
// Authenticated with the existing server-only CRON_SECRET convention; there is
// no unauthenticated trigger. The pass is read-only against GitHub: it observes
// the configured mirror, compares it with the immutable custody snapshot, and
// records the result on the Atlas event spine. It never creates a repository
// and never edits project files.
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
          const { verifyRedundancy } = await import("@/modules/software/github-mirror/mirror.server");
          const outcome = await verifyRedundancy({ db: supabaseAdmin as any, actorUserId: null });
          return Response.json({
            ok: true,
            readOnly: true,
            state: outcome.report.state,
            statement: outcome.statement,
            repositoryCreated: outcome.repositoryCreated,
            recorded: outcome.recorded,
            observationRecorded: outcome.observationRecorded,
            treeMatch: outcome.report.treeMatch,
            apiAttempts: outcome.report.apiAttempts,
            target: outcome.report.target,
            custody: outcome.report.custody,
            blockers: outcome.report.blockers,
          });
        } catch (err) {
          console.error("[github-mirror] scheduled verification failed", err);
          return new Response(JSON.stringify({ error: "verification pass failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
