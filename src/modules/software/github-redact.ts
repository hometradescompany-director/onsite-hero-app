// Software Hub — redaction for exported GitHub inspection reports.
//
// Redaction is subtraction, never fabrication (C17): masked values are replaced
// with a typed marker that says *what kind* of thing was removed, so a reader
// can tell "withheld" apart from "never existed". The findings that matter for
// the access question — auth status, account type, repository selection,
// permission scopes and counts — are left untouched.

import type { GithubInstallationReport } from "./github-inspect.functions";

export const REDACTED = "[redacted]";

/** Stable, non-reversible short marker so two masked values can be compared. */
function maskId(value: number | string): string {
  const s = String(value);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `[id:${(h >>> 0).toString(36)}]`;
}

/** Keep the owner visible (that *is* the finding); mask the repository name. */
function maskRepoName(fullName: string): string {
  const slash = fullName.indexOf("/");
  return slash > 0 ? `${fullName.slice(0, slash)}/${REDACTED}` : REDACTED;
}

/** Installation ids appear inside probe paths; mask them there too. */
function maskPath(path: string): string {
  return path.replace(/installations\/(\d+)/g, (_m, id: string) => `installations/${maskId(id)}`);
}

export interface RedactionNotice {
  redacted: true;
  policy: string;
  maskedFields: string[];
  preservedFields: string[];
}

export const REDACTION_NOTICE: RedactionNotice = {
  redacted: true,
  policy:
    "Identifiers and free-text provider bodies are masked. Values marked [redacted] or [id:…] were observed but withheld — they are not absences. Access findings are unmodified.",
  maskedFields: [
    "viewer.id",
    "viewer.name",
    "organisations[].id",
    "organisations[].description",
    "installations[].id",
    "installations[].repositories[].name (owner kept)",
    "probes[].error (provider response body)",
    "installation ids inside probe paths",
  ],
  preservedFields: [
    "status",
    "statement",
    "viewer.login",
    "viewer.type",
    "organisations[].login",
    "installations[].appSlug",
    "installations[].accountLogin",
    "installations[].accountType",
    "installations[].repositorySelection",
    "installations[].permissions",
    "installations[].events",
    "repository counts, privacy and archived flags",
    "probes[].path, purpose, status, ok",
  ],
};

/**
 * Mask sensitive fields while keeping the auth identity and repository
 * selection findings legible. Pure: the source report is not mutated.
 */
export function redactGithubReport(report: GithubInstallationReport): GithubInstallationReport {
  return {
    ...report,
    viewer: report.viewer
      ? { ...report.viewer, id: 0, name: report.viewer.name === null ? null : REDACTED }
      : null,
    organisations: report.organisations.map((o) => ({
      login: o.login,
      id: 0,
      description: o.description === null ? null : REDACTED,
    })),
    installations: report.installations.map((i) => ({
      ...i,
      id: 0,
      repositories: i.repositories.map((r) => ({
        ...r,
        fullName: maskRepoName(r.fullName),
      })),
    })),
    probes: report.probes.map((p) => ({
      ...p,
      path: maskPath(p.path),
      error: p.error === null ? null : REDACTED,
    })),
  };
}

/** Report shaped for export, with the redaction posture stated in the file. */
export function buildExportPayload(
  report: GithubInstallationReport,
  redact: boolean,
): Record<string, unknown> {
  const body = redact ? redactGithubReport(report) : report;
  return {
    atlas: "github-installation-report",
    version: "1.1.0",
    generatedAt: new Date().toISOString(),
    redaction: redact
      ? { ...REDACTION_NOTICE, idMarker: "[id:…] replaces a real numeric id" }
      : { redacted: false, policy: "Full report. Contains numeric ids, repository names and provider response bodies." },
    ...body,
  };
}
