// Eyes doctrine provenance lint — pure, no I/O.
//
// Enforces the shape in ../provenance-template.md against the entries under
// "## Developmental provenance" in DOCTRINE.md: evidence and interpretation must
// stay separable, and no entry may assert causation it has not established.

export type ProvenanceLintFinding = {
  entry: string;
  rule:
    | "missing-established"
    | "missing-not-established"
    | "missing-status"
    | "unestablished-causation"
    | "empty-field"
    | "missing-heading-date";
  message: string;
};

export type ProvenanceEntry = {
  heading: string;
  body: string;
  fields: Record<string, string>;
};

const SECTION_HEADING = "## Developmental provenance";

/** Causal verbs that may only appear where causation is being denied. */
const CAUSAL_PATTERNS: RegExp[] = [
  /\bcaused by\b/i,
  /\bcaused the\b/i,
  /\bproves?\b/i,
  /\bproven\b/i,
  /\bbecause of\b/i,
  /\bas a result of\b/i,
  /\bresulted in\b/i,
  /\btherefore\b/i,
  /\bdemonstrates that\b/i,
  /\bconfirms that\b/i,
];

const DENIAL_FIELDS = new Set(["not established"]);

/** Extracts the provenance entries from a doctrine markdown document. */
export function parseProvenanceEntries(markdown: string): ProvenanceEntry[] {
  const lines = markdown.split("\n");
  const start = lines.findIndex((l) => l.trim() === SECTION_HEADING);
  if (start === -1) return [];

  const section: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^##\s/.test(line)) break;
    section.push(line);
  }

  const entries: ProvenanceEntry[] = [];
  let current: { heading: string; body: string[] } | null = null;
  for (const line of section) {
    const heading = /^###\s+(.*)$/.exec(line);
    if (heading) {
      if (current) entries.push(toEntry(current));
      current = { heading: heading[1]!.trim(), body: [] };
      continue;
    }
    if (current) current.body.push(line);
  }
  if (current) entries.push(toEntry(current));
  return entries;
}

function toEntry(raw: { heading: string; body: string[] }): ProvenanceEntry {
  const body = raw.body.join("\n");
  const fields: Record<string, string> = {};
  let key: string | null = null;
  for (const line of raw.body) {
    const match = /^[-*]\s+\*\*(.+?):\*\*\s*(.*)$/.exec(line);
    if (match) {
      key = match[1]!.trim().toLowerCase();
      fields[key] = match[2]!.trim();
      continue;
    }
    if (key && line.trim() && /^\s+/.test(line)) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim();
    } else if (!line.trim()) {
      key = null;
    }
  }
  return { heading: raw.heading, body, fields };
}

/** Returns every rule violation. An empty array means the doctrine is clean. */
export function lintProvenanceEntries(markdown: string): ProvenanceLintFinding[] {
  const findings: ProvenanceLintFinding[] = [];

  for (const entry of parseProvenanceEntries(markdown)) {
    const at = (rule: ProvenanceLintFinding["rule"], message: string) =>
      findings.push({ entry: entry.heading, rule, message });

    if (!/^\d{4}-\d{2}-\d{2}/.test(entry.heading)) {
      at("missing-heading-date", "heading must start with an ISO date (YYYY-MM-DD)");
    }

    for (const required of ["established", "not established", "status"] as const) {
      if (!(required in entry.fields)) {
        at(
          required === "established"
            ? "missing-established"
            : required === "not established"
              ? "missing-not-established"
              : "missing-status",
          `missing required **${required}:** line — see src/modules/eyes/provenance-template.md`,
        );
      } else if (!entry.fields[required]) {
        at("empty-field", `**${required}:** is present but empty`);
      }
    }

    for (const [field, value] of Object.entries(entry.fields)) {
      if (DENIAL_FIELDS.has(field)) continue;
      for (const pattern of CAUSAL_PATTERNS) {
        if (pattern.test(value)) {
          at(
            "unestablished-causation",
            `**${field}:** asserts causation (${pattern.source}); causal language belongs only in **Not established:**`,
          );
        }
      }
    }
  }

  return findings;
}

export function formatFindings(findings: ProvenanceLintFinding[]): string {
  return findings.map((f) => `- [${f.rule}] ${f.entry}: ${f.message}`).join("\n");
}
