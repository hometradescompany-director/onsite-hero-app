// Security / authority boundary pass for Eyes.
//
// These are structural tests. They assert properties of the SOURCE, not of one
// code path, because the invariant being defended ("Eyes cannot write, cannot
// read the operational database, and cannot see personal data") must hold for
// every future file in the module, not just the ones that exist today.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createStandaloneHost,
  ATLAS_HOST_CONTRACT,
} from "@/contracts/atlas-host-contract.v1";

const EYES_ROOT = join(process.cwd(), "src/modules/eyes");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      return entry === "__tests__" ? [] : sourceFiles(full);
    }
    return full.endsWith(".ts") || full.endsWith(".tsx") ? [full] : [];
  });
}

describe("Eyes cannot reach the operational database", () => {
  const files = sourceFiles(EYES_ROOT);

  it("finds source files to check", () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it("imports no Supabase client anywhere in the module", () => {
    const offenders = files.filter((f) => {
      const src = readFileSync(f, "utf8");
      return /from ["']@\/integrations\/supabase/.test(src) || /supabaseAdmin/.test(src);
    });
    expect(offenders).toEqual([]);
  });

  it("declares no SQL and no table writes", () => {
    const offenders = files.filter((f) =>
      /\b(insert into|update .* set|delete from|\.rpc\(|\.from\()/i.test(readFileSync(f, "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});

describe("the read-only contract has no escape hatch", () => {
  it("the adapter interface declares exactly two callable members", () => {
    const src = readFileSync(join(EYES_ROOT, "contracts/observation-adapter.v1.ts"), "utf8");
    const iface = src.slice(
      src.indexOf("export interface ObservationAdapterV1"),
      src.indexOf("Structural read-only guard"),
    );
    // observe() and freshness() — nothing else may be callable.
    const callables = iface.match(/^\s{2}\w+\(/gm) ?? [];
    expect(callables.map((c) => c.trim().replace("(", "")).sort()).toEqual([
      "freshness",
      "observe",
    ]);
  });
});

describe("Alice Chess host boundary", () => {
  it("never leaks the guest's domain into Atlas", () => {
    const src = readFileSync(
      join(process.cwd(), "src/contracts/atlas-host-contract.v1.ts"),
      "utf8",
    );
    // The contract must stay domain-blind. If chess vocabulary appears here,
    // Alice Chess has stopped being a guest and become an Atlas module.
    const body = src.split("export const ATLAS_HOST_CONTRACT")[1] ?? "";
    for (const term of ["board", "piece", "checkmate", "pawn", "chessmove"]) {
      // Word-boundary so ordinary words like `remove` are not false positives.
      expect(new RegExp(`\\b${term}\\b`, "i").test(body)).toBe(false);
    }
  });

  it("runs fully standalone, proving Atlas is optional", async () => {
    const host = createStandaloneHost("alice-chess");
    expect(host.contract).toBe(ATLAS_HOST_CONTRACT);

    await host.storage.put("state/current", { turn: 3 });
    expect(await host.storage.get("state/current")).toEqual({ turn: 3 });
    expect(await host.storage.list("state/")).toEqual(["state/current"]);

    const principal = await host.identity.current();
    expect(principal?.verified).toBe(false);
    // No Atlas to sign in to — an honest null, not a fabricated session.
    expect(await host.identity.requestSignIn()).toBeNull();

    await host.provenance.record({
      eventName: "game.completed",
      occurredAt: new Date().toISOString(),
      detail: { duration_seconds: 412 },
      standing: "observed",
    });
    expect(await host.provenance.history("game.", 10)).toHaveLength(1);
  });

  it("exposes no database handle or table name to the guest", () => {
    const host = createStandaloneHost("alice-chess");
    expect(Object.keys(host).sort()).toEqual([
      "contract",
      "guestId",
      "identity",
      "provenance",
      "storage",
    ]);
  });
});
