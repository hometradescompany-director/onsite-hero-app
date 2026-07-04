// Mr Permissions — shared types.
export type AppRole =
  | "owner" | "admin" | "office" | "estimator" | "installer"
  | "apprentice" | "tradie" | "customer" | "supplier" | "ai_agent";

export const ALL_ROLES: AppRole[] = [
  "owner","admin","office","estimator","installer",
  "apprentice","tradie","customer","supplier","ai_agent",
];

export type RiskLevel = "low" | "medium" | "high" | "critical";

export interface PermissionRow {
  id: string;
  key: string;
  module: string;
  action: string;
  description: string | null;
  risk_level: RiskLevel;
  requires_approval: boolean;
  is_active: boolean;
}

export interface RolePermissionRow {
  id: string;
  role: AppRole;
  permission_id: string;
  requires_approval: boolean | null;
}

export interface PermissionDecision {
  allowed: boolean;
  requires_approval: boolean;
  reason: string;
  key: string;
}

export interface ApprovalRequestRow {
  id: string;
  requested_by: string;
  approver_id: string | null;
  permission_key: string;
  entity_type: string | null;
  entity_id: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
  request_reason: string | null;
  decision_reason: string | null;
  requested_at: string;
  decided_at: string | null;
}

export interface PermissionCheckRow {
  id: string;
  actor_id: string | null;
  actor_type: string;
  permission_key: string;
  entity_type: string | null;
  entity_id: string | null;
  allowed: boolean;
  reason: string | null;
  checked_at: string;
}
