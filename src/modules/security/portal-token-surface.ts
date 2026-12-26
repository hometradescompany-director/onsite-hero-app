/**
 * Portal token surface manifest.
 *
 * The customer portal is unauthenticated: every read and write is gated by a
 * single opaque portal token (a uuid stored on the customer / quote record).
 * The security contract is therefore narrow and testable:
 *
 *   1. A token is the ONLY credential — no token, no data.
 *   2. An unknown token must never resolve to another customer's data.
 *   3. Portal reads are null-returning; portal writes are hard refusals.
 *   4. A valid token scopes strictly to its own customer's records; passing a
 *      foreign entity id alongside a valid token must not cross the boundary.
 *   5. Portal-adjacent privileged surfaces (token rotation, OTP challenge rows,
 *      raw tables) stay closed to the anon role entirely.
 *
 * This manifest is the single source of truth consumed by the regression
 * suites in ./__tests__.
 */

/** A uuid that is syntactically valid but belongs to no customer or quote. */
export const UNKNOWN_TOKEN = "11111111-2222-3333-4444-555555555555";

/** A second unknown uuid, used where a foreign entity id is required. */
export const FOREIGN_ID = "99999999-8888-7777-6666-555555555555";

/** Not a uuid at all — must be rejected before any lookup happens. */
export const MALFORMED_TOKEN = "not-a-uuid";

export type PortalCall = {
  name: string;
  args: (token: string) => Record<string, unknown>;
};

/**
 * Read-only portal functions. With an unknown token these return HTTP 200 with
 * a `null` body — never another customer's payload, never an enumeration hint.
 */
export const PORTAL_READ_FUNCTIONS: PortalCall[] = [
  { name: "portal_customer_get", args: (t) => ({ _token: t }) },
  { name: "portal_customer_quotes", args: (t) => ({ _token: t }) },
  { name: "portal_customer_invoices", args: (t) => ({ _token: t }) },
  { name: "portal_customer_jobs", args: (t) => ({ _token: t }) },
  { name: "portal_customer_photos", args: (t) => ({ _token: t }) },
  { name: "portal_customer_documents", args: (t) => ({ _token: t }) },
  { name: "portal_get_quote", args: (t) => ({ _token: t }) },
];

/**
 * State-changing portal functions. With an unknown token these must raise
 * "Invalid token" (PostgREST maps the RAISE to HTTP 400) rather than silently
 * succeeding or touching any row.
 */
export const PORTAL_WRITE_FUNCTIONS: PortalCall[] = [
  { name: "portal_issue_otp", args: (t) => ({ _token: t, _email: "probe@example.test" }) },
  {
    name: "portal_accept_quote",
    args: (t) => ({
      _token: t,
      _name: "Probe",
      _email: "probe@example.test",
      _otp: "000000",
      _ip: "203.0.113.1",
      _ua: "regression-test",
    }),
  },
  {
    name: "portal_decline_quote",
    args: (t) => ({
      _token: t,
      _reason: "regression probe",
      _name: "Probe",
      _email: "probe@example.test",
      _otp: "000000",
      _ip: "203.0.113.1",
      _ua: "regression-test",
    }),
  },
  {
    name: "portal_request_changes",
    args: (t) => ({
      _token: t,
      _message: "regression probe",
      _name: "Probe",
      _email: "probe@example.test",
    }),
  },
  {
    name: "portal_update_selection",
    args: (t) => ({
      _token: t,
      _instance_id: FOREIGN_ID,
      _option_group_id: FOREIGN_ID,
      _option_id: FOREIGN_ID,
    }),
  },
];

/** Error text the portal functions raise for a token that resolves to nothing. */
export const INVALID_TOKEN_MESSAGE = "Invalid token";

/**
 * Privileged portal-adjacent surfaces that must stay closed to the anon role
 * even though the portal itself is unauthenticated.
 */
export const PORTAL_FORBIDDEN_FUNCTIONS: PortalCall[] = [
  { name: "portal_customer_rotate_token", args: () => ({ _customer_id: FOREIGN_ID }) },
  { name: "portal_publish_quote", args: () => ({ _quote_id: FOREIGN_ID, _actor: FOREIGN_ID }) },
];

/**
 * Tables that back the portal but must never be readable directly with the
 * anon key — the portal functions are the only sanctioned door.
 */
export const PORTAL_BACKING_TABLES = [
  "customers",
  "quotes",
  "quote_line_items",
  "invoices",
  "jobs",
  "job_photos",
  "job_documents",
  "portal_otp_challenges",
  "quote_actions",
] as const;

/** Keys in a customer payload whose values identify a specific customer. */
export const CUSTOMER_IDENTITY_KEYS = ["id", "email", "phone", "portal_token"] as const;

/** HTTP statuses that count as a refusal rather than a successful call. */
export function isPortalRefusal(status: number): boolean {
  return status === 400 || status === 401 || status === 403 || status === 404;
}

/** Collects every uuid appearing anywhere inside a portal payload. */
export function collectIds(value: unknown, found = new Set<string>()): Set<string> {
  const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (typeof value === "string") {
    if (UUID.test(value)) found.add(value.toLowerCase());
    return found;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectIds(item, found);
    return found;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) {
      collectIds(item, found);
    }
  }
  return found;
}
