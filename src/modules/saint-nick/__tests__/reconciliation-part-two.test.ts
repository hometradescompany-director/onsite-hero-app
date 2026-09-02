// Reconciliation Part Two — fail-closed eligibility, provenance regressions,
// supersession protection, A1-A1 preservation, and permission-envelope
// projection snapshots. Inspection only: nothing here mutates state.
import { describe, expect, it } from "vitest";

import { HOLON_TEMPLATES, HOLON_TEMPLATE_BY_KEY } from "@/modules/holons/taxonomy";
import { LEDGER, SUBJECTS, UNRESOLVED_QUESTIONS } from "@/modules/holonarchy";
import {
  assertNoAuthorityGranted,
  holonRecipient,
  planWisdomDistribution,
  type WisdomPackage,
} from "../lib/wisdom";
import { validateWisdomEligibility } from "../lib/wisdom-eligibility";
import { DEMONSTRATION_PACKAGES, buildReceiptsAudit } from "../lib/receipts-audit";

const ACCEPTED = DEMONSTRATION_PACKAGES.accepted;

function template(key: string) {
  const t = HOLON_TEMPLATE_BY_KEY[key];
  if (!t) throw new Error(`missing template ${key}`);
  return t;
}

function withPackage(patch: Partial<WisdomPackage>): WisdomPackage {
  return { ...ACCEPTED, ...patch };
}

function recipients() {
  return [holonRecipient(template("plumber")), holonRecipient(template("bookkeeper"))];
}

function codes(pkg: WisdomPackage) {
  return validateWisdomEligibility(pkg).refusals.map((r) => r.code);
}

describe("eligibility fails closed unless explicitly accepted", () => {
  it("routes only when the stage is exactly accepted", () => {
    const { plan, refusals } = planWisdomDistribution(ACCEPTED, recipients());
    expect(refusals).toEqual([]);
    expect(plan).not.toBeNull();
  });

  it.each(["discovery", "candidate", "tested", "packaged", "reconciled"] as const)(
    "refuses stage %s",
    (stage) => {
      const pkg = withPackage({ stage });
      expect(codes(pkg)).toContain("stage_not_accepted");
      expect(planWisdomDistribution(pkg, recipients()).plan).toBeNull();
    },
  );

  it("refuses a missing eligibility stage rather than assuming acceptance", () => {
    const pkg = withPackage({ stage: undefined as unknown as WisdomPackage["stage"] });
    expect(codes(pkg)).toContain("eligibility_missing");
    expect(planWisdomDistribution(pkg, recipients()).plan).toBeNull();
  });

  it("refuses an unknown stage vocabulary rather than interpreting it", () => {
    const pkg = withPackage({ stage: "probably_fine" as unknown as WisdomPackage["stage"] });
    expect(codes(pkg)).toContain("eligibility_unknown");
    expect(planWisdomDistribution(pkg, recipients()).plan).toBeNull();
  });

  it("refuses contradictory eligibility instead of taking the permissive reading", () => {
    const pkg = withPackage({
      eligibility: {
        declaredStage: "deferred",
        declaredBy: "steward",
        declaredAt: "2026-08-20T00:00:00.000Z",
      },
    });
    expect(codes(pkg)).toContain("eligibility_contradictory");
    expect(planWisdomDistribution(pkg, recipients()).plan).toBeNull();
  });

  it("refuses an acceptance whose own provenance is lost", () => {
    const pkg = withPackage({
      eligibility: {
        declaredStage: "accepted",
        declaredBy: "steward",
        declaredAt: "2026-08-20T00:00:00.000Z",
        acceptanceProvenance: [],
      },
    });
    expect(codes(pkg)).toContain("eligibility_provenance_lost");
    expect(planWisdomDistribution(pkg, recipients()).plan).toBeNull();
  });

  it("every refusal carries an inspectable reason", () => {
    for (const pkg of [
      withPackage({ stage: "candidate" }),
      withPackage({ stage: undefined as unknown as WisdomPackage["stage"] }),
      withPackage({ stage: "mystery" as unknown as WisdomPackage["stage"] }),
      DEMONSTRATION_PACKAGES.refused,
    ]) {
      const verdict = validateWisdomEligibility(pkg);
      expect(verdict.eligible).toBe(false);
      expect(verdict.summary).toBeTruthy();
      for (const refusal of verdict.refusals) expect(refusal.reason.length).toBeGreaterThan(20);
    }
  });
});

