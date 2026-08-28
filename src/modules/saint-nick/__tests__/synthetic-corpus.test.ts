import { describe, expect, it } from "vitest";

import { HOLON_TEMPLATE_BY_KEY } from "@/modules/holons/taxonomy";
import {
  candidateKnowledgeFrom,
  corpusSourceFrom,
  DEMONSTRATION_CORPUS,
  externalThreeBusinessCorpus,
  ingestCorpus,
  THREE_BUSINESS_CORPUS_PAYLOAD,
} from "../lib/synthetic-corpus";
import { holonRecipient, planWisdomDistribution } from "../lib/wisdom";

describe("three-business synthetic corpus seam", () => {
  it("represents the recovered-but-unmounted corpus as a typed state, not an invention", () => {
    const loaded = externalThreeBusinessCorpus.load();
    expect(loaded.absent).toBe(true);
    expect(THREE_BUSINESS_CORPUS_PAYLOAD.type).toBe("RECOVERED_EXTERNAL_NOT_MOUNTED");
    expect(THREE_BUSINESS_CORPUS_PAYLOAD.reason).toMatch(/not present in this repository/i);

    const ingested = ingestCorpus(externalThreeBusinessCorpus);
    expect(ingested.absent).toBe(true);
  });

  it("never labels the demonstration fixture as the recovered corpus", () => {
    expect(DEMONSTRATION_CORPUS.provenanceClass).toBe("demonstration");
    const pkg = candidateKnowledgeFrom(DEMONSTRATION_CORPUS);
    for (const facet of pkg.facets) {
      expect(facet.sources[0]!.kind.startsWith("demonstration:")).toBe(true);
      expect(facet.uncertainties.join(" ")).toMatch(/not the recovered/i);
    }
  });

  it("ingests work days as candidate knowledge only", () => {
    const ingested = ingestCorpus(corpusSourceFrom(DEMONSTRATION_CORPUS));
    expect(ingested.absent).toBe(false);
    const pkg = ingested.absent ? null : ingested.value;
    expect(pkg!.stage).toBe("candidate");
    expect(pkg!.facets.length).toBe(6);

    const { plan, refusal } = planWisdomDistribution(pkg!, [
      holonRecipient(HOLON_TEMPLATE_BY_KEY["plumber"]!),
    ]);
    expect(plan).toBeNull();
    expect(refusal).toMatch(/candidate/);
  });

  it("routes accepted corpus knowledge to role-relevant Holons only", () => {
    const pkg = candidateKnowledgeFrom(DEMONSTRATION_CORPUS);
    // Human acceptance is simulated here; ingestion never performs it.
    const accepted = { ...pkg, stage: "accepted" as const, acceptedAt: "2026-08-28T00:00:00.000Z" };
    const { plan } = planWisdomDistribution(accepted, [
      holonRecipient(HOLON_TEMPLATE_BY_KEY["construction-scheduler-planner"]!),
      holonRecipient(HOLON_TEMPLATE_BY_KEY["bookkeeper"]!),
    ]);
    const gifts = plan!.manifest.gifts;
    const scheduler = gifts.find((g) => g.recipientId === "construction-scheduler-planner")!;
    const bookkeeper = gifts.find((g) => g.recipientId === "bookkeeper")!;
    expect(scheduler.granted.length).toBeGreaterThan(0);
    expect(bookkeeper.granted.length).toBeGreaterThan(0);
    expect(scheduler.granted.map((g) => g.facet)).not.toEqual(bookkeeper.granted.map((g) => g.facet));
    expect(plan!.standingAfterDelivery).toBe("template");
  });
});
