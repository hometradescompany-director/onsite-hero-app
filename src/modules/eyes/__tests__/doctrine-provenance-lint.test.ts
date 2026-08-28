import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  formatFindings,
  lintProvenanceEntries,
  parseProvenanceEntries,
} from "../provenance/lint";

const DOCTRINE = readFileSync(
  resolve(process.cwd(), "src/modules/eyes/DOCTRINE.md"),
  "utf8",
);

describe("Eyes doctrine provenance lint", () => {
  it("the live doctrine has no provenance violations", () => {
    const findings = lintProvenanceEntries(DOCTRINE);
    expect(formatFindings(findings)).toBe("");
  });

  it("finds the recorded entries", () => {
    const entries = parseProvenanceEntries(DOCTRINE);
    expect(entries.length).toBeGreaterThan(0);
    for (const e of entries) expect(e.fields["not established"]).toBeTruthy();
  });

  it("rejects an entry with no evidence/interpretation boundary", () => {
    const bad = `## Developmental provenance

### 2026-01-01 — thing

- **Established:** something happened.
- **Status:** contextual.
`;
    const rules = lintProvenanceEntries(bad).map((f) => f.rule);
    expect(rules).toContain("missing-not-established");
  });

  it("rejects unestablished causation outside the denial line", () => {
    const bad = `## Developmental provenance

### 2026-01-01 — thing

- **Established:** the overlay was caused by the update.
- **Not established:** nothing proves a link.
- **Status:** contextual.
`;
    const findings = lintProvenanceEntries(bad);
    expect(findings.map((f) => f.rule)).toContain("unestablished-causation");
    expect(findings).toHaveLength(1);
  });

  it("requires an ISO date heading", () => {
    const bad = `## Developmental provenance

### floating overlays

- **Established:** x.
- **Not established:** y.
- **Status:** contextual.
`;
    expect(lintProvenanceEntries(bad).map((f) => f.rule)).toContain(
      "missing-heading-date",
    );
  });

  it("returns nothing when there is no provenance section", () => {
    expect(lintProvenanceEntries("# Eyes\n\nno section here")).toEqual([]);
  });
});
