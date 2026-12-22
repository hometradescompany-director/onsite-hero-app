export type PortalAcceptDecision =
  | { accepted: true; snapshot_id: string }
  | {
      accepted: false;
      status: "invalid_code" | "code_locked" | "expired" | "unknown";
      publicMessage: string;
    };

/**
 * Interprets the structured jsonb result from public.portal_accept_quote().
 * Fails closed: any missing, malformed, or unrecognized payload is treated
 * as a refusal, never as successful quote acceptance.
 */
export function parsePortalAcceptResult(raw: unknown): PortalAcceptDecision {
  if (!raw || typeof raw !== "object") {
    return { accepted: false, status: "unknown", publicMessage: "Verification unsuccessful" };
  }
  const rec = raw as Record<string, unknown>;
  // Canonical SQL predates the status field. Migration 0008 adds "accepted".
  const successStatus = !("status" in rec) || rec["status"] === "accepted";
  if (
    rec["ok"] === true &&
    successStatus &&
    typeof rec["snapshot_id"] === "string" &&
    rec["snapshot_id"].trim().length > 0
  ) {
    return { accepted: true, snapshot_id: rec["snapshot_id"] };
  }
  if (rec["status"] === "code_locked") {
    return { accepted: false, status: "code_locked", publicMessage: "Request a new code" };
  }
  if (rec["status"] === "invalid_code") {
    return { accepted: false, status: "invalid_code", publicMessage: "Verification unsuccessful" };
  }
  if (rec["status"] === "expired") {
    return { accepted: false, status: "expired", publicMessage: "Verification unsuccessful" };
  }
  return { accepted: false, status: "unknown", publicMessage: "Verification unsuccessful" };
}

export type PortalDeclineDecision =
  | { declined: true; snapshot_id: string }
  | {
      declined: false;
      status: "invalid_code" | "code_locked" | "expired" | "unknown";
      publicMessage: string;
    };

/**
 * Interprets the structured jsonb result from the verified
 * public.portal_decline_quote(). Fails closed: only an explicit declined
 * result with a snapshot counts; an accepted-shaped or malformed payload is a
 * refusal.
 */
export function parsePortalDeclineResult(raw: unknown): PortalDeclineDecision {
  const rec = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  if (
    rec["ok"] === true &&
    rec["status"] === "declined" &&
    typeof rec["snapshot_id"] === "string" &&
    rec["snapshot_id"].length > 0
  ) {
    return { declined: true, snapshot_id: rec["snapshot_id"] };
  }
  if (rec["status"] === "code_locked") {
    return { declined: false, status: "code_locked", publicMessage: "Request a new code" };
  }
  if (rec["status"] === "invalid_code" || rec["status"] === "expired") {
    return { declined: false, status: rec["status"], publicMessage: "Verification unsuccessful" };
  }
  return { declined: false, status: "unknown", publicMessage: "Verification unsuccessful" };
}
