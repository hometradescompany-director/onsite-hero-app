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

    const results: any[] = await Promise.all([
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
      db
        .from("integration_outbox")
        .select(
          "id,event_type,status,attempt_count,max_attempts,next_attempt_at,correlation_id,causation_id,last_status_code,last_error_category,last_error_detail,updated_at",
        )
        .in("status", ["failed", "dead_letter"])
        .order("updated_at", { ascending: false })
        .limit(25),
    ]);
    const [outbox, inbound, stalled] = results;

    // Latest attempt headers for the stalled rows, so retry-after is explainable.
    const stalledIds = (stalled.data ?? []).map((r: any) => r.id);
    const attempts = stalledIds.length
      ? await db
          .from("integration_outbox_attempts")
          .select("outbox_id,attempt_number,response_headers")
          .in("outbox_id", stalledIds)
          .order("attempt_number", { ascending: false })
          .limit(200)
      : { data: [] };
    const latestHeaders = new Map<string, Record<string, string> | null>();
    for (const attempt of (attempts.data ?? []) as any[]) {
      if (!latestHeaders.has(attempt.outbox_id)) latestHeaders.set(attempt.outbox_id, attempt.response_headers ?? null);
    }

    const deadLetters = ((stalled.data ?? []) as any[]).map((row) =>
      projectDeadLetter({ ...row, response_headers: latestHeaders.get(row.id) ?? null }),
    );

    const rows = (outbox.data ?? []) as Array<{ status: string; delivered_at: string | null; last_error_category: string | null }>;
    const counts = rows.reduce<Record<string, number>>((acc, row) => {
      acc[row.status] = (acc[row.status] ?? 0) + 1;
      return acc;
    }, {});

    // Read-only threshold view: evaluate, never notify from the health surface.
    const { checkFailureThresholds } = await import("./failure-threshold.server");
    const thresholdWatch = await checkFailureThresholds({ db, dryRun: true });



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
      tenantRegistry: summariseRegistry(parseTenantRegistry(readTenantRegistryRaw())),
      deadLetters,
      failureThresholds: {
        config: thresholdWatch.config,
        counts: thresholdWatch.counts,
        triggered: thresholdWatch.triggered,
        alertTargetConfigured: Boolean(process.env["HOMEFLOW_ALERT_WEBHOOK_URL"]),
      },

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

/** Admin-only delivery metrics: per-tenant / per-event success, failure buckets, latency percentiles. */
export const getHomeflowDeliveryMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input?: { windowMinutes?: number; bucketMinutes?: number }) => ({
    windowMinutes: Math.min(Math.max(Number(input?.windowMinutes ?? 1440), 60), 43200),
    bucketMinutes: Math.min(Math.max(Number(input?.bucketMinutes ?? 60), 5), 1440),
  }))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await (context as any).supabase.rpc("has_role", {
      _user_id: (context as any).userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { readDeliveryMetrics } = await import("./delivery-metrics.server");
    return readDeliveryMetrics({
      db: supabaseAdmin as any,
      windowMinutes: data.windowMinutes,
      bucketMinutes: data.bucketMinutes,
    });
  });
