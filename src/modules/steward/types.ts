// Steward pillar — system event types.
//
// Every meaningful state change in HTC Hub flows through here. Names are
// namespaced `<entity>.<verb>`; payloads are free-form JSON so producers
// can evolve without schema migrations. Names live in `lib/registry.ts`.

export type Pillar =
  | "operations"
  | "intelligence"
  | "communications"
  | "strategy"
  | "steward";

/**
 * Free-form on purpose. Use a string literal; we validate against the
 * canonical registry at the emit boundary (warning, not throw).
 */
export type SystemEventName = string;

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [k: string]: JsonValue }
  | JsonValue[];

export interface SystemEventInput {
  name: SystemEventName;
  pillar: Pillar;
  cellKind?: string;
  cellId?: string;
  payload?: { [k: string]: JsonValue };
  occurredAt?: string; // ISO; defaults to now()
  /**
   * Optional idempotency key. When provided, a second emission with the
   * same key is silently dropped at the database layer (unique partial
   * index on `system_events.dedup_key`). Pick keys that are stable across
   * retries of the same logical fact (e.g. `intake:<doc_id>:quote.created`).
   */
  dedupKey?: string;
}

export interface SystemEventRow {
  id: string;
  name: string;
  pillar: Pillar;
  actor_user_id: string | null;
  cell_kind: string | null;
  cell_id: string | null;
  payload: { [k: string]: JsonValue };
  occurred_at: string;
  created_at: string;
  dedup_key: string | null;
}
