import { z } from "zod";

/**
 * Iris approval queue contract v1 — pure policy, no I/O.
 * An approval is owner-verified evidence; it never executes anything.
 * Execution stays disabled by construction until a separate authority gate ships.
 */
export const APPROVAL_STATUSES = ["pending", "approved", "rejected", "expired", "refused"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const ApprovalRequestSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(120),
  scope: z.string().min(1).max(120),
  evidenceRef: z.string().min(1).max(200),
  requestedBy: z.string().uuid(),
  requestedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  status: z.literal("pending"),
}).strict();
export type ApprovalRequest = z.infer<typeof ApprovalRequestSchema>;

export interface OwnerVerification {
  actorUserId: string;
  /** Must come from a server-side, error-free role check — never client input. */
  ownerVerified: boolean;
  isAgent: boolean;
}

export interface ApprovalRecord extends Omit<ApprovalRequest, "status"> {
  status: ApprovalStatus;
  decidedBy?: string;
  decidedAt?: string;
  reason?: string;
}

/** Execution is hard-disabled in v1. No field, status or caller can enable it. */
export const EXECUTION_GATE = { enabled: false, reason: "No execution authority has been granted." } as const;

export type DecisionResult =
  | { ok: true; record: ApprovalRecord }
  | { ok: false; reason: string };

/** Untrusted payloads that are malformed, pre-approved or carry extra fields are rejected. */
export function parseApprovalRequest(value: unknown): ApprovalRequest | null {
  const parsed = ApprovalRequestSchema.safeParse(value);
  if (!parsed.success) return null;
  return Date.parse(parsed.data.expiresAt) > Date.parse(parsed.data.requestedAt) ? parsed.data : null;
}

export function decideApproval(
  record: ApprovalRecord,
  decision: "approved" | "rejected",
  verifier: OwnerVerification,
  now: Date,
  reason: string,
): DecisionResult {
  if (verifier.isAgent) return { ok: false, reason: "Agents cannot decide approvals." };
  if (verifier.ownerVerified !== true) return { ok: false, reason: "Owner verification is required." };
  if (verifier.actorUserId === record.requestedBy) return { ok: false, reason: "Requesters cannot approve their own request." };
  if (record.status !== "pending") return { ok: false, reason: `Request is already ${record.status}.` };
  if (now.getTime() >= Date.parse(record.expiresAt)) return { ok: false, reason: "Request has expired." };
  if (!reason.trim()) return { ok: false, reason: "A reason is required." };
  return { ok: true, record: { ...record, status: decision, decidedBy: verifier.actorUserId, decidedAt: now.toISOString(), reason: reason.trim() } };
}

/** Always refuses in v1, including for approved records. */
export function canExecute(_record: ApprovalRecord): { allowed: false; reason: string } {
  return { allowed: false, reason: EXECUTION_GATE.reason };
}
