import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aggregateTelemetry, type RawEvent } from "./cosmos-telemetry.server";
import type { DeviceRow } from "@/modules/devices/types";

/**
 * Snapshot of observed activity used by the Cosmos health overlays.
 * Reads only; emits nothing.
 */
export const getCosmosTelemetry = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const windowHours = 168;

    const [eventsRes, devicesRes] = await Promise.all([
      (context.supabase as any)
        .from("system_events")
        .select("name, occurred_at")
        .order("occurred_at", { ascending: false })
        .limit(10000),
      (context.supabase as any).from("devices").select("kind, last_seen_at"),
    ]);

    const events = (eventsRes.data ?? []) as RawEvent[];
    const devices = (devicesRes.data ?? []) as Array<
      Pick<DeviceRow, "kind" | "last_seen_at">
    >;

    return aggregateTelemetry(events, devices, windowHours, new Date());
  });
