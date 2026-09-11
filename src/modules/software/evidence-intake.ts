// HomeFlow evidence intake — declarative, pure, non-canonical.
//
// This module describes WHAT evidence is missing and validates a DRAFT of it.
// It owns no truth. A draft recorded here never becomes a canonical
// declaration, never edits src/modules/software/registry.ts, never writes to a
// database, and never resolves a typed absence. Until a steward records the
// evidence canonically, the HomeFlow repository and deployment facts stay
// exactly as absent as they are today.

import { HOMEFLOW_GITHUB_OBSERVATION } from "./homeflow-evidence";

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

// ---------------------------------------------------------------------------
// Observed evidence — defaults only.
//
// These values were directly observed through the connected Lovable project
// API on 2026-09-09. They pre-fill the draft form so a steward has something to
// check rather than retype. They are NOT canonical: the registry absences at
// repo.homeflow.provider / .url and product.homeflow.health.deployment still
// stand, and nothing here publishes, deploys or creates anything.
// ---------------------------------------------------------------------------

export const OBSERVATION_DATE = "2026-09-09";
export const OBSERVATION_SOURCE =
  "OpenAI Atlas Continuity via connected Lovable API, direct observation 2026-09-09";

export const HOMEFLOW_OBSERVED = {
  identity: "Home Flow AI",
  lovableProjectId: "bf557339-512f-4d4a-bd60-035578465ed6",
  sourceUrl: "https://lovable.dev/projects/bf557339-512f-4d4a-bd60-035578465ed6",
  previewUrl: "https://id-preview--bf557339-512f-4d4a-bd60-035578465ed6.lovable.app",
  version: "280aaee9ccbb7794b9cad7fe7b70f4b0e00b2093",
  projectStatus: "ready/completed",
  published: false,
  lastEditedAt: "2026-08-28T16:13:36.956Z",
} as const;

/** The Lovable URL is a source/project surface, not a git remote. */
export const REPOSITORY_QUALIFICATION =
  "The Lovable URL is HomeFlow's source/project surface and can never satisfy a Git remote. HomeFlow's Git remote is now directly observed: the connected GitHub API returned private repository hometradescompany-director/homeflow (id 1362078936, default branch main) on 2026-09-11. Nothing was cloned, mirrored, mutated or synced.";

/**
 * Superseded. The 2026-09-09 scoped search found no adequate match because the
 * repository is private; a failed search was never evidence of absence. Kept as
 * a historical observation only — see HISTORICAL_SEARCHES in homeflow-evidence.
 */
export const GITHUB_TYPED_ABSENCE_HISTORICAL = "searched with no adequate match" as const;

export const PUBLICATION_LIMITATION =
  "Observed unpublished (is_published: false). The reachable surface is a preview, not a production deployment; deployment health stays unknown.";

/** Evidence-backed default draft values, keyed by gap id. */
export const OBSERVED_DEFAULTS: Readonly<Record<EvidenceGapId, DraftValues>> = {
  "homeflow.repository": {
    provider: "GitHub",
    url: HOMEFLOW_GITHUB_OBSERVATION.cloneUrl,
    defaultBranch: HOMEFLOW_GITHUB_OBSERVATION.defaultBranch,
    witnessedBy: `Connected GitHub API, direct observation ${HOMEFLOW_GITHUB_OBSERVATION.observedAt}`,
  },
  "homeflow.deployment": {
    environment: "preview",
    url: HOMEFLOW_OBSERVED.previewUrl,
    version: HOMEFLOW_OBSERVED.version,
    status: "ready preview; unpublished",
    witnessedBy: OBSERVATION_SOURCE,
  },
};

/**
 * Merge observed defaults under a stored draft. Any non-empty stored value the
 * steward typed wins; defaults only ever fill a blank.
 */
export function withObservedDefaults(gapId: EvidenceGapId, stored: DraftValues | undefined): DraftValues {
  const defaults = OBSERVED_DEFAULTS[gapId] ?? {};
  const merged: DraftValues = { ...defaults };
  for (const [k, v] of Object.entries(stored ?? {})) {
    if ((v ?? "").trim()) merged[k] = v;
    else merged[k] = v; // an explicitly cleared field stays cleared
  }
  return merged;
}

/** Read-only note about the Atlas side of the seam. Not HomeFlow-owned truth. */
export const ATLAS_SEAM_NOTE = {
  atlasProjectUrl: "https://lovable.dev/projects/d387b620-9214-499c-9e87-1890a12131ad",
  atlasPreviewUrl: "https://id-preview--d387b620-9214-499c-9e87-1890a12131ad.lovable.app",
  inspectionRoute: "/more/homeflow-integration",
  eventIngressRoute: "/api/public/v1/integrations/homeflow/events",
  boundary:
    "HomeFlow owns product and domain truth. Atlas owns only its own federation declaration, pseudonymous mappings, and attributable event/evidence handoff.",
} as const;

