// Publication-blocker reconciliation pass for the Atlas Home attention queue.
//
// These regressions protect three separate truths:
//   - declared progress (incubating / declared hubs) is never triage;
//   - a preview deployment is derived only from declarations that exist;
//   - a genuine evidence gap stays typed, honest and actionable.
import { describe, expect, it } from "vitest";
import {
  ATTENTION_FALLBACK_ROUTE,
  attentionQueue,
  attentionSplit,
  attentionSummary,
  buildAtlasHome,
  derivePreviewDeployment,
  operationalSignals,
} from "../model";
import { INDUSTRY_HUBS } from "../../manifest";
import { PRODUCTS } from "@/modules/software/registry";

const model = buildAtlasHome();
const queue = attentionQueue(model);

describe("Declared hub progress is not a problem", () => {
  const nonLive = INDUSTRY_HUBS.filter((h) => h.status !== "live");

  it("every incubating or declared hub emits a building signal", () => {
    expect(nonLive.length).toBeGreaterThan(0);
    for (const hub of nonLive) {
      const sig = model.signals.find((s) => s.id === `sig:hub:${hub.id}:status`)!;
      expect(sig).toBeDefined();
      expect(sig.tone).toBe("building");
    }
  });

  it("those signals stay visible in the operational projection", () => {
    const ids = new Set(operationalSignals(model).map((s) => s.id));
    for (const hub of nonLive) expect(ids.has(`sig:hub:${hub.id}:status`)).toBe(true);
  });

  it("no hub status signal reaches the attention queue", () => {
    expect(queue.some((i) => i.id.startsWith("sig:hub:"))).toBe(false);
    expect(attentionSummary(queue).registry).toBe(0);
  });
});

describe("Preview deployment is derived, never assumed", () => {
  for (const id of ["product.cropzero", "product.witness"]) {
    const product = PRODUCTS.find((p) => p.id === id)!;

    it(`${product.name} declares env.preview and repo.atlas containment`, () => {
      expect(product.environments).toContain("env.preview");
      expect(product.repositoryIds).toContain("repo.atlas");
    });

    it(`${product.name} deployment is no longer unresolved in the queue`, () => {
      expect(queue.some((i) => i.id === `sig:${id}:deployment`)).toBe(false);
      const sig = model.signals.find((s) => s.id === `sig:${id}:deployment`)!;
      expect(sig.tone).toBe("steady");
      expect(sig.label).toContain("Atlas preview");
      expect(sig.detail).toContain("not a claim of independent production deployment");
      expect(sig.basis).toContain("derived");
    });
  }

  it("uses the weakest truthful positive level only", () => {
    const derived = derivePreviewDeployment(
      {
        id: "product.cropzero",
        name: "CropZero",
        environments: ["env.preview"],
        repositoryIds: ["repo.atlas"],
      },
      "building.cropzero",
    )!;
    expect(derived.level).toBe("fair");
  });

  it("refuses to derive without a declared environment, containment or surface", () => {
    const base = {
      id: "product.x",
      name: "X",
      environments: ["env.preview"],
      repositoryIds: ["repo.atlas"],
    };
    expect(derivePreviewDeployment({ ...base, environments: [] }, "building.cropzero")).toBeNull();
    expect(derivePreviewDeployment({ ...base, repositoryIds: [] }, "building.cropzero")).toBeNull();
    expect(derivePreviewDeployment(base, undefined)).toBeNull();
    expect(
      derivePreviewDeployment({ ...base, environments: ["env.unknown"] }, "building.witness"),
    ).toBeNull();
  });

  it("never silently promotes an unknown that has no declared environment", () => {
    const homeflow = PRODUCTS.find((p) => p.id === "product.homeflow")!;
    expect(homeflow.environments).not.toContain("env.preview");
    expect(derivePreviewDeployment(homeflow, undefined)).toBeNull();
    expect(model.signals.find((s) => s.id === "sig:product.homeflow:deployment")!.tone).not.toBe(
      "steady",
    );
  });
});

