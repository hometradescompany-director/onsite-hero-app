import { describe, expect, it } from "vitest";
import {
  PORTAL_AUDIT_EVENTS,
  classifyOtpFailure,
  maskEmail,
  tokenFingerprint,
} from "../lib/portal-audit";
import { KNOWN_EVENT_NAMES } from "@/modules/steward/lib/registry";

const TOKEN = "3f1b1f6e-2b7e-4a2e-9c1d-0b0d1a2c3d4e";

describe("portal audit helpers", () => {
  it("registers every audit event name in the canonical registry", () => {
    for (const name of Object.values(PORTAL_AUDIT_EVENTS)) {
      expect(KNOWN_EVENT_NAMES).toContain(name);
    }
  });

  it("fingerprints tokens deterministically without revealing them", async () => {
    const fp = await tokenFingerprint(TOKEN);
    expect(fp).toMatch(/^[0-9a-f]{16}$/);
    expect(fp).toBe(await tokenFingerprint(TOKEN));
    expect(TOKEN).not.toContain(fp);
    expect(fp).not.toBe(await tokenFingerprint(`${TOKEN}x`));
  });

  it("masks emails to first initial plus domain", () => {
    expect(maskEmail("jarrod@example.com")).toBe("j***@example.com");
    expect(maskEmail("nope")).toBe("***");
    expect(maskEmail(null)).toBeNull();
    expect(maskEmail("")).toBeNull();
  });

  it("classifies OTP failures coarsely and never echoes the message", () => {
    expect(classifyOtpFailure("Code expired at 10:00")).toBe("code_expired");
    expect(classifyOtpFailure("Invalid code 123456")).toBe("code_invalid");
    expect(classifyOtpFailure("no pending otp")).toBe("no_pending_code");
    expect(classifyOtpFailure("Forbidden")).toBe("not_authorised");
    expect(classifyOtpFailure("boom 999111")).toBe("unknown");
  });
});
