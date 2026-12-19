// Customer portal audit — pure helpers.
//
// The portal is credential-by-token: the link IS the secret. Audit records
// must therefore never contain the token, the OTP code, or a full email
// address. These helpers produce non-reversible / minimised identifiers so a
// monitoring surface can correlate attempts without holding credentials.

export const PORTAL_AUDIT_EVENTS = {
  photosAccessed: "portal.photos_accessed",
  otpIssued: "portal.otp_issued",
  otpPendingViewed: "portal.otp_pending_viewed",
  otpAcceptSucceeded: "portal.otp_accept_succeeded",
  otpAcceptFailed: "portal.otp_accept_failed",
} as const;

export type PortalAuditEvent =
  (typeof PORTAL_AUDIT_EVENTS)[keyof typeof PORTAL_AUDIT_EVENTS];

/** Non-reversible short fingerprint of a portal token. Never the token itself. */
export async function tokenFingerprint(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(`atlas.portal.audit.v1|${token}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** `jarrod@example.com` -> `j***@example.com`. Empty input stays typed-absent. */
export function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.lastIndexOf("@");
  if (at <= 0) return "***";
  const local = email.slice(0, at);
  return `${local[0]}***@${email.slice(at + 1)}`;
}

/** Coarse failure classification — never carries the provider message verbatim. */
export function classifyOtpFailure(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("too many") || m.includes("locked")) return "code_locked";
  if (m.includes("expired")) return "code_expired";
  if (m.includes("invalid") || m.includes("incorrect") || m.includes("mismatch")) {
    return "code_invalid";
  }
  if (m.includes("not found") || m.includes("no pending")) return "no_pending_code";
  if (m.includes("forbidden") || m.includes("permission")) return "not_authorised";
  return "unknown";
}
