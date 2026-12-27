import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCultureFile } from "../culture-file";
import { HOLON_TEMPLATE_BY_KEY } from "../../../holons/taxonomy";

const root = resolve(process.cwd(), "docs/seed/holonata-2026-12-27");
const read = (file: string) => readFileSync(resolve(root, file));
const hash = (file: string) => createHash("sha256").update(read(file)).digest("hex").toUpperCase();

const revisions = [
  {
    file: "bits-pki-debian-genome-v1.json",
    sha: "45E2ABABFE1E2ABD5A5FA5B657F2E3D7AB4322F36A52ABADC8F6A28D18FE2848",
    count: 5,
  },
  {
    file: "bits-pki-debian-alpine-tinycore-genome-v2.json",
    sha: "9D0DB67BF35A6476B0AB56946BFCCF2560229CFBC0E202FEEA43D49CFC4A32CB",
    count: 11,
  },
  {
    file: "bits-pki-debian-alpine-tinycore-bsd-genome-v3.json",
    sha: "ABC600C84DA4FB63E7E3049FD419707FAB19E0631A2F9F2FEF6E1A831A721F27",
    count: 15,
  },
] as const;

type Genome = {
  authority: string;
  capabilities: { id: string }[];
  lineage?: { parentFilename: string; parentSHA256: string };
};
describe("27 December Holonata seed packet", () => {
  it("preserves all original bytes, parent hashes and capability identities", () => {
    let previous: string[] = [];
    for (const [index, revision] of revisions.entries()) {
      expect(hash(revision.file)).toBe(revision.sha);
      const genome = JSON.parse(read(revision.file).toString("utf8")) as Genome;
      expect(genome.authority).toBe("evidence-only");
      const ids = genome.capabilities.map(({ id }) => id);
      expect(ids).toHaveLength(revision.count);
      expect(new Set(ids).size).toBe(ids.length);
      expect(previous.every((id) => ids.includes(id))).toBe(true);
      if (index > 0) {
        expect(genome.lineage?.parentFilename).toBe(revisions[index - 1]!.file);
        expect(genome.lineage?.parentSHA256).toBe(revisions[index - 1]!.sha);
      }
      previous = ids;
    }
  });

  it("reuses exactly seven founding template keys and numbers without authority", () => {
    const file = "founding-office-cohort-v1.json";
    expect(hash(file)).toBe("09A1038B3421D01C3A5B45EF46DD184654CE3EF7235C3E394DCA73AB7930148E");
    const office = JSON.parse(read(file).toString("utf8")) as {
      source: { parent_sha256: string };
      cohort: { key: string; number: number; canonical_maturity: string }[];
      authority: { automatic_grants: boolean; persistent_agents_started: boolean };
    };
    expect(office.source.parent_sha256).toBe(revisions[2].sha);
    expect(office.cohort).toHaveLength(7);
    expect(new Set(office.cohort.map((role) => role.key)).size).toBe(7);
    for (const role of office.cohort) {
      expect(HOLON_TEMPLATE_BY_KEY[role.key]?.number).toBe(role.number);
      expect(role.canonical_maturity).toBe("template");
    }
    expect(office.authority.automatic_grants).toBe(false);
    expect(office.authority.persistent_agents_started).toBe(false);
  });

  it("validates all 16 distinct culture import rows with the real Hall parser", () => {
    const slugs: string[] = [];
    const packets = [
      ["chinese-chamber.csv", 9, "held"],
      ["bodhisattva-chamber.csv", 5, "active"],
      ["daoist-sages-addendum.csv", 2, "held"],
    ] as const;
    for (const [file, count, status] of packets) {
      const preview = parseCultureFile(read(file).toString("utf8"), file);
      expect(preview.issues).toEqual([]);
      expect(preview.valid).toHaveLength(count);
      expect(preview.valid.every((row) => row.status === status)).toBe(true);
      slugs.push(...preview.valid.map((row) => row.slug));
    }
    expect(new Set(slugs).size).toBe(16);
  });
});
