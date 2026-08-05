import { describe, expect, it } from "vitest";
import {
  ANON_CALLABLE_FUNCTIONS,
  ANON_FORBIDDEN_FUNCTIONS,
  AUTHENTICATED_FORBIDDEN_FUNCTIONS,
  NON_STAFF_UNLISTABLE_BUCKETS,
  NON_STAFF_UNREADABLE_TABLES,
  OWNER_SCOPED_TABLES,
  PRIVATE_BUCKETS,
  PUBLIC_BUCKETS,
  STAFF_GATED_FUNCTIONS,
  isPrivilegeDenial,
} from "../restricted-surface";

describe("authenticated surface manifest", () => {
  it("never lists a function as both anon-callable and forbidden to authenticated", () => {
    const anonOk = new Set<string>(ANON_CALLABLE_FUNCTIONS);
    const overlap = AUTHENTICATED_FORBIDDEN_FUNCTIONS.filter((fn) =>
      anonOk.has(fn.name),
    );
    expect(overlap).toEqual([]);
  });

  it("keeps forbidden and staff-gated function sets disjoint", () => {
    const forbidden = new Set(
      AUTHENTICATED_FORBIDDEN_FUNCTIONS.map((f) => f.name),
    );
    expect(STAFF_GATED_FUNCTIONS.filter((f) => forbidden.has(f.name))).toEqual(
      [],
    );
  });

  it("treats every anon-forbidden privileged function as at least staff-gated for sessions", () => {
    const covered = new Set([
      ...AUTHENTICATED_FORBIDDEN_FUNCTIONS.map((f) => f.name),
      ...STAFF_GATED_FUNCTIONS.map((f) => f.name),
      // Signed-in-only helpers with no role gate by design.
      "is_staff",
      "has_role",
      "has_permission",
      "resolve_or_create_property",
      "resolve_or_create_property_ex",
      "transfer_property_primary",
    ]);
    for (const fn of ANON_FORBIDDEN_FUNCTIONS) {
      expect(covered.has(fn.name), `${fn.name} unclassified`).toBe(true);
    }
  });

  it("requires a denial fragment for every staff-gated function", () => {
    for (const fn of STAFF_GATED_FUNCTIONS) {
      expect(fn.denialFragment.length).toBeGreaterThan(0);
      expect(fn.denialFragment).toBe(fn.denialFragment.toLowerCase());
    }
  });

  it("never marks an owner-scoped table as fully unreadable", () => {
    const unreadable = new Set<string>(NON_STAFF_UNREADABLE_TABLES);
    expect(OWNER_SCOPED_TABLES.filter((t) => unreadable.has(t.table))).toEqual(
      [],
    );
  });

  it("keeps credential and audit tables unreadable by non-staff sessions", () => {
    for (const table of ["gateway_tokens", "portal_otp_challenges", "system_events"]) {
      expect(NON_STAFF_UNREADABLE_TABLES).toContain(table);
    }
  });

  it("closes every private bucket to non-staff sessions and none of the public ones", () => {
    expect([...NON_STAFF_UNLISTABLE_BUCKETS]).toEqual([...PRIVATE_BUCKETS]);
    const publicBuckets = new Set<string>(PUBLIC_BUCKETS);
    expect(
      NON_STAFF_UNLISTABLE_BUCKETS.filter((b) => publicBuckets.has(b)),
    ).toEqual([]);
  });

  it("recognises privilege denials without matching successful payloads", () => {
    expect(isPrivilegeDenial("permission denied for function emit_cost_event")).toBe(true);
    expect(isPrivilegeDenial("Quote is locked; Forbidden")).toBe(true);
    expect(isPrivilegeDenial('{"code":"PGRST202","message":"function does not exist"}')).toBe(true);
    expect(isPrivilegeDenial('{"ok":true}')).toBe(false);
  });
});
