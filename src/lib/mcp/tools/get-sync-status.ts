import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { deriveFreshness } from "../../../modules/devices/lib/freshness";
import type { DeviceRow } from "../../../modules/devices/types";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

function ageMinutes(at: string | null, now: Date): number | null {
  if (!at) return null;
  const t = Date.parse(at);
  return Number.isNaN(t) ? null : Math.round((now.getTime() - t) / 60_000);
}

/** `quote.*` / `device.` style patterns reduce to the literal prefix before the wildcard. */
function patternPrefix(pattern: string): string {
  const star = pattern.indexOf("*");
  return star === -1 ? pattern : pattern.slice(0, star);
}

export default defineTool({
  name: "get_sync_status",
  title: "Get sync status",
  description:
    "Report the freshness of every inbound and outbound sync surface: communication channel ingestion, " +
    "registry event subscriptions and whether they have seen traffic, gateway client tokens, and device heartbeat liveness.",
  inputSchema: {
    stale_after_minutes: z
      .number()
      .int()
      .min(1)
      .max(20160)
      .optional()
      .describe("A sync surface is flagged stale once it has been quiet this long (default 1440)."),
    event_limit: z.number().int().min(100).max(5000).optional().describe("Maximum recent events to scan (default 2000)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ stale_after_minutes, event_limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const now = new Date();
    const staleAfter = stale_after_minutes ?? 1440;

    const [comms, subscriptions, clients, tokens, events, devices] = await Promise.all([
      supabase
        .from("communication_sync_state")
        .select("channel, source, last_occurred_at, imported_count, updated_at"),
      supabase
        .from("registry_subscriptions")
        .select("registry_kind, event_pattern, handler, is_active, updated_at"),
      supabase.from("gateway_clients").select("id, slug, name, kind, status, updated_at"),
      supabase.from("gateway_tokens").select("client_id, label, expires_at, revoked_at, last_used_at"),
      supabase
        .from("system_events")
        .select("name, occurred_at")
        .order("occurred_at", { ascending: false })
        .limit(event_limit ?? 2000),
      supabase.from("devices").select("id, kind, status, last_seen_at"),
    ]);

    const firstError =
      comms.error ?? subscriptions.error ?? clients.error ?? tokens.error ?? events.error ?? devices.error;
    if (firstError) return fail(firstError.message);

    const eventRows = events.data ?? [];

    const channels = (comms.data ?? [])
      .map((c) => {
        const quietFor = ageMinutes(c.last_occurred_at, now);
        return {
          channel: c.channel,
          source: c.source,
          importedCount: c.imported_count,
          lastOccurredAt: c.last_occurred_at,
          updatedAt: c.updated_at,
          quietForMinutes: quietFor,
          stale: quietFor === null || quietFor > staleAfter,
        };
      })
      .sort((a, b) => (b.quietForMinutes ?? Infinity) - (a.quietForMinutes ?? Infinity));

    const subs = (subscriptions.data ?? []).map((s) => {
      const prefix = patternPrefix(s.event_pattern ?? "");
      const match = prefix
        ? eventRows.find((e) => (e.name as string).startsWith(prefix))
        : undefined;
      const quietFor = ageMinutes((match?.occurred_at as string) ?? null, now);
      return {
        registryKind: s.registry_kind,
        eventPattern: s.event_pattern,
        handler: s.handler,
        isActive: s.is_active,
        lastMatchingEventAt: (match?.occurred_at as string) ?? null,
        quietForMinutes: quietFor,
        stale: s.is_active === true && (quietFor === null || quietFor > staleAfter),
      };
    });

    const tokensByClient = new Map<string, typeof tokens.data>();
    for (const t of tokens.data ?? []) {
      const list = tokensByClient.get(t.client_id) ?? [];
      list.push(t);
      tokensByClient.set(t.client_id, list as typeof tokens.data);
    }

    const gateway = (clients.data ?? []).map((c) => {
      const own = tokensByClient.get(c.id) ?? [];
      const active = own.filter(
        (t) => !t.revoked_at && (!t.expires_at || Date.parse(t.expires_at) > now.getTime()),
      );
      const lastUsedAt = own
        .map((t) => t.last_used_at)
        .filter((v): v is string => Boolean(v))
        .sort()
        .pop() ?? null;
      const quietFor = ageMinutes(lastUsedAt, now);
      return {
        slug: c.slug,
        name: c.name,
        kind: c.kind,
        status: c.status,
        tokens: own.length,
        activeTokens: active.length,
        expiredOrRevokedTokens: own.length - active.length,
        lastUsedAt,
        quietForMinutes: quietFor,
        stale: c.status === "active" && (quietFor === null || quietFor > staleAfter),
      };
    });

    const deviceTally = { total: 0, live: 0, idle: 0, stale: 0, silent: 0, neverSeen: 0 };
    for (const d of devices.data ?? []) {
      const { liveness } = deriveFreshness(d as DeviceRow, now);
      deviceTally.total += 1;
      if (liveness === "never_seen") deviceTally.neverSeen += 1;
      else deviceTally[liveness] += 1;
    }

    const staleSurfaces = [
      ...channels.filter((c) => c.stale).map((c) => `communication:${c.channel}/${c.source}`),
      ...subs.filter((s) => s.stale).map((s) => `subscription:${s.registryKind}:${s.eventPattern}`),
      ...gateway.filter((g) => g.stale).map((g) => `gateway:${g.slug}`),
    ];

    return ok({
      capturedAt: now.toISOString(),
      staleAfterMinutes: staleAfter,
      lastEventAt: (eventRows[0]?.occurred_at as string) ?? null,
      eventsScanned: eventRows.length,
      summary: {
        channels: channels.length,
        staleChannels: channels.filter((c) => c.stale).length,
        activeSubscriptions: subs.filter((s) => s.isActive).length,
        quietSubscriptions: subs.filter((s) => s.stale).length,
        gatewayClients: gateway.length,
        staleGatewayClients: gateway.filter((g) => g.stale).length,
        devices: deviceTally,
      },
      staleSurfaces,
      channels,
      subscriptions: subs,
      gateway,
    });
  },
});
