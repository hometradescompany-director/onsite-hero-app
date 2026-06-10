// Steward pillar — system event types.
//
// Every meaningful state change in HTC Hub eventually flows through here.
// Names are namespaced `<entity>.<verb>`; payloads are free-form JSON so
// producers can evolve without schema migrations. Keep names stable —
// downstream subscribers (Intelligence, Comms automations) match on them.

export type Pillar =
  | "operations"
  | "intelligence"
  | "communications"
  | "strategy"
  | "steward";

/** Canonical event names. Extend as new flows are wired in. */
export type SystemEventName =
  // Operations
  | "quote.created"
  | "quote.sent"
  | "quote.accepted"
  | "quote.declined"
  | "job.created"
  | "job.scheduled"
  | "job.started"
  | "job.completed"
  | "job.deleted"
  | "deposit.received"
  | "invoice.issued"
  | "invoice.payment_received"
  | "invoice.paid"
  | "quote.deleted"
  | "document.uploaded"
  | "document.extracted"
  | "document.committed"
  // Communications
  | "customer.created"
  | "customer.deleted"
  | "message.sent"
  | "message.received"
  | "supplier.contacted"
  | "supplier.added"
  | "employee.added"
  | "property.updated"
  // Strategy
  | "lead.created"
  | "lead.stage_changed"
  | "lead.deleted"
  | "ip_item.promoted_to_service"
  | "material.ordered"
  // Steward
  | "system.boot"
  | "system.error";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [k: string]: JsonValue }
  | JsonValue[];

export interface SystemEventInput {
  name: SystemEventName | (string & {});
  pillar: Pillar;
  cellKind?: string;
  cellId?: string;
  payload?: { [k: string]: JsonValue };
  occurredAt?: string; // ISO; defaults to now()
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
}

