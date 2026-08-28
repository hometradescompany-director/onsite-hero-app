// Integration health surface. Admin-gated; never returns secrets or raw payloads.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getHomeflowIntegrationHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await (context as any).supabase.rpc("has_role", {
      _user_id: (context as any).userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const { readConfigState, readTenantRegistryRaw } = await import("./config");
    const { parseTenantRegistry, summariseRegistry } = await import("./tenant-registry");
    const { projectDeadLetter } = await import("./dead-letter");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const [outbox, inbound, stalled] = await Promise.all([
      db
        .from("integration_outbox")
        .select("id,event_type,status,attempt_count,last_error_category,delivered_at,correlation_id,causation_id,updated_at")
        .order("updated_at", { ascending: false })
        .limit(100),
      db
        .from("integration_inbound_events")
        .select("id,event_type,received_at,correlation_id,causation_id,processing_state")
        .order("received_at", { ascending: false })
        .limit(25),
    ]);

    const rows = (outbox.data ?? []) as Array<{ status: string; delivered_at: string | null; last_error_category: string | null }>;
    const counts = rows.reduce<Record<string, number>>((acc, row) => {
      acc[row.status] = (acc[row.status] ?? 0) + 1;
      return acc;
    }, {});

    return {
      config: readConfigState(),
      contract: "atlas-homeflow-integration/v1",
      counts: {
        pending: counts["pending"] ?? 0,
        delivering: counts["delivering"] ?? 0,
        delivered: counts["delivered"] ?? 0,
        failed: counts["failed"] ?? 0,
        dead_letter: counts["dead_letter"] ?? 0,
        refused: counts["refused"] ?? 0,
      },
      lastOutboundDeliveredAt: rows.find((r) => r.delivered_at)?.delivered_at ?? null,
      lastErrorCategory: rows.find((r) => r.last_error_category)?.last_error_category ?? null,
      lastInboundAt: (inbound.data?.[0]?.received_at as string | undefined) ?? null,
      recentOutbound: outbox.data ?? [],
      recentInbound: inbound.data ?? [],
    };
  });

/** Authorised manual replay. Re-delivers an existing canonical event; never mints a new one. */
export const replayHomeflowDelivery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { outboxId: string }) => {
    if (!input?.outboxId || typeof input.outboxId !== "string") throw new Error("outboxId is required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await (context as any).supabase.rpc("has_role", {
      _user_id: (context as any).userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { drainOutbox } = await import("./drain.server");
    const summary = await drainOutbox({
      db: supabaseAdmin as any,
      replayIds: [data.outboxId],
      triggeredBy: "replay",
    });
    return summary;
  });