describe("HomeFlow evidence gaps stay typed, honest and actionable", () => {
  const { degraded, evidenceGaps } = attentionSplit(queue);

  it("the remaining actionable set is only the HomeFlow release-version gap", () => {
    expect(queue).toHaveLength(1);
    expect(degraded).toHaveLength(0);
    expect(evidenceGaps.map((i) => i.id).sort()).toEqual([
      "sig:product.homeflow:deployment",
    ]);
    expect(degraded.length + evidenceGaps.length).toBe(queue.length);
  });

  it("each names the exact missing evidence", () => {
    const dep = queue.find((i) => i.id === "sig:product.homeflow:deployment")!;
    expect(dep.evidenceNeeded).toMatch(/production release version.*release-specific witness/i);
    expect(dep.detail).toContain("is_published=true; publish_audience=public");
    expect(dep.evidenceNeeded).not.toMatch(/environment|status|health|URL/);
    expect(dep.kind).toBe("evidence-gap");
  });

  it("keeps the underlying declared readings untouched", () => {
    const homeflow = PRODUCTS.find((p) => p.id === "product.homeflow")!;
    expect(homeflow.health["provenance-confidence"]).toBe("strained");
    expect(homeflow.health.deployment).toBe("unknown");
    expect(queue.map((i) => i.tone).sort()).toEqual(["unresolved"]);
  });

  it("carries a concrete action even though the object has no route", () => {
    const obj = model.objects.find((o) => o.id === "product:product.homeflow")!;
    expect(obj.to).toBeUndefined();
    for (const i of queue) {
      expect(i.to.startsWith("/")).toBe(true);
      expect(i.actionLabel.length).toBeGreaterThan(0);
    }
    expect(queue.find((i) => i.id === "sig:product.homeflow:deployment")!.actionLabel).toBe(
      "Provide HomeFlow production release version evidence",
    );
  });

  it("routes to existing inspection surfaces and never invents ownership", () => {
    const surfaces = new Set([
      "/more/software/evidence",
      ATTENTION_FALLBACK_ROUTE,
      ...model.objects.map((o) => o.to).filter(Boolean),
    ]);
    for (const i of queue) expect(surfaces.has(i.to)).toBe(true);
  });
});

describe("Queue integrity", () => {
  it("every row still declares the state it was read from", () => {
    for (const i of queue) {
      expect(i.basis.length).toBeGreaterThan(0);
      expect(i.detail.length).toBeGreaterThan(0);
      expect(i.objectLabel.length).toBeGreaterThan(0);
    }
  });

  it("summary counts match the queue exactly", () => {
    const sum = attentionSummary(queue);
    expect(Object.values(sum).reduce((a, b) => a + b, 0)).toBe(queue.length);
    expect(sum.heartbeat).toBe(1);
  });

  it("invents no signal that the model does not declare", () => {
    const ids = new Set(model.signals.map((s) => s.id));
    for (const i of queue) expect(ids.has(i.id)).toBe(true);
  });
});


describe("Bounded HomeFlow static Heartbeat reconciliation", () => {
  it("removes the resolved repository card while preserving the historical reading", () => {
    expect(queue.some((i) => i.id === "sig:product.homeflow:provenance-confidence")).toBe(false);
    expect(model.signals.find((s) => s.id === "sig:product.homeflow:provenance-confidence")!.tone).toBe("steady");
    expect(PRODUCTS.find((p) => p.id === "product.homeflow")!.health["provenance-confidence"]).toBe("strained");
  });
  it("does not suppress unrelated alerts", () => {
    const original = PRODUCTS.find((p) => p.id === "product.cropzero")!;
    const health = original.health;
    try {
      original.health = { ...health, deployment: "strained", "provenance-confidence": "strained" };
      const unrelated = attentionQueue(buildAtlasHome()).filter((i) => i.id.startsWith("sig:product.cropzero:"));
      expect(unrelated.map((i) => i.id).sort()).toEqual(["sig:product.cropzero:deployment", "sig:product.cropzero:provenance-confidence"]);
      expect(unrelated.every((i) => i.tone === "attention")).toBe(true);
    } finally { original.health = health; }
  });
});
