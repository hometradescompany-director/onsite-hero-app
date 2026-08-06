// Skill Diagnostics — parser + matcher contract tests.
import { describe, expect, it } from "vitest";
import { parseSkill } from "../parse";
import { diagnose, diagnoseAll } from "../match";

const SKILL = `---
name: system-architect
description: Architecture gatekeeper for HTC Hub. Use before adding a module, creating database tables, designing a workflow. Triggers on "add module", "new table".
---

# System Architect

## The spine

Permanent pillars: Operations · Intelligence · Communication · Strategy · Steward.

## Before writing any code

- What does it own? (single source of truth)
- What does it know?
- What events does it emit?
- What relationships does it maintain?

## Invariants

- NEVER duplicate storage. Reference it; don't copy it.
- NEVER create a parallel system alongside one that could be extended.
`;

const skill = parseSkill(SKILL, ".workspace/skills/system-architect/SKILL.md");

describe("parseSkill", () => {
  it("reads name and description", () => {
    expect(skill.name).toBe("system-architect");
    expect(skill.description).toContain("Architecture gatekeeper");
  });

  it("extracts quoted trigger phrases", () => {
    expect(skill.triggerPhrases).toEqual(["add module", "new table"]);
  });

  it("derives trigger terms and drops stop words", () => {
    expect(skill.triggerTerms).toContain("module");
    expect(skill.triggerTerms).toContain("tables");
    expect(skill.triggerTerms).not.toContain("the");
  });

  it("collects invariants and ownership questions", () => {
    expect(skill.invariants).toHaveLength(2);
    expect(skill.ownershipQuestions.map((q) => q.text)).toEqual([
      "What does it own? (single source of truth)",
      "What does it know?",
      "What events does it emit?",
      "What relationships does it maintain?",
    ]);
  });

  it("lists sections", () => {
    expect(skill.sections).toEqual(["The spine", "Before writing any code", "Invariants"]);
  });
});

describe("diagnose", () => {
  it("fires on a module request and flags the ownership questions", () => {
    const d = diagnose(skill, "Add module for warranty claims");
    expect(d.fired).toBe(true);
    expect(d.hits.some((h) => h.kind === "phrase" && h.value === "add module")).toBe(true);
    expect(d.flaggedOwnershipQuestions).toHaveLength(4);
  });

  it("fires on a table request", () => {
    const d = diagnose(skill, "I need a new table for supplier rebates");
    expect(d.fired).toBe(true);
    expect(d.flaggedInvariants.length).toBeGreaterThan(0);
  });

  it("flags the duplicate-storage invariant when storage is duplicated", () => {
    const d = diagnose(skill, "Add a module that stores the customer address again");
    expect(d.flaggedInvariants.some((c) => /duplicate storage/i.test(c.text))).toBe(true);
  });

  it("stays silent and flags nothing for an unrelated request", () => {
    const d = diagnose(skill, "Make the header green");
    expect(d.fired).toBe(false);
    expect(d.score).toBe(0);
    expect(d.flaggedInvariants).toEqual([]);
    expect(d.flaggedOwnershipQuestions).toEqual([]);
  });

  it("weights phrase matches above bare term matches", () => {
    const phrase = diagnose(skill, "add module");
    const term = diagnose(skill, "workflow");
    expect(phrase.score).toBeGreaterThan(term.score);
  });
});

describe("diagnoseAll", () => {
  it("sorts by descending score", () => {
    const other = parseSkill(`---\nname: other\ndescription: Handles invoices only.\n---\n\n# Other\n`, "other");
    const results = diagnoseAll([other, skill], "add module with a new table");
    expect(results[0]!.skill.name).toBe("system-architect");
    expect(results[1]!.fired).toBe(false);
  });
});
