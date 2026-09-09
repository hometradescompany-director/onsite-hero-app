/**
 * Registry mirror DRY RUN — inspection only.
 *
 * Maps every REGISTRY_MANIFEST definition to a module location on disk and
 * reports provable drift. It writes NOTHING: no manifest edit, no database
 * write, no registry_definitions sync, no event. Applying any finding is a
 * separate, separately authorised step.
 *
 *   bun scripts/registry-mirror-dryrun.mts            # human report
 *   bun scripts/registry-mirror-dryrun.mts --json     # machine report
 */
import { existsSync } from "node:fs";
import { REGISTRY_MANIFEST } from "../src/modules/registry/manifest";

type Code =
  | "OWNER_MODULE_UNASSIGNED"
  | "OWNER_MODULE_NOT_FOUND"
  | "ACTIVE_WITHOUT_TABLES"
  | "ACTIVE_WITHOUT_EVENT_PREFIX"
  | "EVENT_PREFIX_MISMATCH"
  | "DUPLICATE_KIND";

interface Finding {
  code: Code;
  kind: string;
  detail: string;
}

/** Candidate on-disk locations a declared ownerModule could resolve to. */
function resolveModule(owner: string): string | null {
  const candidates = [
    `src/modules/${owner}`,
    `src/modules/${owner}.ts`,
    `src/features/${owner}`,
    `src/atlas/${owner}`,
    `src/lib/${owner}.ts`,
    `src/${owner}`,
  ];
  return candidates.find((c) => existsSync(c)) ?? null;
}

const findings: Finding[] = [];
const rows: {
  kind: string;
  status: string;
  pillar: string;
  ownerModule: string;
  resolvedPath: string | null;
}[] = [];

const seen = new Set<string>();

for (const r of REGISTRY_MANIFEST) {
  if (seen.has(r.kind)) {
    findings.push({ code: "DUPLICATE_KIND", kind: r.kind, detail: "Declared more than once in the manifest." });
  }
  seen.add(r.kind);

  const resolved = r.ownerModule === "unassigned" ? null : resolveModule(r.ownerModule);
  rows.push({
    kind: r.kind,
    status: r.status,
    pillar: r.pillar,
    ownerModule: r.ownerModule,
    resolvedPath: resolved,
  });

  const active = r.status === "live" || r.status === "partial";

  if (r.ownerModule === "unassigned") {
    findings.push({
      code: "OWNER_MODULE_UNASSIGNED",
      kind: r.kind,
      detail: `status=${r.status}; no owner module declared. Typed absence, not drift, for planned registries.`,
    });
  } else if (!resolved) {
    findings.push({
      code: "OWNER_MODULE_NOT_FOUND",
      kind: r.kind,
      detail: `ownerModule '${r.ownerModule}' does not resolve to a path on disk.`,
    });
  }

  if (active && r.tableNames.length === 0) {
    findings.push({ code: "ACTIVE_WITHOUT_TABLES", kind: r.kind, detail: `status=${r.status} but no tableNames declared.` });
  }
  if (active && !r.eventPrefix) {
    findings.push({ code: "ACTIVE_WITHOUT_EVENT_PREFIX", kind: r.kind, detail: `status=${r.status} but no eventPrefix declared.` });
  }
  if (r.eventPrefix) {
    const bad = r.duties.emits.filter((e) => !e.startsWith(r.eventPrefix!) && !e.startsWith("entity."));
    if (bad.length) {
      findings.push({
        code: "EVENT_PREFIX_MISMATCH",
        kind: r.kind,
        detail: `emits outside prefix '${r.eventPrefix}': ${bad.join(", ")}`,
      });
    }
  }
}

const byStatus = rows.reduce<Record<string, number>>((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});
const byCode = findings.reduce<Record<string, number>>((a, f) => ((a[f.code] = (a[f.code] ?? 0) + 1), a), {});

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ total: rows.length, byStatus, byCode, rows, findings }, null, 2));
} else {
  console.log(`Registry mirror dry run — INSPECTION ONLY (no writes)`);
  console.log(`definitions: ${rows.length}`);
  console.log(`by status: ${JSON.stringify(byStatus)}`);
  console.log(`resolved owner modules: ${rows.filter((r) => r.resolvedPath).length}`);
  console.log(`findings: ${findings.length} ${JSON.stringify(byCode)}\n`);
  for (const r of rows) {
    console.log(`${r.status.padEnd(8)} ${r.pillar.padEnd(14)} ${r.kind.padEnd(28)} ${r.ownerModule.padEnd(24)} ${r.resolvedPath ?? "—"}`);
  }
  console.log("");
  for (const f of findings) console.log(`${f.code.padEnd(30)} ${f.kind.padEnd(28)} ${f.detail}`);
}
