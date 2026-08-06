// Skill Diagnostics — SKILL.md parser.
//
// Pure. Takes raw markdown, returns the trigger surface and the clauses a
// diagnosis can flag. Kept separate from loading so it is unit-testable.
import type { ParsedSkill, SkillClause } from "./types";

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "for", "to", "of", "in", "on", "is", "it",
  "use", "used", "using", "before", "when", "this", "that", "with", "any",
  "every", "skill", "triggers", "trigger", "your", "you", "not", "are", "be",
  "hub", "htc", "x",
]);

function stripMarkdown(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1")
    .trim();
}

function splitFrontmatter(raw: string): { frontmatter: string; body: string } {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw.replace(/\r\n/g, "\n"));
  if (!m) return { frontmatter: "", body: raw };
  return { frontmatter: m[1] ?? "", body: m[2] ?? "" };
}

function frontmatterValue(frontmatter: string, key: string): string {
  const m = new RegExp(`^${key}:\\s*(.+)$`, "m").exec(frontmatter);
  return (m?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
}

/** Bullet lines grouped by the "## " section they appear under. */
function bulletsBySection(body: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  let section = "(preamble)";
  for (const line of body.split("\n")) {
    const heading = /^#{2,3}\s+(.*)$/.exec(line);
    if (heading) {
      section = stripMarkdown(heading[1] ?? "");
      if (!out.has(section)) out.set(section, []);
      continue;
    }
    const bullet = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(line);
    if (bullet) {
      const list = out.get(section) ?? [];
      list.push(stripMarkdown(bullet[1] ?? ""));
      out.set(section, list);
    }
  }
  return out;
}

export function parseSkill(raw: string, source: string): ParsedSkill {
  const { frontmatter, body } = splitFrontmatter(raw);
  const description = frontmatterValue(frontmatter, "description");
  const name = frontmatterValue(frontmatter, "name") || source;

  const triggerPhrases = Array.from(description.matchAll(/"([^"]+)"/g))
    .map((m) => (m[1] ?? "").toLowerCase().trim())
    .filter(Boolean);

  const triggerTerms = Array.from(
    new Set(
      description
        .toLowerCase()
        .replace(/"[^"]*"/g, " ")
        .split(/[^a-z]+/)
        .map((w) => w.trim())
        .filter((w) => w.length > 3 && !STOP_WORDS.has(w)),
    ),
  );

  const sectionBullets = bulletsBySection(body);
  const invariants: SkillClause[] = [];
  const ownershipQuestions: SkillClause[] = [];

  for (const [section, bullets] of sectionBullets) {
    const isInvariantSection = /invariant|rule|never|design/i.test(section);
    for (const text of bullets) {
      if (isInvariantSection || /^never\b|^always\b|^avoid\b/i.test(text)) {
        invariants.push({ section, text });
      }
      if (text.trim().endsWith("?") || /^what does it |^what events does it |^what relationships/i.test(text)) {
        ownershipQuestions.push({ section, text });
      }
    }
  }

  const sections = Array.from(body.matchAll(/^##\s+(.*)$/gm)).map((m) => stripMarkdown(m[1] ?? ""));

  return { name, description, source, triggerPhrases, triggerTerms, invariants, ownershipQuestions, sections };
}
