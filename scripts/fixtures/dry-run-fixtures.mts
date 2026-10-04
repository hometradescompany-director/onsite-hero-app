// Zero-write dry-run of the parsed fixture books through the real importer.
//
// Usage: bun scripts/fixtures/dry-run-fixtures.mts fixtures/parsed/*.json
//
// The client below can only SELECT. Every write verb throws, so even a bug in
// the importer cannot reach the database from this script. Reads go through
// the sandbox's read-only `lovable supabase query` tool.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { importFixture, type IngestClient } from "../../src/modules/tenancy/ingestion/import.server";
import type { FixturePayload } from "../../src/modules/tenancy/ingestion/contract";

const ident = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`refused identifier: ${s}`);
  return `"${s}"`;
};
const lit = (v: unknown) => `'${String(v).replace(/'/g, "''")}'`;

function query(sql: string): any[] {
  const out = execFileSync("lovable", ["supabase", "query", sql], { encoding: "utf8", maxBuffer: 64 << 20 });
  const start = out.indexOf("[");
  return start === -1 ? [] : JSON.parse(out.slice(start));
}

function readOnlyClient(): IngestClient {
  return {
    from(table: string) {
      const where: string[] = [];
      let cols = "*";
      const refuse = () => { throw new Error(`dry-run client refused a write to ${table}`); };
      const builder: any = {
        select(c: string) { cols = c.split(",").map((x) => ident(x.trim())).join(","); return builder; },
        eq(col: string, v: unknown) { where.push(`${ident(col)} = ${lit(v)}`); return builder; },
        in(col: string, vs: unknown[]) {
          where.push(vs.length ? `${ident(col)}::text in (${vs.map(lit).join(",")})` : "false");
          return builder;
        },
        run() {
          const sql = `select ${cols} from public.${ident(table)}${where.length ? " where " + where.join(" and ") : ""}`;
          try { return { data: query(sql), error: null }; } catch (e) { return { data: null, error: { message: String(e) } }; }
        },
        maybeSingle() { const r = builder.run(); return Promise.resolve({ data: r.data?.[0] ?? null, error: r.error }); },
        single() { return builder.maybeSingle(); },
        then(res: any, rej: any) { return Promise.resolve(builder.run()).then(res, rej); },
        insert: refuse, upsert: refuse, update: refuse, delete: refuse,
      };
      return builder;
    },
  };
}

const files = process.argv.slice(2);
mkdirSync("fixtures/dry-run", { recursive: true });
for (const f of files) {
  const payload = JSON.parse(readFileSync(f, "utf8")) as FixturePayload;
  const result = await importFixture(readOnlyClient(), payload, { authorised: true, dryRun: true });
  const tally: Record<string, number> = {};
  for (const d of result.decisions) tally[`${d.type}:${d.decision}`] = (tally[`${d.type}:${d.decision}`] ?? 0) + 1;
  const summary = {
    fixture_id: result.fixture_id, ok: result.ok, refused: result.refused ?? null,
    manifest_mismatches: result.manifest_mismatches ?? [], organisation_id: result.organisation_id ?? null,
    would_insert: result.inserted, would_adopt: result.adopted, skip_idempotent: result.skipped,
    stale_mappings: result.stale_mappings.length, needs_reconcile: result.reconcile_required.length,
    typed_absences: result.absences.length, by_type_and_decision: tally,
  };
  writeFileSync(`fixtures/dry-run/${payload.fixture_id}.json`, JSON.stringify({ summary, result }, null, 1));
  console.log(JSON.stringify(summary));
}
