import { describe, expect, it } from "vitest";

import { HOLON_TEMPLATE_BY_KEY } from "@/modules/holons/taxonomy";
import {
  holonRecipient,
  planWisdomDistribution,
  sectorCapability,
  type WisdomFacet,
  type WisdomPackage,
} from "../lib/wisdom";
import { validateWisdomEligibility } from "../lib/wisdom-eligibility";
import { THREE_BUSINESS_CORPUS_REGISTRATION } from "../lib/source-registry";

const plumber = holonRecipient(HOLON_TEMPLATE_BY_KEY["plumber"]!);
const bookkeeper = holonRecipient(HOLON_TEMPLATE_BY_KEY["bookkeeper"]!);

function facet(overrides: Partial<WisdomFacet> = {}): WisdomFacet {
  return {
    facet: "f1",
    form: "projection",
    requiresCapability: sectorCapability("building-services"),
    body: "A pattern observed in the field.",
    standing: "inference",
    sources: [{ id: "obs-1", kind: "observation", observedAt: "2026-08-01T00:00:00.000Z" }],
    uncertainties: [],
    contradictions: [],
    ...overrides,
  };
}

function pkg(overrides: Partial<WisdomPackage> = {}): WisdomPackage {
  return {
    id: "wp-test",
    title: "Test package",
    origin: "Accepted for the purposes of this test.",
    acceptedAt: "2026-08-20T00:00:00.000Z",
    stage: "accepted",
    acceptance: {
      decidedBy: "Jarrod Cobb",
      decidedAt: "2026-08-20T00:00:00.000Z",
      basis: "Human ratifying decision actor; recorded in the acceptance review named in origin.",
      provenanceRef: "wp-test#acceptance",
    },
    facets: [facet()],
    ...overrides,
  };
}

describe("wisdom eligibility seam", () => {
  it("refuses an accepted facet that carries no source refs", () => {
    const { plan, refusals } = planWisdomDistribution(
      pkg({ facets: [facet({ sources: [] })] }),
      [plumber],
    );
    expect(plan).toBeNull();
    expect(refusals.map((r) => r.code)).toContain("missing_source_refs");
    expect(refusals[0]!.reason).toMatch(/no source refs/i);
    expect(refusals[0]!.facet).toBe("f1");
  });

  it("refuses contradictions that the declared standing cannot hold", () => {
    const { plan, refusals } = planWisdomDistribution(
      pkg({ facets: [facet({ standing: "fact", contradictions: ["The ledger disagrees."] })] }),
      [plumber],
    );
    expect(plan).toBeNull();
    expect(refusals.map((r) => r.code)).toEqual(["contradiction_exceeds_standing"]);
    expect(refusals[0]!.reason).toMatch(/unresolved contradiction/i);
  });

  it("holds irreconcilable source refs rather than routing them", () => {
    const { plan, refusals } = planWisdomDistribution(
      pkg({
        facets: [
          facet({
            sources: [
              { id: "obs-1", kind: "observation", observedAt: "2026-08-01T00:00:00.000Z" },
              { id: "obs-1", kind: "observation", observedAt: "2026-08-09T00:00:00.000Z" },
            ],
          }),
        ],
      }),
      [plumber],
    );
    expect(plan).toBeNull();
    expect(refusals.map((r) => r.code)).toContain("irreconcilable_source_refs");
  });

  it("refuses a recovered-external-not-mounted source as accepted evidence", () => {
    const book = THREE_BUSINESS_CORPUS_REGISTRATION.books[0]!;
    const { plan, refusals } = planWisdomDistribution(
      pkg({
        facets: [
          facet({
            sources: [
              { id: book.fixtureId, kind: "fixture-book", observedAt: "2026-08-29T00:00:00.000Z" },
            ],
          }),
        ],
      }),
      [plumber],
    );
    expect(plan).toBeNull();
    expect(refusals.map((r) => r.code)).toEqual(["source_not_mounted"]);
    expect(refusals[0]!.reason).toMatch(/recovered_external_not_mounted/);
    expect(refusals[0]!.reason).not.toMatch(/NOT_LOCATED/);
  });

  it("produces no manifest for any non-accepted stage", () => {
    for (const stage of ["candidate", "tested", "discovery", "packaged", "reconciled"] as const) {
      const { plan, refusals } = planWisdomDistribution(pkg({ stage }), [plumber]);
      expect(plan).toBeNull();
      expect(refusals.map((r) => r.code)).toContain("stage_not_accepted");
    }
  });

  it("routes an accepted package with valid provenance", () => {
    const { plan, refusals } = planWisdomDistribution(
      pkg({
        facets: [
          facet(),
          facet({
            facet: "f2",
            requiresCapability: sectorCapability("trade-business-operations"),
            form: "question_set",
          }),
        ],
      }),
      [plumber, bookkeeper],
    );
    expect(refusals).toEqual([]);
    expect(plan).not.toBeNull();
    expect(plan!.standingAfterDelivery).toBe("template");
    const gifts = plan!.manifest.gifts;
    expect(gifts.find((g) => g.recipientId === "plumber")!.granted.map((g) => g.facet)).toEqual(["f1"]);
    expect(gifts.find((g) => g.recipientId === "bookkeeper")!.granted.map((g) => g.facet)).toEqual(["f2"]);
  });

  it("makes every refusal inspectable and reason-bearing", () => {
    const verdict = validateWisdomEligibility(
      pkg({
        stage: "candidate",
        facets: [facet({ sources: [] }), facet({ facet: "f2", standing: "verified_wrongdoing", contradictions: ["conflict"] })],
      }),
    );
    expect(verdict.eligible).toBe(false);
    expect(verdict.refusals).toHaveLength(3);
    for (const refusal of verdict.refusals) {
      expect(refusal.reason.length).toBeGreaterThan(20);
      expect(refusal.code).toBeTruthy();
    }
    expect(verdict.summary).toContain("incubation");
  });
});
