import { describe, expect, it } from "vitest";

import { DEFERRED_SEEDS } from "../rehearsal/hard-stops";
import {
  SEED_REGISTER,
  coverageSummary,
  divergentSeeds,
  seedByAlias,
  seedById,
  seedCoverage,
  SEED_PROMOTION_RECEIPTS,
  SEED_TRANSITIONS,
  promotionForSeed,
  transitionsForSeed,
  GUARD_SOURCE,
  deferralEvidence,
  unevidencedDeferrals,
  circularEvidenceSeeds,
  requiresSeedGuard,
} from "../seeds";

describe("deferred seed register — provenance", () => {
  it("gives every seed a stable id, a name and provenance or an explicitly unresolved standing", () => {
    for (const seed of SEED_REGISTER) {
      expect(seed.id.startsWith("seed.")).toBe(true);
      expect(seed.name.length).toBeGreaterThan(0);
      for (const e of seed.sourceRecords) expect(e.source.length).toBeGreaterThan(0);
      if (seed.sourceRecords.length === 0) {
        expect(deferralEvidence(seed), seed.id).toBe("unresolved_but_guarded");
      }
    }
  });

  it("keeps ids and aliases unique across the register", () => {
    const ids = SEED_REGISTER.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const aliases = SEED_REGISTER.flatMap((s) => s.aliases);
    expect(new Set(aliases).size).toBe(aliases.length);
  });

  it("resolves seeds by id and by alias, including recovered incubation identities", () => {
    expect(seedById("seed.diamond-runtime-expansion")?.name).toContain("Diamond");
    expect(seedByAlias("threshold-guardian")?.id).toBe("seed.threshold-guardian");
    expect(seedByAlias("saint-nick")?.id).toBe("seed.saint-nick-protocol");
    expect(seedByAlias("conversation-as-graph")?.id).toBe("seed.conversation-as-graph");
    expect(seedById("seed.nonexistent")).toBeUndefined();
  });
});

describe("deferred seed register — no inferred promotion", () => {
  it("never records a successor or transition receipt as known without evidence", () => {
    for (const seed of SEED_REGISTER) {
      if (seed.successor.kind === "known") {
        expect(seed.successor.provenance.source.length).toBeGreaterThan(0);
      }
      if (seed.transitionReceipt.kind === "known") {
        expect(seed.transitionReceipt.provenance.source.length).toBeGreaterThan(0);
      }
    }
  });

  it("only establishes standing where a human promotion receipt or establishment transition exists", () => {
    for (const seed of SEED_REGISTER) {
      if (!requiresSeedGuard(seed)) {
        expect(seed.transitionReceipt.kind).toBe("known");
        const promotion = SEED_PROMOTION_RECEIPTS.find((r) => r.seedId === seed.id);
        const establishment = SEED_TRANSITIONS.find(
          (transition) => transition.seedId === seed.id && transition.kind === "establishment",
        );
        expect(promotion ?? establishment, seed.id).toBeDefined();
        expect((promotion ?? establishment)!.decisionActor.length).toBeGreaterThan(0);
      }
      if (seed.observedImplementation.kind === "known" && seed.transitionReceipt.kind !== "known") {
        expect(requiresSeedGuard(seed)).toBe(true);
      }
    }
  });

  it("records the HUD as promoted and Diamond's bounded interface under its own identity", () => {
    const hud = seedById("seed.wearable-hud")!;
    expect(hud.alignment).toBe("aligned_implemented");
    expect(promotionForSeed("seed.wearable-hud")?.decisionActor).toBe("Jarrod Cobb");

    const iface = seedById("seed.diamond-bounded-interface")!;
    expect(iface.standing).toBe("established");
    expect(iface.alignment).toBe("aligned_implemented");
    expect(promotionForSeed("seed.diamond-bounded-interface")?.corrects).toBe(
      "PROM-DIAMOND-2026-09-08",
    );
  });

  it("surfaces every observed implementation that outruns its unreconciled seed record", () => {
    expect(divergentSeeds().map((seed) => seed.id).sort()).toEqual([
      "seed.atlas-knowledge-contract",
      "seed.google-cloud-incubation",
      "seed.saint-nick-protocol",
    ]);
  });

  it("keeps Diamond runtime expansion deferred with no runtime and no transition receipt", () => {
    const seed = seedById("seed.diamond-runtime-expansion")!;
    expect(seed.standing).toBe("deferred");
    expect(seed.runtimeCeiling).toBe("no_runtime");
    expect(seed.transitionReceipt.kind).not.toBe("known");
    expect(seed.observedImplementation.kind).not.toBe("known");
  });

  it("preserves the historical 2026-09-08 Diamond receipt unedited", () => {
    const historical = SEED_PROMOTION_RECEIPTS.find((r) => r.id === "PROM-DIAMOND-2026-09-08");
    expect(historical).toBeDefined();
    expect(historical!.seedId).toBe("seed.diamond-runtime-expansion");
    expect(historical!.decidedAt).toBe("2026-09-08");
  });

  it("keeps the AR glasses embodiment deferred with no runtime", () => {
    const ar = seedById("seed.wearable-hud-ar")!;
    expect(ar.standing).toBe("deferred");
    expect(ar.runtimeCeiling).toBe("no_runtime");
    expect(ar.observedImplementation.kind).toBe("unknown");
    expect(promotionForSeed("seed.wearable-hud-ar")).toBeUndefined();
  });

  it("withholds AR, autonomy and capture in the HUD promotion receipt", () => {
    const withheld = promotionForSeed("seed.wearable-hud")!.withheld.join(" ").toLowerCase();
    expect(withheld).toContain("ar");
    expect(withheld).toContain("recognition");
    expect(withheld).toContain("autonomous");
  });

  it("uses a typed absence for every missing value", () => {
    for (const seed of SEED_REGISTER) {
      for (const field of [
        seed.observedImplementation,
        seed.predecessor,
        seed.successor,
        seed.transitionReceipt,
      ]) {
        if (field.kind === "unknown") expect(field.absence.length).toBeGreaterThan(0);
      }
    }
  });

  it("does not claim never-existed where code was observed", () => {
    for (const seed of SEED_REGISTER) {
      if (seed.alignment === "divergent") {
        expect(seed.observedImplementation.kind).toBe("known");
      }
    }
  });

  it("keeps North Star and Mythic Registry unresolved rather than reconstructing definitions", () => {
    for (const id of ["seed.north-star", "seed.mythic-registry"]) {
      const seed = seedById(id)!;
      expect(seed.standing).toBe("unresolved_but_guarded");
      expect(seed.runtimeCeiling).toBe("no_runtime");
      expect(seed.transitionReceipt.kind).not.toBe("known");
    }
  });

  it("records Saint Nick implementation without treating implementation as ratification", () => {
    const seed = seedById("seed.saint-nick-protocol")!;
    expect(seed.standing).toBe("deferred");
    expect(seed.observedImplementation.kind).toBe("known");
    expect(seed.alignment).toBe("divergent");
    expect(seed.transitionReceipt.kind).not.toBe("known");
  });

  it("records the Atlas Knowledge Contract implementation without promoting the seed", () => {
    const seed = seedById("seed.atlas-knowledge-contract")!;
    expect(seed.standing).toBe("deferred");
    expect(seed.observedImplementation.kind).toBe("known");
    expect(seed.alignment).toBe("divergent");
    expect(seed.transitionReceipt.kind).not.toBe("known");
  });

  it("keeps Skill Garden distinct from the external Skills Foundry until lineage is decided", () => {
    const seed = seedById("seed.skill-garden")!;
    expect(seed.standing).toBe("deferred");
    expect(seed.observedImplementation.kind).toBe("unknown");
    expect(seed.successor.kind).toBe("unknown");
    expect(seed.notes).toContain("Do not silently promote");
  });
});

