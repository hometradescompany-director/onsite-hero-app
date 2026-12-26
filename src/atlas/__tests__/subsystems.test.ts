import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import {
  BOUNDARY_EDGES,
  CLASS_ORDER,
  MUST_NEVER_CROSS,
  SUBSYSTEMS,
  atlasOwned,
  byClass,
  classCounts,
  crossesBoundary,
  executableInterfaces,
  productOwned,
  subsystemAt,
  unclassifiedModules,
} from "../subsystems";

const moduleDirs = readdirSync("src/modules", { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

describe("A/B/C/D/E subsystem classification", () => {
  it("keeps Native CRUD in internal-only incubation without cross-boundary authority", () => {
    expect(subsystemAt("src/modules/native-crud")).toMatchObject({ klass: "D", truthOwner: "atlas", interfaceMode: "internal_only" });
    expect(crossesBoundary().map((s) => s.path)).not.toContain("src/modules/native-crud");
  });
  it("classifies every module directory under src/modules", () => {
    expect(unclassifiedModules(moduleDirs)).toEqual([]);
  });

  it("uses only the five approved classes and no silent default", () => {
    for (const s of SUBSYSTEMS) {
      expect(CLASS_ORDER).toContain(s.klass);
      expect(s.rationale.length).toBeGreaterThan(20);
    }
  });

  it("declares no duplicate paths", () => {
    const paths = SUBSYSTEMS.map((s) => s.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("populates every class", () => {
    for (const { count } of classCounts()) expect(count).toBeGreaterThan(0);
  });

  it("gives every bounded product a product owner and product truth ownership", () => {
    for (const s of byClass("C")) {
      expect(s.product).toBeTruthy();
      expect(s.truthOwner).toBe("product");
    }
  });

  it("keeps constitutional subsystems owned by Atlas", () => {
    for (const s of byClass("A")) expect(s.truthOwner).toBe("atlas");
    expect(atlasOwned().length).toBeGreaterThan(byClass("C").length);
  });

  it("never exposes secrets, gateway or epistemic middleware across a boundary", () => {
    for (const path of [
      "src/modules/secrets",
      "src/modules/gateway",
      "src/modules/epistemic-middleware",
      "src/modules/provenance-intake",
    ]) {
      expect(subsystemAt(path)?.interfaceMode).toBe("internal_only");
    }
    expect(crossesBoundary().map((s) => s.path)).not.toContain("src/modules/secrets");
  });

  it("keeps the executable seams narrow and event-shaped", () => {
    for (const s of executableInterfaces()) {
      expect(["src/modules/steward"]).toContain(s.path);
    }
  });
});

describe("boundary / dependency map", () => {
  it("names an authoritative side and a mode on every edge", () => {
    for (const e of BOUNDARY_EDGES) {
      expect(["atlas", "product", "external", "unresolved"]).toContain(e.authoritative);
      expect(["read_only", "executable"]).toContain(e.mode);
      expect(e.carries.length).toBeGreaterThan(10);
    }
  });

  it("keeps Atlas authoritative for every declaration it sends outward", () => {
    for (const e of BOUNDARY_EDGES.filter((x) => x.direction === "atlas_to_product")) {
      expect(e.authoritative).toBe("atlas");
    }
  });

  it("keeps product-owned truth authoritative on inbound edges", () => {
    for (const e of BOUNDARY_EDGES.filter((x) => x.direction === "product_to_atlas")) {
      expect(e.authoritative).toBe("product");
    }
  });

  it("lists the things that must never cross, with reasons", () => {
    expect(MUST_NEVER_CROSS.length).toBeGreaterThanOrEqual(8);
    for (const item of MUST_NEVER_CROSS) expect(item.reason.length).toBeGreaterThan(20);
    const subjects = MUST_NEVER_CROSS.map((m) => m.subject).join(" | ");
    expect(subjects).toMatch(/Secret/i);
    expect(subjects).toMatch(/Permission grants/i);
    expect(subjects).toMatch(/Deferred-seed promotion/i);
  });

  it("names owners for each bounded product", () => {
    expect(productOwned("diamond").length).toBeGreaterThan(0);
    expect(productOwned("homeflow").length).toBeGreaterThan(0);
    expect(productOwned("hubs").length).toBeGreaterThan(5);
  });
});
