// HomeFlow evidence intake — declarative, pure, non-canonical.
//
// This module describes WHAT evidence is missing and validates a DRAFT of it.
// It owns no truth. A draft recorded here never becomes a canonical
// declaration, never edits src/modules/software/registry.ts, never writes to a
// database, and never resolves a typed absence. Until a steward records the
// evidence canonically, the HomeFlow repository and deployment facts stay
// exactly as absent as they are today.

export type EvidenceGapId = "homeflow.repository" | "homeflow.deployment";

export interface EvidenceFieldSpec {
  key: string;
  label: string;
  hint: string;
  /** A field may be left blank; blank stays a typed absence, never a guess. */
  required: boolean;
  /** Optional shape check. Returns a reason when the value is not usable. */
  validate?: (value: string) => string | null;
}

export interface EvidenceGapSpec {
  id: EvidenceGapId;
  subjectId: string;
  title: string;
  /** The declaration that is missing, stated exactly. */
  missing: string;
  /** Where the absence is recorded today. */
  absenceSource: string;
  /** Existing inspection surface the gap is shown on. */
  inspectionRoute: string;
  fields: EvidenceFieldSpec[];
}

function url(value: string): string | null {
  if (!/^https?:\/\/\S+\.\S+/.test(value)) return "Must be a full http(s) URL.";
  return null;
}

export const EVIDENCE_GAPS: readonly EvidenceGapSpec[] = [
  {
    id: "homeflow.repository",
    subjectId: "repo.homeflow",
    title: "HomeFlow repository evidence",
    missing: "Repository provider and repository URL for repo.homeflow.",
    absenceSource: "src/modules/software/registry.ts · repo.homeflow.provider / .url (not-yet-declared)",
    inspectionRoute: "/more/software/repositories",
    fields: [
      { key: "provider", label: "Provider", hint: "e.g. GitHub, GitLab, Lovable", required: true },
      { key: "url", label: "Repository URL", hint: "Full https URL to the repository", required: true, validate: url },
      { key: "defaultBranch", label: "Default branch", hint: "Leave blank if not known", required: false },
      { key: "witnessedBy", label: "Witnessed by", hint: "Who observed this, and where", required: true },
    ],
  },
  {
    id: "homeflow.deployment",
    subjectId: "product.homeflow",
    title: "HomeFlow deployment evidence",
    missing: "Deployment environment, version and status for product.homeflow.",
    absenceSource: "src/modules/software/registry.ts · product.homeflow.health.deployment (unknown)",
    inspectionRoute: "/more/software/deployments",
    fields: [
      { key: "environment", label: "Environment", hint: "e.g. production, preview", required: true },
      { key: "url", label: "Deployed URL", hint: "Full https URL, if one is reachable", required: false, validate: url },
      { key: "version", label: "Version or commit", hint: "Tag, release or commit SHA", required: true },
      { key: "status", label: "Status", hint: "e.g. live, degraded, offline", required: true },
      { key: "witnessedBy", label: "Witnessed by", hint: "Who observed this, and where", required: true },
    ],
  },
] as const;

export function gapById(id: string): EvidenceGapSpec | undefined {
  return EVIDENCE_GAPS.find((g) => g.id === id);
}

export type DraftValues = Record<string, string>;

export interface DraftIssue {
  fieldKey: string;
  reason: string;
}

export type DraftState =
  | { kind: "empty"; issues: DraftIssue[] }
  | { kind: "incomplete"; issues: DraftIssue[] }
  | { kind: "complete"; issues: [] };

/**
 * Validate a draft. `complete` means only that the draft is well formed and
 * could be taken to a steward — never that the absence is resolved.
 */
export function validateDraft(gap: EvidenceGapSpec, values: DraftValues): DraftState {
  const issues: DraftIssue[] = [];
  let filled = 0;

  for (const f of gap.fields) {
    const raw = (values[f.key] ?? "").trim();
    if (!raw) {
      if (f.required) issues.push({ fieldKey: f.key, reason: `${f.label} is still absent.` });
      continue;
    }
    filled += 1;
    const bad = f.validate?.(raw);
    if (bad) issues.push({ fieldKey: f.key, reason: `${f.label}: ${bad}` });
  }

  if (filled === 0) return { kind: "empty", issues };
  if (issues.length > 0) return { kind: "incomplete", issues };
  return { kind: "complete", issues: [] };
}

/**
 * Render the draft as a plain-text declaration a steward can carry into the
 * canonical registry by hand. Emitting this text changes nothing.
 */
export function draftDeclaration(gap: EvidenceGapSpec, values: DraftValues, at: string): string {
  const lines = [
    `# Evidence draft — ${gap.title}`,
    `subject: ${gap.subjectId}`,
    `drafted_at: ${at}`,
    `status: DRAFT — not canonical. The typed absence at ${gap.absenceSource} still stands.`,
    "",
  ];
  for (const f of gap.fields) {
    const raw = (values[f.key] ?? "").trim();
    lines.push(`${f.key}: ${raw || "(absent — not declared)"}`);
  }
  return lines.join("\n");
}

export const DRAFT_STORAGE_KEY = "atlas.evidence-intake.v1";
