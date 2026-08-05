/**
 * Restricted surface manifest.
 *
 * Single source of truth for what the *anonymous* (unauthenticated) role is
 * allowed to reach through the Data API and Storage. The regression tests in
 * `__tests__/` assert reality still matches this manifest, so an accidental
 * GRANT or a bucket flipped to public fails CI instead of shipping.
 */

/** Database functions intentionally callable by `anon` (token-gated portal). */
export const ANON_CALLABLE_FUNCTIONS = [
  "portal_get_quote",
  "portal_accept_quote",
  "portal_decline_quote",
  "portal_request_changes",
  "portal_update_selection",
  "portal_issue_otp",
  "portal_customer_get",
  "portal_customer_jobs",
  "portal_customer_quotes",
  "portal_customer_invoices",
  "portal_customer_photos",
  "portal_customer_documents",
  "portal_customer_record_view",
] as const;

/**
 * Privileged functions that must NEVER be callable by `anon`.
 * Each entry carries a payload safe to send: the call must be refused on
 * privileges before any argument is interpreted.
 */
export const ANON_FORBIDDEN_FUNCTIONS: ReadonlyArray<{
  name: string;
  args: Record<string, unknown>;
}> = [
  { name: "is_staff", args: { _user_id: "00000000-0000-0000-0000-000000000000" } },
  { name: "has_role", args: { _user_id: "00000000-0000-0000-0000-000000000000", _role: "owner" } },
  { name: "has_permission", args: { _user_id: "00000000-0000-0000-0000-000000000000", _permission_key: "x" } },
  {
    name: "merge_customers",
    args: {
      _source: "00000000-0000-0000-0000-000000000000",
      _target: "00000000-0000-0000-0000-000000000001",
    },
  },
  {
    name: "transfer_property_primary",
    args: {
      _property_id: "00000000-0000-0000-0000-000000000000",
      _customer_id: "00000000-0000-0000-0000-000000000001",
    },
  },
  { name: "resolve_or_create_property", args: { _address_line1: "1 Test St" } },
  { name: "resolve_or_create_property_ex", args: { _address_line1: "1 Test St" } },
  {
    name: "portal_publish_quote",
    args: {
      _quote_id: "00000000-0000-0000-0000-000000000000",
      _actor: "00000000-0000-0000-0000-000000000001",
    },
  },
  {
    name: "portal_customer_rotate_token",
    args: { _customer_id: "00000000-0000-0000-0000-000000000000" },
  },
];

/** Storage buckets that must stay private (no unauthenticated object reads). */
export const PRIVATE_BUCKETS = [
  "avatars",
  "job-documents",
  "entity-attachments",
  "document-intake",
  "inspiration-uploads",
  "research-snapshots",
] as const;

/** Buckets deliberately served publicly. Adding one here is a policy decision. */
export const PUBLIC_BUCKETS = ["job-photos"] as const;

/** Tables that must return no rows to an unauthenticated reader. */
export const ANON_UNREADABLE_TABLES = [
  "customers",
  "quotes",
  "invoices",
  "jobs",
  "profiles",
  "user_roles",
  "quote_snapshots",
  "portal_otp_challenges",
  "gateway_tokens",
  "system_events",
] as const;

/** HTTP statuses PostgREST/Storage use to refuse an unauthorized caller. */
export const REFUSAL_STATUSES = [401, 403, 404, 400] as const;

export function isRefusal(status: number): boolean {
  return (REFUSAL_STATUSES as readonly number[]).includes(status);
}
