// Skill Diagnostics — skill loading.
//
// Skill markdown is read at build time from the same directories the agent
// reads: .workspace/skills (active) and .agents/skills (drafts). No runtime
// filesystem access, so this is safe in the Worker runtime and the browser.
import { parseSkill } from "./parse";
import type { ParsedSkill } from "./types";

const active = import.meta.glob("/.workspace/skills/*/SKILL.md", {
  query: "?raw", import: "default", eager: true,
}) as Record<string, string>;

const drafts = import.meta.glob("/.agents/skills/*/SKILL.md", {
  query: "?raw", import: "default", eager: true,
}) as Record<string, string>;

function collect(files: Record<string, string>): ParsedSkill[] {
  return Object.entries(files).map(([path, raw]) => parseSkill(raw, path));
}

/** Active skills win when a draft with the same name exists. */
export function loadSkills(): ParsedSkill[] {
  const byName = new Map<string, ParsedSkill>();
  for (const s of collect(drafts)) byName.set(s.name, s);
  for (const s of collect(active)) byName.set(s.name, s);
  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
}
