import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  buildAtlasHome,
  isRegisteredInSoftwareRegistry,
  operationalSignals,
  spatialRings,
} from "../model.server";
import { INDUSTRY_HUBS } from "../../manifest";

const read = (p: string) => readFileSync(p, "utf8");

describe("Atlas Home — landing", () => {
  it("public landing sends authenticated staff to Atlas Home, not a hub lens", () => {
    const src = read("src/routes/index.tsx");
    expect(src).toContain(`{ to: "/atlas" as const, label: "Enter Atlas" }`);
    // Check route literals, not the unrelated @/atlas/hub-directory import.
    expect(src).not.toMatch(/["\x27]\/atlas\/hub(?:[/?#]|["\x27])/);
  });

  it("sign-in resolves to Atlas Home before any domain hub", () => {
    expect(read("src/routes/login.tsx")).toContain(`isStaff ? "/atlas" : "/portal"`);
    expect(read("src/routes/_app.dashboard.tsx")).toContain(`to: "/atlas"`);
  });

  it("Atlas Home route exists at /atlas/", () => {
    expect(read("src/routes/atlas.index.tsx")).toContain(`createFileRoute("/atlas/")`);
  });

  it("Atlas Home carries no Home Trades CRM furniture", () => {
    const src =
      read("src/routes/atlas.index.tsx") + read("src/components/atlas/home/AtlasHomeViews.tsx");
    for (const word of ["deposit", "unpaid invoice", "New quote", "New job", "New customer"]) {
      expect(src.toLowerCase()).not.toContain(word.toLowerCase());
    }
  });
});

describe("Atlas Home — one model, two views", () => {
  const model = buildAtlasHome();

  it("spatial and operational views project the same object identities", () => {
    const { hubs, domains, buildings } = spatialRings(model);
    const spatialIds = new Set([...hubs, ...domains, ...buildings].map((o) => o.id));
    const signalTargets = new Set(operationalSignals(model).map((s) => s.objectId));
    for (const target of signalTargets) {
      expect(spatialIds.has(target) || target === model.root.id).toBe(true);
    }
  });

  it("view switch carries no authority or data difference", () => {
    const a = buildAtlasHome();
    const b = buildAtlasHome();
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
    const route = read("src/routes/atlas.index.tsx");
    // the switch only writes the `view` search param
    expect(route).toContain("view: v.id");
  });

  it("every signal declares the state it was read from", () => {
    for (const s of model.signals) {
      expect(s.basis.length).toBeGreaterThan(0);
      expect(s.detail.length).toBeGreaterThan(0);
    }
  });
});

describe("Atlas Home — truthful standing", () => {
  const model = buildAtlasHome();

  it("hubs remain intact destinations below Atlas", () => {
    const hubs = model.objects.filter((o) => o.kind === "hub");
    expect(hubs).toHaveLength(INDUSTRY_HUBS.length);
    for (const h of hubs) expect(h.to).toMatch(/^\/more\/hubs\//);
  });

  it("declared-but-not-live hubs are not labelled live", () => {
    for (const hub of INDUSTRY_HUBS) {
      const obj = model.objects.find((o) => o.id === `hub:${hub.id}`)!;
      if (hub.status !== "live") {
        expect(obj.standing).not.toBe("live-registered");
        expect(obj.absence).toBeDefined();
      }
    }
  });

  it("objects that are not live-registered always carry a typed absence", () => {
    for (const o of model.objects) {
      if (o.standing !== "live-registered") expect(o.absence).toBeDefined();
    }
  });

  it("known-but-unregistered buildings are reported, never fabricated as live", () => {
    const cropzero = model.objects.find((o) => o.id === "building.cropzero")!;
    const witness = model.objects.find((o) => o.id === "building.witness")!;
    for (const b of [cropzero, witness]) {
      expect(b.standing).toBe(
        isRegisteredInSoftwareRegistry(b.label) ? "live-registered" : "known-not-registered",
      );
      if (b.standing === "known-not-registered") {
        expect(b.absence).toBe("not-yet-declared");
        expect(model.signals.some((s) => s.objectId === b.id)).toBe(true);
      }
    }
  });

  it("Software Constellation remains an internal registered building, not an industry hub", () => {
    const sw = model.objects.find((o) => o.id === "building.software")!;
    expect(sw.to).toBe("/more/software");
    expect(sw.label).toBe("Software Constellation");
    expect(sw.kind).toBe("building");
    expect(sw.parentId).toBe("atlas");
    expect(model.objects.some((o) => o.kind === "hub" && o.label === sw.label)).toBe(false);
    expect(sw.standing).toBe("live-registered");
  });

  it("objects without a real surface expose no route", () => {
    for (const o of model.objects) {
      if (o.to) expect(o.to.startsWith("/")).toBe(true);
    }
    const homeflow = model.objects.find((o) => o.label === "HomeFlow")!;
    expect(homeflow.to).toBeUndefined();
    expect(homeflow.standing).toBe("projected-or-derived");
  });

  it("projection-tree demo surface is preserved and not promoted into Atlas Home", () => {
    expect(read("src/routes/explore.tree.tsx").length).toBeGreaterThan(0);
    const ids = model.objects.map((o) => o.id).join(" ");
    expect(ids).not.toContain("projection:");
  });
});

describe("Atlas Home — return path and hub integrity", () => {
  it("Atlas breadcrumb returns to Atlas Home from anywhere", () => {
    const src = read("src/components/atlas/AtlasBreadcrumb.tsx");
    expect(src).toContain(`to="/atlas"`);
  });

  it("both shells render the Atlas-level return path", () => {
    expect(read("src/components/AppShell.tsx")).toContain("<AtlasBreadcrumb />");
    expect(read("src/components/atlas/AtlasShell.tsx")).toContain("<AtlasBreadcrumb />");
  });

  it("existing hub lenses are preserved", () => {
    expect(read("src/routes/atlas.hub.tsx")).toContain(`createFileRoute("/atlas/hub")`);
    expect(read("src/routes/atlas.map.tsx")).toContain(`createFileRoute("/atlas/map")`);
  });

  it("researcher permissions still gate the Atlas subtree explicitly", () => {
    const src = read("src/modules/research-access/types.ts");
    expect(src).toContain(`RESEARCHER_ATLAS_SUBTREES`);
    expect(src).toContain(`"/atlas"`);
  });
});
