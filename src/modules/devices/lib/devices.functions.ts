import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdmin } from "./helpers";
import type { DeviceInsert, DeviceRow, DeviceStatus } from "../types";

export const listDevices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
      .from("devices")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { rows: (data ?? []) as unknown as DeviceRow[] };
  });

export const getDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => {
    if (!i?.id) throw new Error("id required");
    return { id: String(i.id) };
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await (context.supabase as any)
      .from("devices")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { row: (row ?? null) as unknown as DeviceRow | null };
  });

export const registerDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: DeviceInsert) => {
    if (!i?.device_id) throw new Error("device_id required");
    return {
      device_id: String(i.device_id).trim(),
      name: i.name ? String(i.name).trim() : null,
      kind: i.kind ?? null,
      owner_user_id: i.owner_user_id ?? null,
      linked_entity_kind: i.linked_entity_kind ?? null,
      linked_entity_id: i.linked_entity_id ?? null,
      public_key: i.public_key ? String(i.public_key).trim() : null,
      capabilities: Array.isArray(i.capabilities) ? i.capabilities.filter((c) => typeof c === "string") : [],
      metadata: i.metadata ?? {},
    };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const now = new Date().toISOString();
    const { data: row, error } = await (supabaseAdmin as any)
      .from("devices")
      .insert({
        ...data,
        status: "registered",
        last_seen_at: now,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const device = row as unknown as DeviceRow;
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents([{
      name: "device.registered",
      pillar: "operations",
      cellKind: "device",
      cellId: device.id,
      payload: { device_id: device.device_id, status: device.status, kind: device.kind },
    }], { actorUserId: context.userId });

    return { row: device };
  });

export const trustDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string; trust: boolean }) => {
    if (!i?.id) throw new Error("id required");
    return { id: String(i.id), trust: Boolean(i.trust) };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const status: DeviceStatus = data.trust ? "trusted" : "registered";
    const { data: row, error } = await (supabaseAdmin as any)
      .from("devices")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const device = row as unknown as DeviceRow;
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents([{
      name: data.trust ? "device.trusted" : "device.updated",
      pillar: "operations",
      cellKind: "device",
      cellId: device.id,
      payload: { device_id: device.device_id, status: device.status, kind: device.kind },
    }], { actorUserId: context.userId });

    return { row: device };
  });

export const revokeDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string; reason?: string }) => {
    if (!i?.id) throw new Error("id required");
    return { id: String(i.id), reason: i.reason ?? null };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row, error } = await (supabaseAdmin as any)
      .from("devices")
      .update({ status: "revoked", updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .neq("status", "revoked")
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) {
      // Already revoked: a revocation is recorded once, so nothing is added.
      const { data: existing, error: readError } = await (supabaseAdmin as any)
        .from("devices").select("*").eq("id", data.id).maybeSingle();
      if (readError || !existing) throw new Error("Device not found");
      return { row: existing as unknown as DeviceRow };
    }

    const device = row as unknown as DeviceRow;
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents([{
      name: "device.revoked",
      pillar: "operations",
      cellKind: "device",
      cellId: device.id,
      payload: { device_id: device.device_id, status: device.status, reason: data.reason },
    }], { actorUserId: context.userId });

    return { row: device };
  });

export const updateDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string; patch: Partial<DeviceInsert> }) => {
    if (!i?.id) throw new Error("id required");
    const patch = i.patch ?? {};
    return {
      id: String(i.id),
      patch: {
        name: patch.name !== undefined ? (patch.name ? String(patch.name).trim() : null) : undefined,
        kind: patch.kind !== undefined ? patch.kind : undefined,
        linked_entity_kind: patch.linked_entity_kind !== undefined ? patch.linked_entity_kind : undefined,
        linked_entity_id: patch.linked_entity_id !== undefined ? patch.linked_entity_id : undefined,
        public_key: patch.public_key !== undefined ? (patch.public_key ? String(patch.public_key).trim() : null) : undefined,
        capabilities: patch.capabilities !== undefined ? patch.capabilities.filter((c: unknown) => typeof c === "string") : undefined,
        metadata: patch.metadata !== undefined ? patch.metadata : undefined,
      } as Partial<DeviceInsert>,
    };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const patch = Object.fromEntries(
      Object.entries(data.patch).filter(([, v]) => v !== undefined),
    );
    const { data: row, error } = await (supabaseAdmin as any)
      .from("devices")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const device = row as unknown as DeviceRow;
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents([{
      name: "device.updated",
      pillar: "operations",
      cellKind: "device",
      cellId: device.id,
      payload: { device_id: device.device_id, status: device.status, kind: device.kind },
    }], { actorUserId: context.userId });

    return { row: device };
  });

export const recordDeviceHeartbeat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { device_id: string; ip?: string }) => {
    if (!i?.device_id) throw new Error("device_id required");
    return { device_id: String(i.device_id).trim(), ip: i.ip ? String(i.ip).trim() : null };
  })
  .handler(async ({ data, context }) => {
    const update: Record<string, string> = { last_seen_at: new Date().toISOString() };
    if (data.ip) update.last_seen_ip = data.ip;

    const { data: row, error } = await (context.supabase as any)
      .from("devices")
      .update(update)
      .eq("device_id", data.device_id)
      .eq("owner_user_id", context.userId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const device = row as unknown as DeviceRow;
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents([{
      name: "device.seen",
      pillar: "operations",
      cellKind: "device",
      cellId: device.id,
      payload: { device_id: device.device_id, last_seen_at: device.last_seen_at, last_seen_ip: device.last_seen_ip },
    }], { actorUserId: context.userId });

    return { row: device };
  });

/**
 * Sweep the fleet and announce any device whose derived freshness has decayed
 * into `stale` or `silent`. Idempotent: dedup keys mean a repeated sweep over
 * the same quiet device emits nothing until it heartbeats again.
 */
export const sweepDeviceLiveness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
      .from("devices")
      .select("*");
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as unknown as DeviceRow[];
    const { planLivenessEvents } = await import("./liveness-transitions");
    const events = planLivenessEvents(rows, new Date());
    if (!events.length) return { scanned: rows.length, planned: 0, emitted: 0 };

    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    const emitted = await adminEmitEvents(events, { actorUserId: context.userId });
    return { scanned: rows.length, planned: events.length, emitted };
  });
