// Universal Registry Framework — shared types. See DOCTRINE.md.
import type { Pillar } from "@/modules/steward/types";

export type RegistryStatus = "live" | "partial" | "contract" | "planned";
export type DutyScore = "green" | "amber" | "red";

export interface RegistryContract {
  identity: string;
  history: string;
  provenance: string;
  relationships: string[];
  emits: string[];
  subscribes: string[];
  audit: string;
}

export interface RegistryDefinition {
  kind: string;
  name: string;
  pillar: Pillar;
  status: RegistryStatus;
  description: string;
  ownerModule: string;
  eventPrefix?: string;
  tableNames: string[];
  permissionKeys: string[];
  duties: RegistryContract;
}

export interface RegistryHealthRow {
  kind: string;
  pillar: Pillar;
  status: RegistryStatus;
  event_prefix: string | null;
  last_event_at: string | null;
  event_count: number;
  provenance_count: number;
  subscription_count: number;
}
