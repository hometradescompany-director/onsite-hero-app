import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { classifyOtpFailure } from "../portal-audit";

const migration0007 = readFileSync(
  resolve(process.cwd(), "drizzle/migrations/0007_harden_portal_otp_and_document_uploads.sql"),
  "utf8",
);

describe("portal OTP hardening (lov_finding_425ece719da722a1)", () => {
  it("generates OTP codes with cryptographic gen_random_bytes, never random()", () => {
    expect(migration0007).toContain("extensions.gen_random_bytes(4)");
    expect(migration0007).not.toMatch(/\brandom\s*\(\s*\)/i);
  });

  it("enforces per-quote issue throttling and a 5-attempt lockout on portal_accept_quote", () => {
    expect(migration0007).toContain("ADD COLUMN IF NOT EXISTS failed_attempts integer NOT NULL DEFAULT 0");
    expect(migration0007).toContain("v_challenge.failed_attempts >= 5");
    expect(migration0007).toContain("v_challenge.failed_attempts + 1 >= 5");
    expect(migration0007).toContain("Too many failed attempts; request a new code");
  });

  it("keeps portal_pending_otp restricted to authenticated/service_role and revoked from anon", () => {
    expect(migration0007).toContain("REVOKE ALL ON FUNCTION public.portal_pending_otp(uuid) FROM PUBLIC, anon;");
    expect(migration0007).toContain("GRANT EXECUTE ON FUNCTION public.portal_pending_otp(uuid) TO authenticated, service_role;");
  });

  it("classifies lockout errors as code_locked without leaking raw details", () => {
    expect(classifyOtpFailure("Too many failed attempts; request a new code")).toBe("code_locked");
  });
});