// Regression cover for the third set of selected findings, 26 December 2026.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { isRegisteredHandoffSubject } from "@/modules/gateway/lib/swarm-handoff-bounds";
import { heroClaimPath, loadCachedHero } from "@/modules/customer-portal/lib/street-view-cache";

describe("Swarm hand-off subject", () => {
  it("passes only a registered, enabled identity", () => {
    expect(isRegisteredHandoffSubject([{ enabled: true }], null)).toBe(true);
    expect(isRegisteredHandoffSubject([{ enabled: false }, { enabled: true }], null)).toBe(true);
  });
  it("refuses unknown, disabled, malformed and failed lookups", () => {
    expect(isRegisteredHandoffSubject([], null)).toBe(false);
    expect(isRegisteredHandoffSubject([{ enabled: false }], null)).toBe(false);
    expect(isRegisteredHandoffSubject([{ enabled: "true" }], null)).toBe(false);
    expect(isRegisteredHandoffSubject(null, null)).toBe(false);
    expect(isRegisteredHandoffSubject([{ enabled: true }], { message: "db down" })).toBe(false);
  });
});

describe("Street View paid request", () => {
  const path = "street-view/property-x/hero-0000000000000000.jpg";
  it("is never made a second time when the image could not be stored", async () => {
    const claimed = new Set<string>();
    let paid = 0;
    const deps = {
      read: async () => null,
      write: async () => false,
      claim: async (p: string) => { if (claimed.has(p)) return false; claimed.add(p); return true; },
      fetchImage: async (claimPaid: () => Promise<boolean>) => {
        if (!(await claimPaid())) return { available: false as const, reason: "unavailable" as const };
        paid++;
        return { available: true as const, bytes: new Uint8Array(2048), panoId: null };
      },
    };
    expect((await loadCachedHero(path, deps)).available).toBe(true);
    expect((await loadCachedHero(path, deps)).available).toBe(false);
    expect((await loadCachedHero(path, deps)).available).toBe(false);
    expect(paid).toBe(1);
    expect([...claimed]).toEqual([heroClaimPath(path)]);
  });
  it("treats a failing claim as taken", async () => {
    let paid = 0;
    const out = await loadCachedHero(path, {
      read: async () => null,
      write: async () => true,
      claim: async () => { throw new Error("storage down"); },
      fetchImage: async (claimPaid) => {
        if (!(await claimPaid())) return { available: false, reason: "unavailable" };
        paid++;
        return { available: true, bytes: new Uint8Array(2048), panoId: null };
      },
    });
    expect(out.available).toBe(false);
    expect(paid).toBe(0);
  });
});

describe("Event log", () => {
  it("does not write a caller-supplied event name or pillar to the logs", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.doMock("@/integrations/supabase/client.server", () => ({
      supabaseAdmin: { from: () => ({ insert: () => ({ select: async () => ({ data: [], error: null }) }) }) },
    }));
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents({ name: "someone@example.com", pillar: "private-pillar-text" } as never);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain("someone@example.com");
    expect(logged).not.toContain("private-pillar-text");
    warn.mockRestore();
  });
});

describe("Steward scoring authority", () => {
  const src = readFileSync("src/modules/steward-induction/lib/induction.functions.ts", "utf8");
  it("requires the owner to change thresholds and refuses self-evidence", () => {
    expect(src).toContain("Owner required to change readiness thresholds");
    expect(src).toContain("You cannot record steward evidence about yourself");
  });
});
