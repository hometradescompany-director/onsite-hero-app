import { describe, expect, it } from "vitest";
import { FEDERATION_REGISTRY } from "@/modules/software/federation";
import { CAMPAIGN_IDENTITIES } from "@/modules/software/campaign-identity";
import { HOLON_TEMPLATES } from "@/modules/holons/taxonomy";
import { buildAtlasGenome } from "@/modules/software/genome";

describe("Atlas genome projection", () => {
  const genome = buildAtlasGenome();

  it("joins every canonical product without becoming a second registry", () => {
    for (const product of FEDERATION_REGISTRY) {
      expect(genome.nodes.some((node) => node.id === "software:" + product.softwareId)).toBe(true);
    }
    expect(genome.summary.products).toBe(FEDERATION_REGISTRY.length);
    expect(genome.summary.campaigns).toBe(CAMPAIGN_IDENTITIES.length);
  });

  it("carries every founding Holon as a template, not a live agent", () => {
    expect(genome.summary.holonTemplates).toBe(HOLON_TEMPLATES.length);
    expect(HOLON_TEMPLATES).toHaveLength(187);
    const templates = genome.nodes.filter((node) => node.kind === "holon-template");
    expect(templates).toHaveLength(187);
    expect(templates.every((node) => node.standing === "template")).toBe(true);
  });

  it("grants no authority through topology", () => {
    expect(genome.nodes.every((node) => node.grantsAuthority === false)).toBe(true);
  });

  it("uses stable unique ids and only resolvable edges", () => {
    const ids = genome.nodes.map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    const known = new Set(ids);
    for (const edge of genome.edges) {
      expect(known.has(edge.from), edge.from).toBe(true);
      expect(known.has(edge.to), edge.to).toBe(true);
    }
  });

  it("keeps missing campaign members visible", () => {
    expect(genome.summary.typedAbsences).toBeGreaterThan(0);
    expect(genome.nodes.some((node) => node.kind === "typed-absence" && node.standing === "unknown")).toBe(true);
  });
});
