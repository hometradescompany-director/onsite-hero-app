/**
 * Offline export of the HomeFlow sync audit trail.
 *
 * Pure serialisation only. The audit trail carries non-sensitive reason codes,
 * timestamps and short operator notes — never claim content, tokens or subject
 * data — so an export is safe to hand to a reviewer.
 */

import type { AuditEntry } from "./types";

export type AuditExportFormat = "json" | "csv";

const COLUMNS = [
  "id",
  "at",
  "source",
  "effect",
  "reasonCode",
  "detail",
  "fromMode",
  "toMode",
] as const;

function csvCell(value: unknown): string {
  const s = value === undefined || value === null ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function auditToCsv(entries: readonly AuditEntry[]): string {
  const rows = [COLUMNS.join(",")];
  for (const e of entries) {
    rows.push(COLUMNS.map((c) => csvCell((e as unknown as Record<string, unknown>)[c])).join(","));
  }
  return `${rows.join("\n")}\n`;
}

export function auditToJson(entries: readonly AuditEntry[]): string {
  return `${JSON.stringify(
    { record: "homeflow.sync.audit/v1", exportedAt: new Date().toISOString(), entries },
    null,
    2,
  )}\n`;
}

export interface AuditExportFile {
  filename: string;
  mimeType: string;
  contents: string;
}

export function buildAuditExport(
  entries: readonly AuditEntry[],
  format: AuditExportFormat,
  stamp: string = new Date().toISOString().slice(0, 10),
): AuditExportFile {
  return format === "csv"
    ? {
        filename: `homeflow-sync-audit-${stamp}.csv`,
        mimeType: "text/csv;charset=utf-8",
        contents: auditToCsv(entries),
      }
    : {
        filename: `homeflow-sync-audit-${stamp}.json`,
        mimeType: "application/json",
        contents: auditToJson(entries),
      };
}

/** Browser-side download. No-op outside a document context. */
export function downloadAuditExport(file: AuditExportFile): boolean {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return false;
  const url = URL.createObjectURL(new Blob([file.contents], { type: file.mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = file.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}
