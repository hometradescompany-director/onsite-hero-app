import { it } from "vitest";
import fs from "node:fs";
import { parseSkill } from "@/modules/skill-diagnostics/parse";
import { diagnose } from "@/modules/skill-diagnostics/match";
const raw = fs.readFileSync(".workspace/skills/system-architect/SKILL.md","utf8");
const s = parseSkill(raw, "x");
const reqs = [
 "Add a module for warranty claims",
 "Create a new table for supplier rebates",
 "Build a scheduling feature that stores the customer address again",
 "Redesign how the quotes and invoices modules relate",
 "Make the invoice list button green",
 "Fix the typo on the login page",
];
it("dump", () => {
  for (const r of reqs) {
    const d = diagnose(s, r);
    console.log(JSON.stringify({r, fired:d.fired, score:d.score, hits:d.hits.map(h=>`${h.kind}:${h.value}`), inv:d.flaggedInvariants.map(c=>c.text.slice(0,60)), qs:d.flaggedOwnershipQuestions.length}, null, 1));
  }
});
