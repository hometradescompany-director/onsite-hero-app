// Correction 3 — Section G is an actual assessment, vendor-neutral, non-executing.
import { describe, expect, it } from "vitest";
import {
  HOSTING_AREAS,
  SCOPE_ASSESSMENTS,
  SELF_HOSTING_NO_CLAIMS,
  WORKLOAD_DISTINCTIONS,
  areasByOwnership,
  areasWithUnknowns,
} from "../self-hosting-assessment";

const REQUIRED = [
  "cpu",
  "gpu",
  "ram",
  "storage",
  "database",
  "object_storage",
  "containers",
  "workers",
  "secrets",
  "backups",
  "restore",
  "network",
  "tls",
  "dns",
  "auth",
  "authorization",
  "observability",
  "logs",
  "metrics",
  "traces",
  "pipeline",
  "custody",
  "receipts",
  "rollback",
  "dr",
  "rpo",
  "rto",
  "dev_vs_prod",
];

describe("self-hosting assessment", () => {
  it("covers every required infrastructure area exactly once", () => {
    const ids = HOSTING_AREAS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of REQUIRED) expect(ids).toContain(id);
    expect(ids).toHaveLength(REQUIRED.length);
  });

  it("gives each area a requirement, an owner and a difficulty", () => {
    for (const a of HOSTING_AREAS) {
      expect(a.requirement.length).toBeGreaterThan(30);
      expect(["atlas_managed_platform", "product_owned", "unresolved"]).toContain(a.ownershipToday);
      expect(["routine", "substantial", "specialist"]).toContain(a.difficulty);
    }
  });

  it("keeps ordinary hosting, API, workers, inference and training distinct", () => {
    const keys = Object.keys(WORKLOAD_DISTINCTIONS);
    expect(keys).toHaveLength(5);
    expect(WORKLOAD_DISTINCTIONS.model_training).toContain("different discipline from inference");
    expect(WORKLOAD_DISTINCTIONS.model_inference).toContain("unlike ordinary hosting");
    expect(HOSTING_AREAS.some((a) => a.workload === "model_inference")).toBe(true);
    expect(HOSTING_AREAS.some((a) => a.workload === "background_workers")).toBe(true);
  });

  it("assesses the Atlas substrate and bounded products separately", () => {
    expect(SCOPE_ASSESSMENTS).toHaveLength(2);
    for (const s of SCOPE_ASSESSMENTS) {
      expect(s.summary.length).toBeGreaterThan(80);
      for (const id of s.hardest) expect(REQUIRED).toContain(id);
    }
  });

  it("names no vendor and recommends no provider", () => {
    const text = JSON.stringify({ HOSTING_AREAS, SCOPE_ASSESSMENTS, WORKLOAD_DISTINCTIONS });
    for (const vendor of [
      "AWS",
      "Amazon",
      "Google Cloud",
      "GCP",
      "Azure",
      "Cloudflare",
      "Vercel",
      "Netlify",
      "Supabase",
      "Fly.io",
      "Hetzner",
      "DigitalOcean",
      "Render",
      "Railway",
    ]) {
      expect(text).not.toContain(vendor);
    }
  });

  it("records unowned areas as unresolved rather than assigning them", () => {
    expect(areasByOwnership("unresolved").length).toBeGreaterThan(0);
    expect(areasWithUnknowns().length).toBeGreaterThan(0);
    const rpo = HOSTING_AREAS.find((a) => a.id === "rpo")!;
    expect(rpo.unknowns.join(" ")).toContain("Unstated is not zero");
  });

  it("executes nothing and claims no permission", () => {
    const claims = SELF_HOSTING_NO_CLAIMS.join(" ");
    expect(claims).toContain("Nothing was provisioned");
    expect(claims).toContain("Feasibility is never permission");
    expect(claims).toContain("No cost figure");
  });
});
