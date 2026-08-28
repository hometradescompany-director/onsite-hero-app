import { describe, expect, it } from "vitest";
import { generateAtlasSnapshot } from "../v1/host";
import {
  ATLAS_SNAPSHOT_CONTRACT,
  SNAPSHOT_SCOPES,
  snapshotIsExpired,
  verifySnapshotHash,
} from "../v1/index";

const NOW = new Date("2026-08-28T12:00:00.000Z");

function ok(scopes: readonly string[]) {
  const result = generateAtlasSnapshot({ scopes, now: NOW });
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.snapshot;
}

describe("AtlasSnapshotAdapter/v1", () => {
  it("fails closed on an undeclared scope", () => {
    const result = generateAtlasSnapshot({ scopes: ["federation.topology", "customers.read"], now: NOW });
    expect(result).toMatchObject({ ok: false, error: "undeclared-scope", scope: "customers.read" });
  });

  it("refuses an empty scope set rather than defaulting to everything", () => {
    expect(generateAtlasSnapshot({ scopes: [], now: NOW })).toMatchObject({ ok: false, error: "no-scopes" });
  });

  it("emits only the sections the caller was granted", () => {
    const snapshot = ok(["federation.topology"]);
    expect(snapshot.sections.topology).toBeDefined();
    expect(snapshot.sections.edgeHealth).toBeUndefined();
    expect(snapshot.sections.openUncertainty).toBeUndefined();
  });

  it("is deterministic and hash-verifiable", () => {
    const a = ok([...SNAPSHOT_SCOPES]);
    const b = generateAtlasSnapshot({ scopes: [...SNAPSHOT_SCOPES].reverse(), now: new Date("2027-01-01") });
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    // Hash covers content, not the clock, so scope order and time do not move it.
    expect(a.contentHash).toBe(b.snapshot.contentHash);
    expect(verifySnapshotHash(a)).toBe(true);
  });

  it("detects tampering", () => {
    const snapshot = ok(["federation.topology"]);
    const tampered = { ...snapshot, sections: { topology: [] } } as typeof snapshot;
    expect(verifySnapshotHash(tampered)).toBe(false);
  });

  it("expires", () => {
    const snapshot = ok(["federation.topology"]);
    expect(snapshotIsExpired(snapshot, NOW)).toBe(false);
    expect(snapshotIsExpired(snapshot, new Date(NOW.getTime() + 3600_001))).toBe(true);
  });

  it("grants no authority and declares itself a derivative", () => {
    const snapshot = ok([...SNAPSHOT_SCOPES]);
    expect(snapshot.contract).toBe(ATLAS_SNAPSHOT_CONTRACT);
    expect(snapshot.grantsAuthority).toBe(false);
    expect(snapshot.provenance).toMatchObject({ truthOwner: "atlas", derivative: true });
    for (const entry of snapshot.sections.topology ?? []) expect(entry.grantsAuthority).toBe(false);
  });

  it("carries no raw handles, tokens, secrets or urls", () => {
    const serialized = JSON.stringify(ok([...SNAPSHOT_SCOPES]));
    // Prose may legitimately say "no production gateway token is issued";
    // what must never appear is secret MATERIAL or a credential assignment.
    expect(serialized).not.toMatch(/sb_(secret|publishable)_|eyJ[A-Za-z0-9_-]{10}/);
    expect(serialized).not.toMatch(/(secret|token|apikey|password|bearer)\s*[":=]\s*"[^"]/i);
    // Snapshot is metadata about edges, never a credential or an endpoint.
    expect(serialized).not.toMatch(/https?:\/\//);
  });

  it("preserves open uncertainty instead of flattening it away", () => {
    const snapshot = ok(["federation.open_uncertainty"]);
    const homeflow = (snapshot.sections.openUncertainty ?? []).find((e) => e.softwareId === "homeflow");
    expect(homeflow?.statements.join(" ")).toMatch(/no production gateway token/i);
  });
});
