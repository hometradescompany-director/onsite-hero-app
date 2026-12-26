// Atlas Gateway — shared types. See DOCTRINE.md.
//
// Models may read through Atlas, reason beside Atlas, and propose into Atlas.
// They do not silently rewrite Atlas.

export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [k: string]: Json };

export const GATEWAY_VERBS = ["read", "observe", "propose"] as const;
export type GatewayVerb = (typeof GATEWAY_VERBS)[number];

/** Subject kinds a capability can be scoped to. `*` means every kind. */
export const GATEWAY_SUBJECT_KINDS = [
  "*",
  "capability",
  "continuity",
  "customer",
  "property",
  "job",
  "quote",
  "event",
  "observation",
  "claim",
  "proposal",
  "trajectory",
  "entity_map",
  "knowledge.feng_shui",
  "message",
  "message_receipt",
] as const;

export type GatewaySubjectKind = (typeof GATEWAY_SUBJECT_KINDS)[number] | string;

export type GatewayClientStatus = "active" | "suspended" | "revoked";

export interface GatewayClientRow {
  id: string;
  slug: string;
  name: string;
  kind: string;
  description: string | null;
  owner_user_id: string | null;
  status: GatewayClientStatus;
  metadata: Record<string, Json>;
  created_at: string;
  updated_at: string;
}

export interface GatewayCapabilityRow {
  id: string;
  client_id: string;
  verb: GatewayVerb;
  subject_kind: GatewaySubjectKind;
  scope: Record<string, Json>;
  granted_by: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface GatewayTokenRow {
  id: string;
  client_id: string;
  token_hash: string;
  token_prefix: string;
  label: string | null;
  created_by: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

export interface GatewayRequestRow {
  id: string;
  request_id: string;
  client_id: string | null;
  token_id: string | null;
  method: string;
  path: string;
  verb: string | null;
  subject_kind: string | null;
  allowed: boolean;
  status_code: number;
  refusal_reason: string | null;
  refusal_stage: string | null;
  duration_ms: number | null;
  created_at: string;
}

export type ProposalStatus = "pending" | "accepted" | "rejected" | "returned" | "auto_accepted";

export interface GatewayProposalRow {
  id: string;
  client_id: string | null;
  kind: string;
  subject_kind: string | null;
  subject_id: string | null;
  title: string;
  proposal: Record<string, Json>;
  evidence: Json[];
  risk: "low" | "medium" | "high" | "critical";
  status: ProposalStatus;
  evaluation: Record<string, Json>;
  decision_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  idempotency_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface GatewayCapsuleRow {
  id: string;
  request_id: string | null;
  client_id: string | null;
  subject_kind: string;
  subject_id: string | null;
  intent: string | null;
  item_count: number;
  contents: Record<string, Json>;
  created_at: string;
}

/** Every fact leaving Atlas carries where it came from and how sure we are. */
export interface CapsuleFact {
  kind: string;
  id: string | null;
  summary: string;
  occurredAt: string | null;
  source: string;
  confidence: number;
  data: Record<string, Json>;
}

export interface ContextCapsule {
  subjectKind: string;
  subjectId: string | null;
  intent: string | null;
  generatedAt: string;
  truncated: boolean;
  facts: CapsuleFact[];
  redactions: string[];
}

/** Structured refusal — the reason and the stage it happened at. */
export type RefusalStage =
  | "token"
  | "client"
  | "capability"
  | "input"
  | "privacy"
  | "subject"
  | "sealed"
  | "internal";

export interface RefusalShape {
  reason: string;
  stage: RefusalStage;
  missingCapability?: string;
}
