import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUB_DIRECTORY, HUB_DIRECTORY_PATH, SOFTWARE_HUB_ENTRY } from "../hub-directory";
import { DEFAULT_HUB_ID, INDUSTRY_HUBS, getHub, sharedRegistryKinds } from "../manifest";
import { SOFTWARE_HUB_LENSES } from "../../modules/software/navigation";

describe("hub directory navigation projection", () => {
  it("lists every industry in its original order, then the existing Software Hub once", () => {
    expect(HUB_DIRECTORY.map((entry) => entry.id)).toEqual([
      ...INDUSTRY_HUBS.map((hub) => hub.id),
      "software",
    ]);
    expect(new Set(HUB_DIRECTORY.map((entry) => entry.id)).size).toBe(HUB_DIRECTORY.length);
  });

  it("preserves the full industry declarations, not invented software industry contracts", () => {
    const industries = HUB_DIRECTORY.flatMap((entry) => (entry.kind === "industry" ? [entry] : []));
    expect(industries.map(({ kind: _kind, ...hub }) => hub)).toEqual(INDUSTRY_HUBS);
    expect(getHub("software")).toBeUndefined();
    expect(getHub(DEFAULT_HUB_ID)?.id).toBe("htc");
    expect(SOFTWARE_HUB_ENTRY).not.toHaveProperty("spine");
    expect(SOFTWARE_HUB_ENTRY).not.toHaveProperty("registries");
    expect(SOFTWARE_HUB_ENTRY).not.toHaveProperty("consoles");
    expect(SOFTWARE_HUB_ENTRY).not.toHaveProperty("status");
  });

  it("keeps established directory and software paths and derives the count from the existing rail", () => {
    expect(HUB_DIRECTORY_PATH).toBe("/more/hubs");
    expect(SOFTWARE_HUB_ENTRY.to).toBe("/more/software");
    expect(SOFTWARE_HUB_ENTRY.lensCount).toBe(SOFTWARE_HUB_LENSES.length);
    expect(SOFTWARE_HUB_LENSES[0]).toEqual({
      to: "/more/software",
      label: "Overview",
      exact: true,
    });
    expect(new Set(SOFTWARE_HUB_LENSES.map((lens) => lens.to)).size).toBe(
      SOFTWARE_HUB_LENSES.length,
    );
    expect(
      SOFTWARE_HUB_LENSES.every(
        (lens) =>
          lens.to === SOFTWARE_HUB_ENTRY.to || lens.to.startsWith(SOFTWARE_HUB_ENTRY.to + "/"),
      ),
    ).toBe(true);
  });

  it("opens software without selecting it as the active industry", () => {
    const source = readFileSync("src/components/atlas/HubSwitcher.tsx", "utf8");
    const softwareBranch = source.slice(
      source.indexOf('if (h.kind === "software")'),
      source.indexOf("const active = h.id === hubId"),
    );
    expect(softwareBranch).toContain("to={h.to}");
    expect(softwareBranch).not.toMatch(/select\(/);
    expect(source).toContain("select(h.id)");
  });

  it("keeps both existing hub routes and Genesis and comparison navigation", () => {
    const source = readFileSync("src/routes/_app.more.hubs.index.tsx", "utf8");
    expect(source).toContain('to="/more/hubs/$hubId"');
    expect(source).toContain("to={h.to}");
    expect(source).toContain('to="/more/hubs/genesis"');
    expect(source).toContain('to="/more/hubs/comparison"');
  });

  it("does not change the shared registry-kind calculation", () => {
    const counts = new Map<string, number>();
    for (const hub of INDUSTRY_HUBS) {
      for (const registry of hub.registries) {
        counts.set(registry.kind, (counts.get(registry.kind) ?? 0) + 1);
      }
    }
    expect(sharedRegistryKinds()).toEqual(
      [...counts].filter(([, n]) => n > 1).map(([kind]) => kind),
    );
  });
});
