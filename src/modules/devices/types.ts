import type { Json } from "@/integrations/supabase/types";

export type DeviceKind = "mobile" | "tablet" | "sensor" | "wearable" | "ar_glasses" | "desktop" | "other";
export type DeviceStatus = "registered" | "trusted" | "revoked" | "lost";

export interface DeviceRow {
  id: string;
  device_id: string;
  name: string | null;
  kind: DeviceKind | null;
  status: DeviceStatus;
  owner_user_id: string | null;
  linked_entity_kind: string | null;
  linked_entity_id: string | null;
  last_seen_at: string | null;
  last_seen_ip: string | null;
  public_key: string | null;
  capabilities: string[];
  metadata: Json;
  created_at: string;
  updated_at: string;
}

export interface DeviceInsert {
  id?: string;
  device_id: string;
  name?: string | null;
  kind?: DeviceKind | null;
  status?: DeviceStatus;
  owner_user_id?: string | null;
  linked_entity_kind?: string | null;
  linked_entity_id?: string | null;
  last_seen_at?: string | null;
  last_seen_ip?: string | null;
  public_key?: string | null;
  capabilities?: string[];
  metadata?: Json;
}

