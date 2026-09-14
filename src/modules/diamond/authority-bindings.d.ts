import "./types";

declare module "./types" {
  interface DiamondActionInput {
    /** Stable ID of the current run. Approval runId must match when supplied. */
    runId?: string;
  }

  interface TierApproval {
    /** Exact target identity this approval may authorize. */
    targetId: string;
    /** Approval-specific expiry; malformed or stale timestamps fail closed. */
    expiresAt: string;
  }
}
