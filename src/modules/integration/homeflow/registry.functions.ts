// Webhook Registry server functions. Admin-gated; never return secret material.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: any): Promise<string> {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Forbidden");
  return context.userId as string;
}

export const listWebhookReceipts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input?: Record<string, unknown>) => input ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { parseRegistryQuery } = await import("./registry");
    const { queryWebhookRegistry } = await import("./registry.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return queryWebhookRegistry(supabaseAdmin as any, parseRegistryQuery(data));
  });

export const getWebhookReceiptLineage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { correlationId: string }) => {
    if (!input?.correlationId || !/^[0-9a-fA-F-]{8,36}$/.test(input.correlationId)) {
      throw new Error("correlationId is required");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { readReceiptLineage } = await import("./registry.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return readReceiptLineage(supabaseAdmin as any, data.correlationId);
  });

export const bulkReplayHomeflowDeliveries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { outboxIds: string[]; dryRun?: boolean }) => {
    const ids = Array.isArray(input?.outboxIds)
      ? input.outboxIds.filter((id) => typeof id === "string" && /^[0-9a-fA-F-]{8,36}$/.test(id)).slice(0, 500)
      : [];
    if (!ids.length) throw new Error("outboxIds is required");
    return { outboxIds: ids, dryRun: input.dryRun !== false };
  })
  .handler(async ({ data, context }) => {
    const actorRef = await assertAdmin(context);
    const { runBulkReplay } = await import("./registry.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return runBulkReplay({
      db: supabaseAdmin as any,
      outboxIds: data.outboxIds,
      actorRef,
      dryRun: data.dryRun,
    });
  });
