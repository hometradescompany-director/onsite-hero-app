import { describe, expect, it } from "vitest";
import {
  ANON_CALLABLE_FUNCTIONS,
  ANON_FORBIDDEN_FUNCTIONS,
  ANON_UNREADABLE_TABLES,
  PRIVATE_BUCKETS,
  PUBLIC_BUCKETS,
  isRefusal,
} from "../restricted-surface";

describe("restricted surface manifest", () => {
  it("never lists a function as both anon-callable and forbidden", () => {
    const allowed = new Set<string>(ANON_CALLABLE_FUNCTIONS);
    const overlap = ANON_FORBIDDEN_FUNCTIONS.filter((fn) => allowed.has(fn.name));
    expect(overlap).toEqual([]);
  });

  it("only exposes token-gated portal functions to anon", () => {
    for (const name of ANON_CALLABLE_FUNCTIONS) {
      expect(name.startsWith("portal_")).toBe(true);
    }
  });

  it("never lists a bucket as both public and private", () => {
    const publicBuckets = new Set<string>(PUBLIC_BUCKETS);
    expect(PRIVATE_BUCKETS.filter((b) => publicBuckets.has(b))).toEqual([]);
  });

  it("keeps identity, credential and audit tables closed to anon reads", () => {
    for (const table of ["profiles", "user_roles", "gateway_tokens", "portal_otp_challenges"]) {
      expect(ANON_UNREADABLE_TABLES).toContain(table);
    }
  });

  it("treats only refusal statuses as refusals", () => {
    expect(isRefusal(401)).toBe(true);
    expect(isRefusal(403)).toBe(true);
    expect(isRefusal(404)).toBe(true);
    expect(isRefusal(200)).toBe(false);
    expect(isRefusal(500)).toBe(false);
  });
});