describe("provenance regressions", () => {
  it("refuses a facet with no source refs", () => {
    const pkg = withPackage({
      facets: ACCEPTED.facets.map((f, i) => (i === 0 ? { ...f, sources: [] } : f)),
    });
    expect(codes(pkg)).toContain("missing_source_refs");
    expect(planWisdomDistribution(pkg, recipients()).plan).toBeNull();
  });

  it("refuses contradictory source refs (same id, two observation times)", () => {
    const first = ACCEPTED.facets[0]!;
    const pkg = withPackage({
      facets: [
        {
          ...first,
          sources: [
            { id: "obs-dup", kind: "observation", observedAt: "2026-08-01T00:00:00.000Z" },
            { id: "obs-dup", kind: "observation", observedAt: "2026-08-09T00:00:00.000Z" },
          ],
        },
        ...ACCEPTED.facets.slice(1),
      ],
    });
    expect(codes(pkg)).toContain("irreconcilable_source_refs");
  });

  it("refuses a facet resting on a recovered-but-unmounted source", () => {
    expect(codes(DEMONSTRATION_PACKAGES.refused)).toContain("source_not_mounted");
  });

  it("keeps typed absence for the unmounted corpus rather than substituting one", () => {
    const audit = buildReceiptsAudit();
    const registration = audit.sourceRegistrations[0]!;
    expect(registration.state).toBe("recovered_external_not_mounted");
    expect(audit.packages.find((p) => p.packageId === "wp-unsourced-claim")?.eligible).toBe(false);
  });
});

describe("supersession protection and A1-A1 preservation", () => {
  it("every ledger claim states what must never supersede it", () => {
    for (const claim of LEDGER) {
      expect(claim.mustNotBeSupersededBy.length).toBeGreaterThan(0);
      expect(claim.implementationAuthority).toBe("inspection_only");
    }
  });

  it("no claim supersedes another claim's protected reasoning", () => {
    const protectedText = LEDGER.flatMap((c) => c.mustNotBeSupersededBy.map((m) => m.toLowerCase()));
    for (const claim of LEDGER) {
      for (const superseded of claim.supersedes) {
        expect(protectedText).not.toContain(superseded.toLowerCase());
      }
    }
  });

  it("A1-A1 is preserved as an unresolved subject, never silently classified", () => {
    const a1 = SUBJECTS.find((s) => s.id === "a1-a1");
    expect(a1).toBeDefined();
    expect(a1!.promotedToHolon).toBe(false);
    expect(UNRESOLVED_QUESTIONS.some((q) => q.subjects.includes("a1-a1"))).toBe(true);
  });
});

describe("projections differ by envelope without granting capability", () => {
  it("differs by sector, calibration identity, role and permission envelope", () => {
    const envelopes = [
      { label: "sector:building-services", recipient: holonRecipient(template("plumber")) },
      {
        label: "sector:trade-business-operations",
        recipient: holonRecipient(template("bookkeeper")),
      },
      {
        label: "calibration-identity-variant",
        recipient: holonRecipient(template("roof-plumber-guttering-specialist")),
      },
      {
        label: "role-scoped",
        recipient: holonRecipient(template("bookkeeper"), {
          extraCapabilities: ["role:ledger-reviewer"],
        }),
      },
      {
        label: "permission-envelope-restricted",
        recipient: holonRecipient(template("bookkeeper"), {
          unsafeFacets: ["callback-cost-questions"],
        }),
      },
    ];

    const { plan } = planWisdomDistribution(
      ACCEPTED,
      envelopes.map((e) => e.recipient),
    );
    expect(plan).not.toBeNull();
    expect(assertNoAuthorityGranted(plan!.manifest.gifts)).toEqual([]);
    expect(plan!.standingAfterDelivery).toBe("template");

    const projection = plan!.manifest.gifts.map((gift, i) => ({
      envelope: envelopes[i]!.label,
      state: gift.state,
      granted: gift.granted.map((c) => c.facet),
      withheld: gift.withheld,
      giftKinds: [...new Set(gift.granted.map((c) => c.giftKind))],
    }));

    // Envelopes must not collapse into one identical payload.
    const shapes = new Set(projection.map((p) => JSON.stringify([p.granted, p.withheld])));
    expect(shapes.size).toBeGreaterThan(1);
    for (const row of projection) expect(row.giftKinds.every((k) => k === "notification")).toBe(true);

    expect(projection).toMatchSnapshot();
  });

  it("keeps all 187 identities as calibration/reference templates, never agents", () => {
    expect(HOLON_TEMPLATES).toHaveLength(187);
    const forbidden = /^(advise|act|converse|delegate|authority)[:.]/i;
    for (const t of HOLON_TEMPLATES) {
      const recipient = holonRecipient(t);
      expect(recipient.accepts).toEqual(["notification"]);
      for (const capability of recipient.capabilities) expect(capability).not.toMatch(forbidden);
    }
  });
});
