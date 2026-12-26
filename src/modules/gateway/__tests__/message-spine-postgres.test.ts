// Proves, on a disposable local PostgreSQL, that the event spine's unique
// de-duplication index gives the message ledger what it relies on: exactly one
// winner under simultaneous writers, and the same refusal after a restart.
// The index definition is the one read from the live spine on 2026-12-23.
// Skipped where no local PostgreSQL is installed; nothing touches a real database.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { envelopeDedupKey } from "../lib/message-ledger";

function detectLocalPostgres(): boolean {
  if (!["initdb", "pg_ctl", "psql", "createdb"].every((bin) => spawnSync("which", [bin]).status === 0)) return false;
  // Some sandboxes ship the binaries without the libraries initdb needs.
  const initdbPath = spawnSync("which", ["initdb"], { encoding: "utf8" }).stdout?.trim() ?? "";
  if (spawnSync("test", ["-f", join(resolve(initdbPath, "..", "..", "lib"), "dict_snowball.so")]).status === 0) return true;
  const pkglibdir = spawnSync("pg_config", ["--pkglibdir"], { encoding: "utf8" }).stdout?.trim();
  return Boolean(pkglibdir && spawnSync("test", ["-f", join(pkglibdir, "dict_snowball.so")]).status === 0);
}
const hasPostgres = detectLocalPostgres();

describe.skipIf(!hasPostgres)("event spine de-duplication on PostgreSQL", () => {
  let pgDir = "";
  let sockDir = "";
  const dbName = "message_spine_test";
  const isRoot = typeof process.getuid === "function" && process.getuid() === 0;
  const pgUser = isRoot ? "supabase-postgres" : (process.env["USER"] || "postgres");
  const asPg = isRoot ? { uid: 100, gid: 101 } : {};
  const key = envelopeDedupKey("atlas-user:synthetic", "synthetic-1");
  const insert = `INSERT INTO public.system_events(name, pillar, dedup_key) VALUES ('message.envelope.admitted', 'communications', '${key}') RETURNING id;`;

  const psqlArgs = (sql: string) => ["-h", sockDir, "-U", pgUser, "-d", dbName, "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A", "-c", sql];
  const psql = (sql: string) => execFileSync("psql", psqlArgs(sql), { encoding: "utf8" }).trim();
  const psqlAsync = (sql: string) =>
    new Promise<{ code: number; stderr: string }>((done) => {
      const child = spawn("psql", psqlArgs(sql));
      let stderr = "";
      child.stderr.on("data", (chunk) => { stderr += String(chunk); });
      child.on("close", (code) => done({ code: code ?? 1, stderr }));
    });
  const pgCtl = (action: string) =>
    execFileSync("pg_ctl", ["-D", pgDir, "-w", "-o", `-k '${sockDir}' -h ''`, "-l", `${pgDir}/pg.log`, action], { ...asPg, stdio: "ignore" });

  beforeAll(() => {
    pgDir = mkdtempSync(join(tmpdir(), "atlas-msg-pg-"));
    sockDir = mkdtempSync(join(tmpdir(), "atlas-msg-sock-"));
    if (isRoot) execFileSync("chown", ["-R", "100:101", pgDir, sockDir]);
    execFileSync("initdb", ["-D", pgDir, "--auth=trust", "--no-locale", "--encoding=UTF8", "-U", pgUser], { ...asPg, stdio: "ignore" });
    pgCtl("start");
    execFileSync("createdb", ["-h", sockDir, "-U", pgUser, dbName], asPg);
    psql(`
      CREATE TABLE public.system_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name text NOT NULL,
        pillar text NOT NULL,
        payload jsonb NOT NULL DEFAULT '{}'::jsonb,
        occurred_at timestamptz NOT NULL DEFAULT now(),
        dedup_key text
      );
      CREATE UNIQUE INDEX system_events_dedup_key_uniq ON public.system_events USING btree (dedup_key) WHERE (dedup_key IS NOT NULL);
    `);
  }, 60_000);

  afterAll(() => {
    try { pgCtl("stop"); } catch { /* already stopped */ }
    for (const dir of [pgDir, sockDir]) if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it("lets exactly one of twelve simultaneous writers win", async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => psqlAsync(insert)));
    expect(results.filter((result) => result.code === 0)).toHaveLength(1);
    for (const lost of results.filter((result) => result.code !== 0)) {
      expect(lost.stderr).toContain("system_events_dedup_key_uniq");
    }
    expect(psql(`SELECT count(*) FROM public.system_events WHERE dedup_key = '${key}';`)).toBe("1");
  }, 30_000);

  it("still refuses the same key after the database restarts", async () => {
    pgCtl("restart");
    const again = await psqlAsync(insert);
    expect(again.code).not.toBe(0);
    expect(again.stderr).toContain("system_events_dedup_key_uniq");
    expect(psql(`SELECT count(*) FROM public.system_events WHERE dedup_key = '${key}';`)).toBe("1");
  }, 30_000);

  it("does not constrain rows without a key", () => {
    psql(`INSERT INTO public.system_events(name, pillar) VALUES ('a.b', 'steward'), ('a.b', 'steward');`);
    expect(psql(`SELECT count(*) FROM public.system_events WHERE dedup_key IS NULL;`)).toBe("2");
  });
});