describe("explicit establishment and capability-authorisation transitions", () => {
  it("separates Council establishment from capability authorisation", () => {
    const transitions = transitionsForSeed("seed.council-v0");
    expect(transitions.map((transition) => transition.kind).sort()).toEqual([
      "capability_authorisation",
      "establishment",
    ]);
    const capability = transitions.find((transition) => transition.kind === "capability_authorisation")!;
    expect(capability.authorisedCapabilities.length).toBeGreaterThan(0);
    expect(capability.withheld.join(" ").toLowerCase()).toContain("execution");
  });

  it("separates the bounded provenance receiver from Conversation-as-Graph and the missing source bridge", () => {
    const receiver = seedById("seed.live-account-provenance-receiver")!;
    expect(receiver.standing).toBe("established");
    expect(receiver.runtimeCeiling).toBe("bounded_implementation");
    expect(receiver.observedImplementation.kind).toBe("known");
    expect(DEFERRED_SEEDS.has("live-account-provenance-receiver")).toBe(false);

    const bridge = seedById("seed.live-account-provenance-source-bridge")!;
    expect(bridge.standing).toBe("deferred");
    expect(bridge.runtimeCeiling).toBe("no_runtime");
    expect(bridge.observedImplementation.kind).not.toBe("known");
    expect(DEFERRED_SEEDS.has("live-account-provenance-source-bridge")).toBe(true);

    const graph = seedById("seed.conversation-as-graph")!;
    expect(graph.standing).toBe("deferred");
    expect(graph.runtimeCeiling).toBe("no_runtime");
    expect(graph.observedImplementation.kind).not.toBe("known");
    expect(graph.id).not.toBe(receiver.id);
  });

  it("records Google Cloud incubation without lifting execution or spending gates", () => {
    const seed = seedById("seed.google-cloud-incubation")!;
    expect(seed.standing).toBe("deferred");
    expect(seed.runtimeCeiling).toBe("no_runtime");
    expect(DEFERRED_SEEDS.has("google-cloud-incubation")).toBe(true);
    const transition = SEED_TRANSITIONS.find((row) => row.id === "TRANS-GCP-INCUBATION-2026-08-18")!;
    const withheld = transition.withheld.join(" ").toLowerCase();
    expect(withheld).toContain("execution");
    expect(withheld).toContain("spend");
  });
});

