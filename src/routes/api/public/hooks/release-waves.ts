// Scheduled release of companion waves.
//
// Called on a schedule; applies every wave whose time has come. Authenticated
// with a server-only CRON_SECRET (never the publishable key, which ships in the
// client bundle). The endpoint reads no user data and returns only counts.

import { createFileRoute } from "@tanstack/react-router";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/public/hooks/release-waves")({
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
