import { describe, expect, it } from "vitest";
import {
  attentionQueue,
  attentionSource,
  attentionSummary,
  buildAtlasHome,
  isRegisteredInSoftwareRegistry,
} from "../model.server";
import { resolveAtlasReturnPath } from "@/atlas/shell/return-path";

describe("Software registry — Witness and CropZero identities", () => {
  const model = buildAtlasHome();

  it("declares both as registry nodes", () => {
    expect(isRegisteredInSoftwareRegistry("Witness")).toBe(true);
    expect(isRegisteredInSoftwareRegistry("CropZero")).toBe(true);
  });

  it("Atlas Home now shows them as live-registered buildings", () => {
    for (const id of ["building.witness", "building.cropzero"]) {
      const obj = model.objects.find((o) => o.id === id)!;
      expect(obj.standing).toBe("live-registered");
      expect(obj.absence).toBeUndefined();
    }
  });

  it("does not duplicate a registered product that already has a building surface", () => {
    const labels = model.objects.filter((o) => o.label === "Witness");
    expect(labels).toHaveLength(1);
    expect(model.objects.some((o) => o.id === "product:product.witness")).toBe(false);
  });
});

describe("Atlas Home — needs attention queue", () => {
  const model = buildAtlasHome();
  const items = attentionQueue(model);

  it("contains only degraded or unresolved signals", () => {
    for (const i of items) expect(["attention", "unresolved"]).toContain(i.tone);
  });

  it("never invents a signal that the model does not declare", () => {
    const ids = new Set(model.signals.map((s) => s.id));
    for (const i of items) expect(ids.has(i.id)).toBe(true);
  });

  it("classifies basis into declared families", () => {
    expect(attentionSource("RegistryDefinition.status · REGISTRY_MANIFEST")).toBe("registry");
    expect(attentionSource("SoftwareNode.health · MODULES")).toBe("heartbeat");
    expect(attentionSource("ALL_NODES · src/modules/software/registry.ts")).toBe("provenance");
    expect(attentionSource("Something else entirely")).toBe("declaration");
  });

  it("summary counts match the queue", () => {
    const sum = attentionSummary(items);
    expect(Object.values(sum).reduce((a, b) => a + b, 0)).toBe(items.length);
  });

  it("orders attention before unresolved", () => {
    const tones = items.map((i) => i.tone);
    expect(tones.indexOf("unresolved") === -1 || tones.lastIndexOf("attention") === -1 ||
      tones.lastIndexOf("attention") < tones.indexOf("unresolved")).toBe(true);
  });
});

describe("Atlas return path", () => {
  const ctx = {
    objectId: "building.software",
    label: "Software Hub",
    to: "/more/software",
    view: "spatial" as const,
  };

  it("applies when the current path sits inside the stored context", () => {
    expect(resolveAtlasReturnPath("/more/software/witness", ctx)).toEqual(ctx);
    expect(resolveAtlasReturnPath("/more/software", ctx)).toEqual(ctx);
  });

  it("is ignored when the path is in a different branch", () => {
    expect(resolveAtlasReturnPath("/more/diamond", ctx)).toBeNull();
    expect(resolveAtlasReturnPath("/more/software-other", ctx)).toBeNull();
    expect(resolveAtlasReturnPath("/more/software", null)).toBeNull();
  });
});