describe("deferred seed register — coverage report only", () => {
  it("reports every guard literal that the register does not claim", () => {
    const findings = seedCoverage(new Set(["threshold-guardian", "invented-seed"]));
    const codes = findings.filter((f) => f.seedOrLiteral === "invented-seed");
    expect(codes).toHaveLength(1);
    expect(codes[0]!.code).toBe("GUARD_LITERAL_NOT_IN_REGISTER");
  });

  it("does not report non-deferred seeds as unguarded", () => {
    const findings = seedCoverage();
    expect(
      findings.filter(
        (f) => f.seedOrLiteral === "seed.wearable-hud" || f.seedOrLiteral === "seed.diamond-bounded-interface",
      ),
    ).toHaveLength(0);
  });

  it("reports unreconciled implementation divergences instead of hiding them", () => {
    const findings = seedCoverage().filter((f) => f.code === "DIVERGENCE_WITHOUT_RECEIPT");
    expect(findings.map((f) => f.seedOrLiteral).sort()).toEqual([
      "seed.atlas-knowledge-contract",
      "seed.saint-nick-protocol",
    ]);
  });

  it("keeps the live hard-stop guard derived from presently deferred records", () => {
    seedCoverage();
    coverageSummary();
    const derived = SEED_REGISTER.filter(requiresSeedGuard).flatMap((s) => s.aliases);
    expect([...DEFERRED_SEEDS].sort()).toEqual([...new Set(derived)].sort());
    for (const literal of [
      "diamond-runtime-expansion",
      "ethical-review-panel",
      "threshold-guardian",
      "traffic-hub-control",
      "google-cloud-incubation",
      "north-star",
      "saint-nick-protocol",
      "mythic-registry",
      "conversation-as-graph",
    ]) {
      expect(DEFERRED_SEEDS.has(literal)).toBe(true);
    }
    expect(DEFERRED_SEEDS.has("diamond")).toBe(false);
  });

  it("summarises the enlarged register and visible reconciliation debt", () => {
    const summary = coverageSummary();
    expect(summary.register).toBe(SEED_REGISTER.length);
    expect(summary.register).toBe(19);
    expect(summary.guarded).toBe(DEFERRED_SEEDS.size);
    expect(summary.findings).toBe(2);
    expect(summary.byCode.DIVERGENCE_WITHOUT_RECEIPT).toBe(2);
  });
});

describe("deferred-seed evidence cannot be circular", () => {
  it("lets no seed cite the derived guard as its own evidence", () => {
    expect(circularEvidenceSeeds().map((s) => s.id)).toEqual([]);
    for (const seed of SEED_REGISTER) {
      for (const e of seed.sourceRecords) expect(e.source.startsWith(GUARD_SOURCE)).toBe(false);
    }
  });

  it("marks standing without independent deferral doctrine unresolved_but_guarded, and still guards it", () => {
    for (const seed of unevidencedDeferrals()) {
      expect(seed.standing).toBe("unresolved_but_guarded");
      expect(deferralEvidence(seed)).toBe("unresolved_but_guarded");
      // Source records may prove the seed/name/history exists without proving
      // that deferred standing itself was independently authorised.
      expect(seed.sourceRecords.every((record) => !record.source.startsWith(GUARD_SOURCE))).toBe(true);
      expect(seed.aliases.some((a) => DEFERRED_SEEDS.has(a)), seed.id).toBe(true);
    }
  });

  it("keeps Ethical Review Panel and Traffic blocked without claiming deferred doctrine", () => {
    for (const id of ["seed.ethical-review-panel", "seed.traffic-hub-control"]) {
      const seed = seedById(id)!;
      expect(seed.standing).toBe("unresolved_but_guarded");
      expect(deferralEvidence(seed)).toBe("unresolved_but_guarded");
      expect(seed.sourceRecords).toHaveLength(0);
      expect(seed.aliases.every((alias) => DEFERRED_SEEDS.has(alias)), id).toBe(true);
      expect(seed.runtimeCeiling === "no_runtime" || seed.runtimeCeiling === "read_only_projection").toBe(true);
    }
  });

  it("guards every deferred or unresolved seed and no promoted or established seed", () => {
    for (const seed of SEED_REGISTER) {
      const guarded = seed.aliases.some((alias) => DEFERRED_SEEDS.has(alias));
      if (seed.standing === "deferred" || seed.standing === "unresolved_but_guarded") {
        expect(guarded, seed.id).toBe(true);
      }
      if (seed.standing === "established") expect(guarded, seed.id).toBe(false);
    }
  });

  it("classifies Diamond's deferred successor as independently evidenced", () => {
    const seed = seedById("seed.diamond-runtime-expansion")!;
    expect(deferralEvidence(seed)).toBe("independent");
    expect(DEFERRED_SEEDS.has("diamond-runtime-expansion")).toBe(true);
    expect(DEFERRED_SEEDS.has("diamond")).toBe(false);
  });

  it("reports not_applicable for a seed that is not deferred", () => {
    expect(deferralEvidence(seedById("seed.diamond-bounded-interface")!)).toBe("not_applicable");
  });
});
