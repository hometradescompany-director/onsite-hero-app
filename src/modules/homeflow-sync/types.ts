/**
 * Shared, dependency-free types for the HomeFlow remote-sync runtime.
 * Kept separate so persistence and delivery can import them without pulling in
 * the runtime (and its boundary-contract imports).
 */

export interface QueuedRequest {
  id: string;
  operation: "knowledge" | "event";
  queuedAt: string;
  attempts: number;
  /** Epoch ms after which the next retry may run. */
  nextAttemptAt: number;
  lastError: string | null;
}

/** Non-sensitive, stable reason codes. Never carries claim or subject data. */
export type SyncAuditReasonCode =
  | "runtime-drift.knowledge"
  | "runtime-drift.event"
  | "drift-cleared"
  | "gate.operator-disabled"
  | "gate.conformance-missing"
  | "gate.conformance-failing"
  | "gate.contract-unsupported"
  | "gate.capability-missing"
  | "gates-satisfied"
  | "admin-override.applied"
  | "admin-override.refused";

export interface AuditEntry {
  id: string;
  at: string;
  /** Where the state change came from. */
  source: "runtime" | "simulator" | "operator" | "admin";
  effect: "blocked" | "unblocked" | "refused" | "noted";
  reasonCode: SyncAuditReasonCode;
  /** Short operator-facing note. No claim content, no tokens, no subject data. */
  detail: string;
  /** Mode before → after, when the entry reflects a transition. */
  fromMode?: string;
  toMode?: string;
}
