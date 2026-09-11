import { describe, expect, it } from "vitest";
import {
  evaluateDevelopmentStep,
  reviewProvenanceBlockers,
  type DevelopmentStep,
  type ReviewRecord,
} from "../lib/guardian";
import { verifyCustodyEntry } from "../historical-ingestion/custody-gate";
import type { CustodyEntry } from "@/modules/provenance-intake/types";

const review = (over: Partial<ReviewRecord> = {}): ReviewRecord => ({
  reviewerId: "steward.endless",
  position: "approve",
  independent: true,
  authorityBasis: "appointed continuing steward",
  provenanceRef: "docs/integration/atlas-consolidation-2026-09-11.md",
  recordedAt: "2026-09-11T00:00:00.000Z",
  ...over,
});

const step: DevelopmentStep = {
  aspect: "capability",
  summary: "bounded internal projection",
  declaredTier: "bounded_internal",
  proposedBy: "jarrod.cobb",
  zone: "internal",
  standing: "observed",
  reversible: true,
};

describe("guardian review provenance", () => {
  it("names every missing provenance field", () => {
    expect(
      reviewProvenanceBlockers({ reviewerId: "x", position: "approve", independent: true }),
    ).toHaveLength(3);
  });

  it("refuses a review with no declared authority basis", () => {
    const j = evaluateDevelopmentStep({ step, reviews: [review({ authorityBasis: "" })] });
    expect(j.permitted).toBe(false);
  });

  it("permits a fully evidenced bounded step", () => {
    expect(evaluateDevelopmentStep({ step, reviews: [review()] }).permitted).toBe(true);
  });

  it("preserves unratified dissent as evidence without vetoing", () => {
    const j = evaluateDevelopmentStep({
      step,
      reviews: [review(), review({ reviewerId: "d1", position: "dissent" })],
    });
    expect(j.permitted).toBe(true);
    expect(j.satisfied.join(" ")).toContain("unratified dissent");
  });

  it("blocks when a dissent was ratified as blocking", () => {
    const j = evaluateDevelopmentStep({
      step,
      reviews: [
        review(),
        review({ reviewerId: "d1", position: "dissent", dissentRatifiedAsBlockingBy: "jarrod.cobb" }),
      ],
    });
    expect(j.permitted).toBe(false);
  });

  it("keeps the constituted panel requirement fail-closed without evidence", () => {
    const j = evaluateDevelopmentStep({
      step: { ...step, declaredTier: "autonomous_or_economic" },
      reviews: [review(), review({ reviewerId: "r2" }), review({ reviewerId: "r3" })],
    });
    expect(j.refusals.join(" ")).toContain("constituted independent review body");
  });

  it("accepts evidenced panel constitution", () => {
    const j = evaluateDevelopmentStep({
      step: { ...step, declaredTier: "autonomous_or_economic" },
      reviews: [review(), review({ reviewerId: "r2" }), review({ reviewerId: "r3" })],
      panel: {
        panelId: "panel.independent.v1",
        constitutingDocumentRef: "docs/governance/panel.md",
        constitutedAt: "2026-09-11T00:00:00.000Z",
        independentMemberIds: ["r2", "r3"],
      },
    });
    expect(j.refusals.join(" ")).not.toContain("constituted independent review body");
  });
});

const entry = (over: Partial<CustodyEntry> = {}): CustodyEntry =>
  ({
    sourceProvider: "google_drive",
    sourceFolderId: "f",
    sourceFileId: "s1",
    originalName: "a.pdf",
    mimeType: "application/pdf",
    sourceSizeBytes: 10,
    sourceCreatedTime: null,
    sourceModifiedTime: null,
    captureTimeCandidate: null,
    sourceSha256: "aa",
    custodyObjectPath: "custody/a.pdf",
    custodySha256: "aa",
    hashMatch: true,
    copiedAt: "2026-09-11T00:00:00.000Z",
    status: "copied",
    absence: null,
    duplicateOfSourceFileId: null,
    ...over,
  }) as CustodyEntry;

describe("dry-run custody honesty", () => {
  it("refuses an unobserved already_present claim", () => {
    const v = verifyCustodyEntry(entry({ status: "already_present", copiedAt: null }));
    expect(v.verified).toBe(false);
  });

  it("accepts an observed already_present entry", () => {
    expect(verifyCustodyEntry(entry({ status: "already_present" })).verified).toBe(true);
  });
});
