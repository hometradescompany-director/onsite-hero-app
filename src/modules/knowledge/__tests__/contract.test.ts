import { describe, expect, it } from "vitest";

import {
  ATLAS_KNOWLEDGE_CONTRACT, KnowledgeContractError, isEvidenceBacked,
  parseKnowledgeRequest, toSimpleConfidence,
} from "@/contracts/atlas-knowledge/v1";
import { allowedReviewStates, buildKnowledgeResponse, toKnowledgeItem, type ClaimRow } from "../lib/contract";

const base = {
  contract: ATLAS_KNOWLEDGE_CONTRACT,
  domain: "feng_shui",
  query: { spatial_entity: "front_door" },
};

function claim(over: Partial<ClaimRow> = {}): ClaimRow {
  return {
    id: "c1", claim_normalised: "A front door should not face a staircase.",
    claim_original: null, claim_original_language: null,
    spatial_entity: "front_door", orientation: null, orientation_dependent: false,
    environment_context: null, intended_outcome: "flow",
    evidence_type: "traditional_claim",
    source_quality: 0.6, corroboration: 0.5, recency: 0.3, directness: 0.7, confidence: 0.55,
    uncertainty_note: null, cultural_context: null, testability: "untested",
    review_state: "approved", version: 1, enabled: true,
    tradition: { name: "Form School", school: "form" },
    sources: [], contradictions: [],
    ...over,
  };
}

describe("atlas-knowledge/v1 request boundary", () => {
  it("accepts a shape-only request", () => {
    const req = parseKnowledgeRequest(base);
    expect(req.domain).toBe("feng_shui");
    expect(req.min_review_state).toBe("approved");
    expect(req.limit).toBe(50);
  });

  it("refuses an unsupported contract version", () => {
    expect(() => parseKnowledgeRequest({ ...base, contract: "atlas-knowledge/v2" }))
      .toThrow(KnowledgeContractError);
  });

  it("refuses identifying fields at the top level and inside query", () => {
    for (const field of ["address", "property_id", "photo_url", "latitude", "email"]) {
      expect(() => parseKnowledgeRequest({ ...base, [field]: "x" })).toThrow(/must not cross/);
      expect(() => parseKnowledgeRequest({ ...base, query: { spatial_entity: "front_door", [field]: "x" } }))
        .toThrow(/must not cross/);
    }
  });

  it("only accepts an opaque subject_ref", () => {
    expect(parseKnowledgeRequest({ ...base, subject_ref: "hf:9f3a2b71c4" }).subject_ref).toBe("hf:9f3a2b71c4");
    expect(() => parseKnowledgeRequest({ ...base, subject_ref: "12 Smith St, Brisbane" })).toThrow(/opaque/);
    expect(() => parseKnowledgeRequest({ ...base, subject_ref: "short" })).toThrow(/opaque/);
  });

  it("rejects internal review states as a minimum", () => {
    expect(() => parseKnowledgeRequest({ ...base, min_review_state: "draft" })).toThrow(/min_review_state/);
  });

  it("requires a spatial entity", () => {
    expect(() => parseKnowledgeRequest({ ...base, query: {} })).toThrow(/spatial_entity/);
  });
});

describe("serialisation guards", () => {
  it("never serialises a disabled claim — disabling is the rollback", () => {
    expect(toKnowledgeItem(claim({ enabled: false }), "approved")).toBeNull();
  });

  it("never serialises drafts or rejected material", () => {
    for (const state of ["draft", "under_review", "rejected", "retired"]) {
      expect(toKnowledgeItem(claim({ review_state: state }), "labelled")).toBeNull();
    }
  });

  it("labelled callers see labelled and approved; approved callers see only approved", () => {
    expect(allowedReviewStates("approved")).toEqual(["approved"]);
    expect(allowedReviewStates("labelled")).toEqual(["approved", "labelled"]);
    expect(toKnowledgeItem(claim({ review_state: "labelled" }), "approved")).toBeNull();
    expect(toKnowledgeItem(claim({ review_state: "labelled" }), "labelled")).not.toBeNull();
  });

  it("carries tradition and school on every item", () => {
    const item = toKnowledgeItem(claim(), "approved")!;
    expect(item.tradition).toBe("Form School");
    expect(item.school).toBe("form");
  });
});

describe("response construction", () => {
  const req = parseKnowledgeRequest(base);

  it("states domain_unknown rather than returning an empty list", () => {
    const res = buildKnowledgeResponse(req, { slug: "feng_shui", knowledge_version: 0, enabled: false, known: false }, []);
    expect(res.items).toEqual([]);
    expect(res.unavailable[0]?.reason).toBe("domain_unknown");
  });

  it("states domain_disabled when the domain is switched off", () => {
    const res = buildKnowledgeResponse(req, { slug: "feng_shui", knowledge_version: 3, enabled: false, known: true }, [claim()]);
    expect(res.items).toEqual([]);
    expect(res.unavailable[0]?.reason).toBe("domain_disabled");
  });

  it("reports no_reviewed_knowledge instead of implying disproof", () => {
    const res = buildKnowledgeResponse(req, { slug: "feng_shui", knowledge_version: 1, enabled: true, known: true }, []);
    expect(res.unavailable[0]?.reason).toBe("no_reviewed_knowledge");
    expect(res.unavailable[0]?.detail).toMatch(/not disproved/);
  });

  it("names a school that has no reviewed material rather than flattening it", () => {
    const withTraditions = parseKnowledgeRequest({ ...base, traditions: ["form", "compass"] });
    const res = buildKnowledgeResponse(
      withTraditions,
      { slug: "feng_shui", knowledge_version: 1, enabled: true, known: true },
      [claim()],
    );
    expect(res.items).toHaveLength(1);
    expect(res.unavailable.map((u) => u.detail).join(" ")).toMatch(/compass/);
  });

  it("returns no aggregate score anywhere in the payload", () => {
    const res = buildKnowledgeResponse(req, { slug: "feng_shui", knowledge_version: 1, enabled: true, known: true }, [claim()]);
    expect(JSON.stringify(res)).not.toMatch(/"score"/);
    expect(res.notes).toMatch(/does not return a score/);
  });
});

describe("consumer-side helpers", () => {
  it("only calls empirical findings evidence-backed", () => {
    expect(isEvidenceBacked({ evidence_type: "empirical_finding" })).toBe(true);
    for (const t of ["traditional_claim", "modern_design_interpretation", "calculation", "hypothesis", "unknown"] as const) {
      expect(isEvidenceBacked({ evidence_type: t })).toBe(false);
    }
  });

  it("maps four dimensions down without inventing certainty", () => {
    expect(toSimpleConfidence({ aggregate: 0.9, source_quality: 0.8, corroboration: 0.8, recency: 0.5, directness: 0.9 })).toBe("established");
    expect(toSimpleConfidence({ aggregate: 0.9, source_quality: 0.2, corroboration: 0.2, recency: 0.5, directness: 0.9 })).toBe("corroborated");
    expect(toSimpleConfidence({ aggregate: 0.2, source_quality: 0.2, corroboration: 0.2, recency: 0.2, directness: 0.2 })).toBe("inferred");
  });
});
