// Universal Registry Framework — dev-time validator.
// Warns (never throws) when the manifest drifts from reality.

import { REGISTRY_MANIFEST } from "./manifest";
import { KNOWN_EVENT_NAMES } from "@/modules/steward/lib/registry";
import type { Database } from "@/integrations/supabase/types";

type TableName = keyof Database["public"]["Tables"];

const KNOWN_TABLES = new Set<string>();
// Populated lazily from a caller (dev boot) to avoid pulling the huge Database type at runtime.
export function registerKnownTables(names: readonly string[]) {
  for (const n of names) KNOWN_TABLES.add(n);
}

export interface ValidationIssue {
  kind: string;
  level: "warn" | "info";
  message: string;
}

export function validateManifest(): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const knownEvents = new Set(KNOWN_EVENT_NAMES);
  for (const r of REGISTRY_MANIFEST) {
    if (r.status === "live" || r.status === "partial") {
      if (r.tableNames.length === 0) {
        issues.push({ kind: r.kind, level: "warn", message: `${r.kind}: status=${r.status} but no tableNames declared` });
      }
      if (KNOWN_TABLES.size > 0) {
        for (const t of r.tableNames) {
          if (!KNOWN_TABLES.has(t)) {
            issues.push({ kind: r.kind, level: "warn", message: `${r.kind}: table '${t}' not in Supabase schema` });
          }
        }
      }
      for (const e of r.duties.emits) {
        if (!knownEvents.has(e)) {
          issues.push({ kind: r.kind, level: "info", message: `${r.kind}: emits '${e}' not in Steward registry` });
        }
      }
    }
  }
  return issues;
}

// Re-export TableName type for callers that want to type-check.
export type { TableName };
