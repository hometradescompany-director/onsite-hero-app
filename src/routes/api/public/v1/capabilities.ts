// GET /api/public/v1/capabilities — the gate describes itself to the caller.
import { createFileRoute } from "@tanstack/react-router";
import { isCapabilityActive } from "@/modules/gateway/lib/capability";
import { serveGateway } from "@/modules/gateway/lib/pipeline.server";

export const Route = createFileRoute("/api/public/v1/capabilities")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        serveGateway(request, { verb: "read", subjectKind: "capability" }, async (ctx) => ({
          client: { slug: ctx.client.slug, name: ctx.client.name, kind: ctx.client.kind },
          capabilities: ctx.capabilities
            .filter((c) => isCapabilityActive(c))
            .map((c) => ({ verb: c.verb, subject_kind: c.subject_kind, expires_at: c.expires_at })),
          endpoints: [
            { method: "GET", path: "/api/public/v1/capabilities", requires: "read:capability" },
            { method: "POST", path: "/api/public/v1/context", requires: "read:<subject_kind>" },
            { method: "GET", path: "/api/public/v1/events", requires: "read:event" },
            { method: "POST", path: "/api/public/v1/events", requires: "observe:event" },
            { method: "POST", path: "/api/public/v1/entities", requires: "observe:entity_map" },
            { method: "POST", path: "/api/public/v1/knowledge", requires: "read:knowledge.<domain>" },
            { method: "POST", path: "/api/public/v1/knowledge-outcomes", requires: "observe:knowledge.<domain>" },
            { method: "POST", path: "/api/public/v1/observations", requires: "observe:observation" },
            { method: "POST", path: "/api/public/v1/proposals", requires: "propose:proposal" },

          ],
          contract:
            "Models may read through Atlas, reason beside Atlas, and propose into Atlas. " +
            "No gateway endpoint mutates a registry.",
        })),
    },
  },
});
