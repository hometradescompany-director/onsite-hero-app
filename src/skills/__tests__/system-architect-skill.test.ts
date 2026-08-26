// Lightweight contract test for the System Architect skill.
//
// It pins two things:
//   1. Triggering — the frontmatter description names the situations the skill
//      must be retrieved for (module changes, table changes, features,
//      workflows, architecture redesign).
//   2. Spine invariants — the body still states the five permanent pillars,
//      the four ownership questions, and the never-duplicate rules.
//
// This does not exercise the retrieval engine; it guards the only inputs the
// engine reads, so an edit that silently breaks triggering fails CI.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const CANDIDATES = [
  ".workspace/skills/system-architect/SKILL.md",
  ".agents/skills/system-architect/SKILL.md",
];

function loadSkill(): { frontmatter: string; body: string; path: string } {
  const path = CANDIDATES.map((p) => resolve(process.cwd(), p)).find((p) => existsSync(p));
  if (!path) throw new Error(`System Architect skill not found in: ${CANDIDATES.join(", ")}`);
  const raw = readFileSync(path, "utf8");
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`Skill at ${path} is missing YAML frontmatter`);
  return { frontmatter: match[1]!, body: match[2]!, path };
}

const skill = loadSkill();
const fm = skill.frontmatter.toLowerCase();
const body = skill.body.toLowerCase();

describe("system-architect skill — frontmatter", () => {
  it("declares the canonical skill name", () => {
    expect(skill.frontmatter).toMatch(/^name:\s*system-architect$/m);
  });

  it("has a description line", () => {
    expect(skill.frontmatter).toMatch(/^description:\s*\S/m);
  });
});

describe("system-architect skill — triggers", () => {
  const triggers: Array<[label: string, pattern: RegExp]> = [
    ["registry changes", /registry/],
    ["module changes", /module/],
    ["table / schema changes", /table/],
    ["contract changes", /contract/],
    ["event types", /event/],
    ["architecture redesign", /architect|redesign/],
    ["integration work", /integrat/],
  ];

  it.each(triggers)("description mentions %s", (_label, pattern) => {
    expect(fm).toMatch(pattern);
  });
});

describe("system-architect skill — spine invariants", () => {
  // The spine was generalised away from the HTC-specific pillars: Atlas's
  // permanent layers are Identity · Events · Relationships · Evidence ·
  // Stewardship. These are the layers the skill must keep naming.
  const layers = ["identity", "events", "relationships", "evidence", "stewardship"];

  it.each(layers)("names the %s layer", (layer) => {
    expect(body).toContain(layer);
  });

  it("forbids a sixth layer", () => {
    expect(body).toMatch(/never becomes a sixth layer/);
  });

  it("forbids duplicate storage", () => {
    expect(body).toMatch(/never duplicate storage/);
  });

  it("forbids parallel systems", () => {
    expect(body).toMatch(/never create a parallel system/);
  });

  it("keeps the four ownership questions", () => {
    for (const q of ["what does it own", "what does it know", "what events does it emit", "what relationships does it maintain"]) {
      expect(body).toContain(q);
    }
  });

  it("keeps the extend-before-create decision order", () => {
    expect(body).toMatch(/extend an existing registry[\s\S]*generalise[\s\S]*new registry/);
  });
});
