// Scheduled release of companion waves.
//
// Called on a schedule; applies every wave whose time has come. Authenticated
// with the project's publishable key in the `apikey` header — the endpoint
// performs no read of user data and returns only counts.

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/release-waves")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected =
          process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"] ?? "";
        const provided =
          request.headers.get("apikey") ??
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        if (!expected || provided !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        try {
          const { releaseDueWaves } = await import(
            "@/modules/companions/registry/hall.server"
          );
          const result = await releaseDueWaves();
          if (result.waves > 0) {
            const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
            await adminEmitEvents([
              {
                name: "entity.wave_released",
                pillar: "steward",
                cellKind: "entity_register",
                payload: { waves: result.waves, entities: result.entities, source: "schedule" },
              },
            ]);
          }
          return Response.json({ ok: true, ...result });
        } catch (err) {
          console.error("[hall] scheduled release failed", err);
          return new Response(JSON.stringify({ error: "release failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
