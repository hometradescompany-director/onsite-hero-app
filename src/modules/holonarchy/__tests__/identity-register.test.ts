// Derived identity register + derived deferred guard — regression coverage.
import { describe, expect, it } from "vitest";

import { SUBJECTS } from "../subjects";
import {
  ARCHITECTURE_IDENTITY_REGISTER,
  identityById,
  identityRegisterViolations,
  seedState,
} from "../seeds/identities";
import { SEED_REGISTER, seedById } from "../seeds";
import { DEFERRED_SEEDS, derivedDeferredSeedLiterals, evaluateHardStops } from "../rehearsal/hard-stops";
import type { MigrationItem } from "../types";
import { declared } from "../types";
import { ev } from "../subjects";

function item(overrides: Partial<MigrationItem>): MigrationItem {
  return {
    id: "mi.test",
    classification: "RECONCILE",
    subjects: [],
    whatChanges: "A bounded documentation reconciliation.",
    why: "Observed reality and the written record disagree.",
    evidence: [ev("e.test", "src/modules/diamond/DOCTRINE.md", "Observed in repository.")],
    architecturalLayerAffected: "implementation",
    truthOwnerBefore: declared("atlas", { source: "test", confidence: "observed" }),
    truthOwnerAfter: declared("atlas", { source: "test", confidence: "observed" }),
    backwardsCompatibility: "No consumer contract changes.",
    dependencies: [],
    runtimeRisk: "none",
    rollbackStrategy: "Revert the record edit; no runtime state changes.",
    unresolvedQuestions: [],
    implementationAuthority: "inspection_only",
    ...overrides,
  };
}

describe("architecture identity register", () => {
  it("represents every audited SUBJECTS identity exactly once", () => {
    expect(identityRegisterViolations()).toEqual([]);
    expect(ARCHITECTURE_IDENTITY_REGISTER).toHaveLength(SUBJECTS.length);
    const ids = ARCHITECTURE_IDENTITY_REGISTER.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(SUBJECTS.map((s) => s.id));
  });

  it("contains no phantom audited identity", () => {
    const subjectIds = new Set(SUBJECTS.map((s) => s.id));
    for (const record of ARCHITECTURE_IDENTITY_REGISTER) {
      expect(subjectIds.has(record.id)).toBe(true);
    }
  });

  it("links the Diamond identity to its bounded seed state and deferred successor", () => {
    const diamond = identityById("diamond")!;
    expect(diamond.seedStates).toContain("seed.diamond-bounded-interface");
    expect(diamond.observedImplementation).toEqual(
      expect.objectContaining({ kind: "known" }),
    );
    expect(diamond.hasDeferredSuccessor).toBe(true);
  });
});

describe("diamond seed state split", () => {
  it("records the bounded interface as established", () => {
    const bounded = seedById("seed.diamond-bounded-interface")!;
    expect(bounded.standing).toBe("established");
    expect(bounded.observedImplementation.kind).toBe("known");
    expect(seedState("seed.diamond-bounded-interface")!.guardedAsDeferred).toBe(false);
  });

  it("records runtime expansion as deferred and linked as successor", () => {
    const bounded = seedById("seed.diamond-bounded-interface")!;
    expect(bounded.successor).toEqual(
      expect.objectContaining({ kind: "known", value: "seed.diamond-runtime-expansion" }),
    );
    const expansion = seedById("seed.diamond-runtime-expansion")!;
    expect(expansion.standing).toBe("deferred");
    expect(expansion.runtimeCeiling).toBe("no_runtime");
    expect(expansion.predecessor).toEqual(
      expect.objectContaining({ kind: "known", value: "seed.diamond-bounded-interface" }),
    );
  });
});

describe("derived deferred guard", () => {
  it("guards runtime expansion but never the bounded Diamond identity", () => {
    expect(DEFERRED_SEEDS.has("diamond-runtime-expansion")).toBe(true);
    expect(DEFERRED_SEEDS.has("diamond-bounded-interface")).toBe(false);
    expect(DEFERRED_SEEDS.has("diamond")).toBe(false);
  });

  it("cannot drift away from the current seed records", () => {
    const derived = derivedDeferredSeedLiterals();
    expect([...DEFERRED_SEEDS].sort()).toEqual([...derived].sort());
    for (const literal of DEFERRED_SEEDS) {
      const owners = SEED_REGISTER.filter((s) => s.aliases.includes(literal));
      expect(owners.length, literal).toBeGreaterThan(0);
      for (const owner of owners) {
        expect(["deferred", "unresolved_but_guarded"], owner.id).toContain(owner.standing);
      }
    }
  });

  it("derives nothing from a record that is no longer deferred", () => {
    const derived = derivedDeferredSeedLiterals([
      { standing: "deferred", aliases: ["once-deferred"] },
      { standing: "established", aliases: ["once-deferred"] },
      { standing: "unresolved_but_guarded", aliases: ["unresolved"] },
      { standing: "deferred", aliases: ["still-deferred"] },
    ]);
    expect([...derived]).toEqual(["unresolved", "still-deferred"]);
  });

  it("withholds a migration touching runtime expansion", () => {
    const findings = evaluateHardStops(item({ subjects: ["diamond-runtime-expansion"] }));
    const codes = findings.map((f) => f.code);
    expect(codes).toContain("DEFERRED_SEED_WOULD_ACTIVATE");
  });

  it("does not withhold a bounded Diamond item by the deferred-seed guard", () => {
    const findings = evaluateHardStops(item({ subjects: ["diamond"] }));
    expect(findings.map((f) => f.code)).not.toContain("DEFERRED_SEED_WOULD_ACTIVATE");
  });
});
