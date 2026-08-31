// Customer portal audit — emission. SERVER ONLY.
//
// Routes portal photo access and OTP attempts through the existing Steward
// event spine (`system_events`) rather than a parallel audit store. Emission
// is best-effort: monitoring must never block or break a customer action.

import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import type { JsonValue } from "@/modules/steward/types";
import {
  maskEmail,
  tokenFingerprint,
  type PortalAuditEvent,
} from "./portal-audit";

export interface PortalAuditInput {
  event: PortalAuditEvent;
  /** Raw portal token — fingerprinted here, never stored or logged. */
  token?: string | null;
  email?: string | null;
  cellKind?: string;
  cellId?: string;
  outcome: "success" | "failure";
  detail?: Record<string, JsonValue>;
}

export async function recordPortalAudit(input: PortalAuditInput): Promise<void> {
  try {
    const payload: Record<string, JsonValue> = {
      outcome: input.outcome,
      ...(input.detail ?? {}),
    };
    if (input.token) payload["token_fingerprint"] = await tokenFingerprint(input.token);
    const email = maskEmail(input.email);
    if (email) payload["email_masked"] = email;

    await adminEmitEvents({
      name: input.event,
      pillar: "steward",
      ...(input.cellKind ? { cellKind: input.cellKind } : {}),
      ...(input.cellId ? { cellId: input.cellId } : {}),
      payload,
    });
  } catch (e) {
    console.warn("[portal.audit] emission failed", (e as Error).message);
  }
}
