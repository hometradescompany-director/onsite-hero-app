import { neutralizeCsvFormula } from "@/lib/csv-safe";
// Cosmos audit export — pure.
//
// An export is a projection of what the drawer is currently showing, never a
// stored artefact: the rows handed in are the rows written out. Shapes are
// declared locally so this module stays client-safe (the server module that
// produces them is blocked from client bundles).

export interface AuditExportAccess {
  id: string;
  kind: "read" | "write";
  label: string;
  detail: string;
  source: string;
  at: string;
}

export interface AuditExportGrant {
  id: string;
  verb: string;
  subjectKind: string;
  state: string;
  detail: string;
  at: string;
}

export interface AuditExportDenial {
  id: string;
  label: string;
  reason: string;
  stage: string;
  source: string;
  at: string;
}

export interface AuditExportInput {
  node: { id: string; label: string };
  scope: { prefixes: string[]; domains: string[]; subjects: string[] };
  sinceHours: number;
  capturedAt?: string;
  access: AuditExportAccess[];
  grants: AuditExportGrant[];
  denials: AuditExportDenial[];
}

export type AuditExportFormat = "csv" | "json";

function csvCell(value: unknown): string {
  const s = neutralizeCsvFormula(value === null || value === undefined ? "" : String(value));
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvRows(rows: Array<Array<unknown>>): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

/** One flat CSV covering all three sections, distinguished by `section`. */
export function buildAuditCsv(input: AuditExportInput): string {
  const header = [
    "section",
    "at",
    "id",
    "kind_or_verb",
    "label_or_subject",
    "state_or_reason",
    "stage",
    "source",
    "detail",
  ];
  const rows: Array<Array<unknown>> = [header];

  for (const a of input.access) {
    rows.push(["access", a.at, a.id, a.kind, a.label, "", "", a.source, a.detail]);
  }
  for (const g of input.grants) {
    rows.push(["grant", g.at, g.id, g.verb, g.subjectKind, g.state, "", "", g.detail]);
  }
  for (const d of input.denials) {
    rows.push(["denial", d.at, d.id, "", d.label, d.reason, d.stage, d.source, ""]);
  }

  return csvRows(rows);
}

export function buildAuditJson(input: AuditExportInput): string {
  return JSON.stringify(
    {
      atlas: "cosmos-audit-trail",
      capturedAt: input.capturedAt ?? new Date().toISOString(),
      node: input.node,
      scope: input.scope,
      window: { sinceHours: input.sinceHours },
      counts: {
        reads: input.access.filter((a) => a.kind === "read").length,
        writes: input.access.filter((a) => a.kind === "write").length,
        grants: input.grants.length,
        denials: input.denials.length,
      },
      access: input.access,
      grants: input.grants,
      denials: input.denials,
    },
    null,
    2,
  );
}

export function auditExportFilename(
  input: AuditExportInput,
  format: AuditExportFormat,
): string {
  const safeNode = (input.node.label || input.node.id).replace(/[^a-z0-9_-]/gi, "-");
  const stamp = (input.capturedAt ?? new Date().toISOString())
    .replace(/[:.]/g, "-")
    .replace(/Z$/, "");
  return `${safeNode}_audit_${input.sinceHours}h_${stamp}.${format}`;
}

/** Render + download in the browser. Returns the filename written. */
export function downloadAuditExport(
  input: AuditExportInput,
  format: AuditExportFormat,
): { ok: true; filename: string } | { ok: false; reason: string } {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return { ok: false, reason: "Export is only available in the browser." };
  }
  const body = format === "csv" ? buildAuditCsv(input) : buildAuditJson(input);
  const mime = format === "csv" ? "text/csv" : "application/json";
  const filename = auditExportFilename(input, format);

  const url = URL.createObjectURL(new Blob([body], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true, filename };
}
