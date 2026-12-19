// Regression tests for the security findings selected on 2026-12-19.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseSwarmHandoffInput, SWARM_HANDOFF_WORK_KINDS } from "@/modules/gateway/lib/swarm-handoff-bounds";
import { addressFingerprint, heroCachePath, loadCachedHero } from "@/modules/customer-portal/lib/street-view-cache";
import { executeRun } from "@/modules/diamond/lib/executor";
import { DEFAULT_ENVELOPE, type DiamondActors, type DiamondTarget } from "@/modules/diamond/types";

describe("work handed to Swarm is bounded", () => {
  const ok = { work_kind: SWARM_HANDOFF_WORK_KINDS[0], subject_ref: "agent:abc12345" };

  it("accepts a listed work kind with small flat parameters", () => {
    expect(parseSwarmHandoffInput({ ...ok, parameters: { priority: 2, dry_run: true, note: "short" } })).toEqual({
      ...ok,
      parameters: { priority: 2, dry_run: true, note: "short" },
    });
  });

  it("refuses a work kind that is not on the list, even when well formed", () => {
    expect(() => parseSwarmHandoffInput({ ...ok, work_kind: "data.export" })).toThrow();
  });

  it("refuses nested, oversized or badly named parameters and extra fields", () => {
    expect(() => parseSwarmHandoffInput({ ...ok, parameters: { nested: { anything: 1 } } })).toThrow();
    expect(() => parseSwarmHandoffInput({ ...ok, parameters: { note: "x".repeat(201) } })).toThrow();
    expect(() => parseSwarmHandoffInput({ ...ok, parameters: { "Bad Key": 1 } })).toThrow();
    const many = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`k${i}`, i]));
    expect(() => parseSwarmHandoffInput({ ...ok, parameters: many })).toThrow();
    expect(() => parseSwarmHandoffInput({ ...ok, target_url: "https://elsewhere.example" })).toThrow();
  });

  it("refuses a subject that is not an opaque reference", () => {
    expect(() => parseSwarmHandoffInput({ ...ok, subject_ref: "Jane Smith" })).toThrow();
  });
});

describe("portal property imagery is requested once, then served from storage", () => {
  const image = new Uint8Array(2048).fill(7);

  it("makes no paid request on the second visit", async () => {
    const store = new Map<string, Uint8Array>();
    let paid = 0;
    const deps = {
      read: async (p: string) => store.get(p) ?? null,
      write: async (p: string, b: Uint8Array) => { store.set(p, b); return true; },
      fetchImage: async () => { paid++; return { available: true as const, bytes: image, panoId: "p1" }; },
    };
    const path = heroCachePath("property-11111111-1111-1111-1111-111111111111", "hero", await addressFingerprint("1 Test St, Town"));
    const first = await loadCachedHero(path, deps);
    const second = await loadCachedHero(path, deps);
    const third = await loadCachedHero(path, deps);
    expect(first.available && second.available && third.available).toBe(true);
    expect(paid).toBe(1);
    expect(second).toMatchObject({ fromCache: true });
  });

  it("does not store a missing-imagery answer as an image", async () => {
    const store = new Map<string, Uint8Array>();
    const out = await loadCachedHero("street-view/x", {
      read: async () => null,
      write: async (p, b) => { store.set(p, b); return true; },
      fetchImage: async () => ({ available: false, reason: "no_imagery" }),
    });
    expect(out).toEqual({ available: false, reason: "no_imagery" });
    expect(store.size).toBe(0);
  });

  it("builds storage paths only from record ids, never caller text", async () => {
    const fp = await addressFingerprint("1 Test St");
    expect(() => heroCachePath("../../other", "hero", fp)).toThrow();
    expect(() => heroCachePath("customer-", "hero", fp)).toThrow();
    expect(await addressFingerprint(" 1  TEST st ")).toBe(fp);
    expect(await addressFingerprint("2 Test St")).not.toBe(fp);
  });
});

describe("a Diamond run stops when permission is withdrawn mid-run", () => {
  const OPERATOR = "11111111-1111-1111-1111-111111111111";
  const actors: DiamondActors = { operatorUserId: OPERATOR, agentId: "agent.diamond.v1", operatorRoles: ["owner"] };
  const target = (over: Partial<DiamondTarget> = {}): DiamondTarget => ({
    id: "t1",
    label: "Atlas preview",
    enabled: true,
    scope: { includeHosts: ["atlas.example.com"], excludeHosts: [], includePaths: [], excludePaths: [] },
    attestation: {
      basis: "self_owned",
      statement: "I own and operate this deployment.",
      attestedByUserId: OPERATOR,
      attestedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    },
    ...over,
  });
  const envelope = { ...DEFAULT_ENVELOPE, minIntervalMs: 0 } as typeof DEFAULT_ENVELOPE;
  const respond = async () => ({
    status: 200,
    headers: { "strict-transport-security": "max-age=31536000" },
    contentLength: null,
    finalUrl: "https://atlas.example.com/",
  });
  const probeIds = ["headers.hsts", "headers.hsts", "headers.hsts"] as never;

  it("sends nothing further once the permission is revoked", async () => {
    let requests = 0;
    let checks = 0;
    const out = await executeRun(
      {
        target: target(), actors, origin: "https://atlas.example.com", probeIds, envelope, emergencyStop: false,
        // Permission is on file for the first probe, revoked before the second.
        refreshTarget: async () => (++checks === 1 ? target() : target({ attestation: null })),
      },
      async () => { requests++; return respond(); },
    );
    expect(requests).toBe(1);
    expect(out.results.slice(1).every((r) => r.outcome === "refused")).toBe(true);
    expect(out.refusals.length).toBeGreaterThan(0);
  });

  it("halts the run when permission cannot be confirmed", async () => {
    let requests = 0;
    const out = await executeRun(
      {
        target: target(), actors, origin: "https://atlas.example.com", probeIds, envelope, emergencyStop: false,
        refreshTarget: async () => { throw new Error("database unavailable"); },
      },
      async () => { requests++; return respond(); },
    );
    expect(requests).toBe(0);
    expect(out.aborted).toBe(true);
    expect(out.results).toHaveLength(1);
  });
});

describe("database rules for invoices, the payment ledger and the organisation resolver", () => {
  const sql = readFileSync("drizzle/migrations/0021_invoice_price_and_ledger_authority.sql", "utf8");

  it("requires discount authority to lower an invoice total", () => {
    expect(sql).toMatch(/_total_drop > 0[\s\S]*has_permission\(auth\.uid\(\), 'quote\.approve_discount'\)[\s\S]*RAISE EXCEPTION/);
    expect(sql).toMatch(/_balance_drop > _total_drop/);
  });

  it("guards every signed-in write to the payment ledger", () => {
    expect(sql).toMatch(/BEFORE INSERT OR UPDATE OR DELETE ON public\.invoice_payments/);
    expect(sql).toMatch(/guard_invoice_payment_ledger[\s\S]*has_permission\(auth\.uid\(\), 'invoice\.record_payment'\)/);
  });

  it("removes the organisation resolver from the signed-in surface", () => {
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.entity_organisation_id\(text, uuid\) FROM PUBLIC, anon, authenticated/);
  });

  it("checks the payment permission in the payment tool before any ledger write", () => {
    const tool = readFileSync("src/lib/mcp/tools/record-invoice-payment.ts", "utf8");
    expect(tool.indexOf("paymentDecisionAllows(decisionRow)")).toBeGreaterThan(-1);
    expect(tool.indexOf("paymentDecisionAllows(decisionRow)")).toBeLessThan(tool.indexOf('.from("invoice_payments").insert'));
  });
});
