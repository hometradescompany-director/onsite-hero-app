/**
 * Restricted surface manifest.
 *
 * Single source of truth for what the *anonymous* (unauthenticated) role is
 * allowed to reach through the Data API and Storage. The regression tests in
 * `__tests__/` assert reality still matches this manifest, so an accidental
 * GRANT or a bucket flipped to public fails CI instead of shipping.
 */

/**
 * Database functions intentionally callable by `anon`.
 *
 * Empty by design: the portal RPCs are now service-role only and reached
 * exclusively through the trusted server-function layer.
 */
export const ANON_CALLABLE_FUNCTIONS = [] as const;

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
  { name: "portal_get_quote", args: { _token: "00000000-0000-0000-0000-000000000000" } },
  {
    name: "portal_issue_otp",
    args: { _token: "00000000-0000-0000-0000-000000000000", _email: "probe@example.test" },
  },
  { name: "portal_customer_get", args: { _token: "00000000-0000-0000-0000-000000000000" } },
  { name: "portal_customer_photos", args: { _token: "00000000-0000-0000-0000-000000000000" } },
  { name: "portal_customer_documents", args: { _token: "00000000-0000-0000-0000-000000000000" } },
];

/** Storage buckets that must stay private (no unauthenticated object reads). */
export const PRIVATE_BUCKETS = [
  "avatars",
  "job-documents",
  "entity-attachments",
  "document-intake",
  "inspiration-uploads",
  "research-snapshots",
  "job-photos",
  "generated-documents",
] as const;

/** Buckets deliberately served publicly. Adding one here is a policy decision. */
export const PUBLIC_BUCKETS = [] as const;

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

/* ------------------------------------------------------------------ *
 * Authenticated-but-unprivileged surface
 *
 * Signing in is not authorisation. A user holding a valid session but no
 * staff/admin role must still be refused everything below. The manifest is
 * the contract; `authenticated-access.live.test.ts` proves reality matches.
 * ------------------------------------------------------------------ */

/**
 * Internal trigger/helper functions with EXECUTE revoked from `authenticated`.
 * Any signed-in caller — regardless of role — must be refused on privileges.
 */
export const AUTHENTICATED_FORBIDDEN_FUNCTIONS: ReadonlyArray<{
  name: string;
  args: Record<string, unknown>;
}> = [
  { name: "emit_attribute_event", args: {} },
  { name: "emit_cost_event", args: {} },
  { name: "emit_entity_attachment_event", args: {} },
  { name: "emit_entity_note_event", args: {} },
  { name: "emit_library_event", args: {} },
  { name: "emit_migration_map_event", args: {} },
  { name: "emit_relationship_event", args: {} },
  { name: "enforce_quote_lock", args: {} },
  { name: "enforce_customer_quote_column_scope", args: {} },
  { name: "handle_new_user", args: {} },
  { name: "snapshot_cost_change", args: {} },
  // Portal RPCs are service-role only: neither anon nor a signed-in session
  // may reach them through the Data API.
  { name: "portal_get_quote", args: { _token: "00000000-0000-0000-0000-000000000000" } },
  {
    name: "portal_issue_otp",
    args: { _token: "00000000-0000-0000-0000-000000000000", _email: "probe@example.test" },
  },
  { name: "portal_customer_get", args: { _token: "00000000-0000-0000-0000-000000000000" } },
  { name: "portal_customer_photos", args: { _token: "00000000-0000-0000-0000-000000000000" } },
  { name: "portal_customer_documents", args: { _token: "00000000-0000-0000-0000-000000000000" } },
  // Privileged SECURITY DEFINER work: EXECUTE revoked from `authenticated`,
  // reachable only through the trusted server-function layer (service role).
  {
    name: "merge_customers",
    args: {
      _source: "00000000-0000-0000-0000-000000000000",
      _target: "00000000-0000-0000-0000-000000000001",
    },
  },
  {
    name: "portal_customer_rotate_token",
    args: { _customer_id: "00000000-0000-0000-0000-000000000000" },
  },
  {
    name: "portal_publish_quote",
    args: {
      _quote_id: "00000000-0000-0000-0000-000000000000",
      _actor: "00000000-0000-0000-0000-000000000001",
    },
  },
  { name: "portal_pending_otp", args: { _quote_id: "00000000-0000-0000-0000-000000000000" } },
  { name: "resolve_or_create_property", args: { _address_line1: "1 Test St" } },
  { name: "resolve_or_create_property_ex", args: { _address_line1: "1 Test St" } },
  {
    name: "transfer_property_primary",
    args: {
      _property_id: "00000000-0000-0000-0000-000000000000",
      _customer_id: "00000000-0000-0000-0000-000000000001",
    },
  },
];

/**
 * Functions a signed-in user may *call* but which must refuse the work unless
 * the caller is staff. They raise inside the function body, so the assertion is
 * "errored, and the error names the role gate" — never a silent success.
 *
 * Empty by design: every staff-gated privileged RPC now has EXECUTE revoked
 * from `authenticated` and is refused on privileges instead.
 */
export const STAFF_GATED_FUNCTIONS: ReadonlyArray<{
  name: string;
  args: Record<string, unknown>;
  /** Lowercased fragment expected in the refusal message. */
  denialFragment: string;
}> = [];


/**
 * Tables whose every SELECT policy is staff/admin-only (or `false`). A
 * non-staff session must see zero rows or be refused outright — there is no
 * legitimate customer-owned row in any of them.
 */
export const NON_STAFF_UNREADABLE_TABLES = [
  "gateway_tokens",
  "portal_otp_challenges",
  "system_events",
  "permission_checks",
  "cost_history",
] as const;

/**
 * Tables readable by a signed-in user only for rows they own. The live test
 * asserts every returned row carries the caller's id in the ownership column.
 */
export const OWNER_SCOPED_TABLES: ReadonlyArray<{
  table: string;
  ownerColumn: string;
}> = [
  { table: "user_roles", ownerColumn: "user_id" },
  { table: "profiles", ownerColumn: "id" },
  { table: "customers", ownerColumn: "user_id" },
];

/** Buckets that must never serve or list objects to a non-owner session. */
export const NON_STAFF_UNLISTABLE_BUCKETS = PRIVATE_BUCKETS;

/** True when a PostgREST body reports a privilege/role refusal. */
export function isPrivilegeDenial(body: string): boolean {
  const b = body.toLowerCase();
  return (
    b.includes("permission denied") ||
    b.includes("not allowed") ||
    b.includes("forbidden") ||
    b.includes("does not exist") || // EXECUTE revoked → function not exposed
    // PGRST202: the function is not reachable through the Data API at all,
    // a stronger refusal than a permission denial.
    b.includes("pgrst202") ||
    b.includes("schema cache")
  );
}
