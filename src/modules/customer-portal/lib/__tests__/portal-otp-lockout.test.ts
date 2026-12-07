import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parsePortalAcceptResult } from "../portal-otp-response";

const mig0007 = readFileSync(
  resolve(process.cwd(), "drizzle/migrations/0007_harden_portal_otp_and_document_uploads.sql"),
  "utf8",
);
const mig0008 = readFileSync(
  resolve(process.cwd(), "drizzle/migrations/0008_durable_portal_otp_lockout.sql"),
  "utf8",
);

// Extract only the OTP function/table parts of 0007 (stop before document_uploads trigger).
const mig0007Otp = mig0007.split("-- 5. Guard document_uploads")[0] ?? mig0007;

function detectLocalPostgres(): boolean {
  const initdbPath = spawnSync("which", ["initdb"], { encoding: "utf8" }).stdout?.trim();
  if (!initdbPath || spawnSync("which", ["pg_ctl"]).status !== 0 || spawnSync("which", ["psql"]).status !== 0) {
    return false;
  }
  const libDir = resolve(initdbPath, "..", "..", "lib");
  if (spawnSync("test", ["-f", join(libDir, "dict_snowball.so")]).status === 0) return true;
  const pkglibdir = spawnSync("pg_config", ["--pkglibdir"], { encoding: "utf8" }).stdout?.trim();
  return Boolean(pkglibdir && spawnSync("test", ["-f", join(pkglibdir, "dict_snowball.so")]).status === 0);
}
const hasPostgres = detectLocalPostgres();

describe("OTP-09 & OTP-14: server response contract (fail-closed)", () => {
  it("OTP-09: never interprets structured refusals as acceptance", () => {
    expect(parsePortalAcceptResult({ ok: false, status: "invalid_code" })).toEqual({
      accepted: false,
      status: "invalid_code",
      publicMessage: "Verification unsuccessful",
    });
    expect(parsePortalAcceptResult({ ok: false, status: "code_locked" })).toEqual({
      accepted: false,
      status: "code_locked",
      publicMessage: "Request a new code",
    });
    expect(parsePortalAcceptResult({ ok: false, status: "expired" })).toEqual({
      accepted: false,
      status: "expired",
      publicMessage: "Verification unsuccessful",
    });
    expect(
      parsePortalAcceptResult({ ok: true, status: "accepted", snapshot_id: "snap-1" }),
    ).toEqual({ accepted: true, snapshot_id: "snap-1" });
  });

  it("OTP-14: fails closed on missing, malformed, or unknown RPC results", () => {
    for (const bad of [
      null,
      undefined,
      "",
      42,
      {},
      { ok: true },
      { ok: true, status: "accepted" },
      { ok: true, status: "accepted", snapshot_id: "" },
      { ok: true, status: "invalid_code", snapshot_id: "snap-1" },
      { ok: true, status: "weird_future_status", snapshot_id: "snap-1" },
    ]) {
      const d = parsePortalAcceptResult(bad);
      expect(d.accepted).toBe(false);
    }
  });
});

describe.skipIf(!hasPostgres)("OTP-01..OTP-13: transactional PostgreSQL regression suite", () => {
  let pgDir = "";
  let sockDir = "";
  const dbName = "otp_test";
  const isRoot = typeof process.getuid === "function" && process.getuid() === 0;
  const pgUser = isRoot ? "supabase-postgres" : (process.env["USER"] || "postgres");

  function psql(sql: string, role?: string): string {
    const wrapped = role ? `SET ROLE ${role};\n${sql}` : sql;
    return execFileSync(
      "psql",
      ["-h", sockDir, "-U", pgUser, "-d", dbName, "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A", "-c", wrapped],
      { encoding: "utf8" },
    ).trim();
  }

  function psqlAsync(sql: string): Promise<{ code: number; stdout: string; stderr: string }> {
    return new Promise((res) => {
      const child = spawn("psql", [
        "-h", sockDir, "-U", pgUser, "-d", dbName, "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A", "-c", sql,
      ]);
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (d) => { stdout += String(d); });
      child.stderr.on("data", (d) => { stderr += String(d); });
      child.on("close", (code) => res({ code: code ?? 1, stdout: stdout.trim(), stderr: stderr.trim() }));
    });
  }

  function seedQuote(orgId: string): { quoteId: string; token: string } {
    const out = psql(`
      INSERT INTO public.quotes(organisation_id, status)
      VALUES ('${orgId}', 'sent')
      RETURNING id::text || '|' || public_token::text;
    `);
    const [quoteId = "", token = ""] = out.split("|");
    return { quoteId, token };
  }

  beforeAll(() => {
    pgDir = mkdtempSync(join(tmpdir(), "atlas-otp-pg-"));
    sockDir = mkdtempSync(join(tmpdir(), "atlas-otp-sock-"));

    if (isRoot) {
      const pgOpts = { uid: 100, gid: 101, stdio: "ignore" as const };
      execFileSync("chown", ["-R", "100:101", pgDir, sockDir]);
      execFileSync("initdb", ["-D", pgDir, "--auth=trust", "--no-locale", "--encoding=UTF8", "-U", pgUser], pgOpts);
      execFileSync("pg_ctl", ["-D", pgDir, "-o", `-k '${sockDir}' -h ''`, "-l", `${pgDir}/pg.log`, "start"], pgOpts);
      execFileSync("createdb", ["-h", sockDir, "-U", pgUser, dbName], pgOpts);
    } else {
      execFileSync("initdb", ["-D", pgDir, "--auth=trust", "--no-locale", "--encoding=UTF8"], { stdio: "ignore" });
      execFileSync("pg_ctl", ["-D", pgDir, "-o", `-k '${sockDir}' -h ''`, "-l", `${pgDir}/pg.log`, "start"], { stdio: "ignore" });
      execFileSync("createdb", ["-h", sockDir, dbName]);
    }

    // Minimal synthetic schema mirroring Atlas portal tables, roles, and helpers.
    psql(`
      CREATE SCHEMA IF NOT EXISTS extensions;
      CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;

      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inherited_caller') THEN CREATE ROLE inherited_caller NOLOGIN IN ROLE authenticated; END IF;
      END $$;

      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;

      CREATE TYPE public.quote_status AS ENUM ('draft','sent','accepted','declined','expired','viewed','changes_requested','superseded');

      CREATE TABLE public.quotes (
        id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
        organisation_id uuid NOT NULL,
        public_token uuid NOT NULL DEFAULT extensions.gen_random_uuid(),
        status public.quote_status NOT NULL DEFAULT 'sent',
        subtotal numeric DEFAULT 100,
        tax numeric DEFAULT 10,
        total numeric DEFAULT 110,
        deposit_amount numeric DEFAULT 20,
        accepted_at timestamptz,
        locked_at timestamptz,
        accepted_snapshot_id uuid
      );

      CREATE TABLE public.portal_otp_challenges (
        id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
        quote_id uuid NOT NULL REFERENCES public.quotes(id),
        email text NOT NULL,
        code_hash text NOT NULL,
        code_plain text,
        expires_at timestamptz NOT NULL,
        consumed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE public.quote_snapshots (
        id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
        quote_id uuid NOT NULL REFERENCES public.quotes(id),
        kind text NOT NULL,
        snapshot jsonb NOT NULL,
        subtotal numeric, gst_amount numeric, total numeric, deposit_amount numeric,
        accepted_by_name text, accepted_by_email text, accepted_ip text, accepted_user_agent text
      );

      CREATE TABLE public.system_events (
        id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
        name text NOT NULL,
        pillar text NOT NULL,
        cell_kind text NOT NULL,
        cell_id text NOT NULL,
        payload jsonb NOT NULL DEFAULT '{}'::jsonb
      );

      CREATE TABLE public.test_staff_orgs (
        user_id uuid NOT NULL,
        organisation_id uuid NOT NULL,
        PRIMARY KEY (user_id, organisation_id)
      );

      CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
        SELECT EXISTS (SELECT 1 FROM public.test_staff_orgs WHERE user_id = _user_id);
      $$;

      CREATE OR REPLACE FUNCTION public.quote_in_active_org(_quote_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
        SELECT EXISTS (
          SELECT 1 FROM public.quotes q
          JOIN public.test_staff_orgs s ON s.organisation_id = q.organisation_id
          WHERE q.id = _quote_id AND s.user_id = auth.uid()
        );
      $$;

      CREATE OR REPLACE FUNCTION public.portal_get_quote(_token uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
        SELECT jsonb_build_object('token', _token);
      $$;

      CREATE OR REPLACE FUNCTION public.portal_pending_otp(_quote_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER AS $$
      BEGIN RETURN jsonb_build_object('pending', false); END $$;

      -- Existing quote guard trigger to verify OTP-12 migration compatibility.
      CREATE OR REPLACE FUNCTION public.enforce_quote_lock() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RETURN NEW; END $$;
      CREATE TRIGGER trg_enforce_quote_lock BEFORE UPDATE ON public.quotes
        FOR EACH ROW EXECUTE FUNCTION public.enforce_quote_lock();
    `);

    // Apply 0007 OTP section, then 0008.
    psql(mig0007Otp);
    psql(mig0008);
  }, 30_000);

  afterAll(() => {
    if (!pgDir) return;
    try {
      if (isRoot) {
        execFileSync("pg_ctl", ["-D", pgDir, "-m", "immediate", "stop"], { uid: 100, gid: 101, stdio: "ignore" });
      } else {
        execFileSync("pg_ctl", ["-D", pgDir, "-m", "immediate", "stop"], { stdio: "ignore" });
      }
    } catch {
      // ignore cleanup errors
    }
    rmSync(pgDir, { recursive: true, force: true });
    rmSync(sockDir, { recursive: true, force: true });
  });

  it("OTP-01, OTP-02, OTP-03: persists failed_attempts across transactions, locks at 5, and refuses without incrementing past 5", () => {
    const orgA = "11111111-1111-1111-1111-111111111111";
    const { quoteId, token } = seedQuote(orgA);
    psql(`SELECT public.portal_issue_otp('${token}', 'alice@example.com');`);
    const realCode = psql(`SELECT code_plain FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}' AND consumed_at IS NULL;`);
    expect(realCode).toMatch(/^\d{6}$/);
    const wrongCode = realCode === "000000" ? "999999" : "000000";

    // OTP-01: 1st wrong attempt commits counter = 1 (verified in a separate psql connection).
    const r1 = JSON.parse(psql(`SELECT public.portal_accept_quote('${token}', 'Alice', 'alice@example.com', '${wrongCode}', null, null);`));
    expect(r1).toEqual({ ok: false, status: "invalid_code" });
    expect(psql(`SELECT failed_attempts FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}';`)).toBe("1");

    // Attempts 2, 3, 4 -> invalid_code, counter reaches 4.
    for (let i = 2; i <= 4; i++) {
      const r = JSON.parse(psql(`SELECT public.portal_accept_quote('${token}', 'Alice', 'alice@example.com', '${wrongCode}', null, null);`));
      expect(r).toEqual({ ok: false, status: "invalid_code" });
      expect(psql(`SELECT failed_attempts FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}';`)).toBe(String(i));
    }

    // OTP-02: 5th wrong attempt -> code_locked, counter = 5, consumed_at IS NOT NULL, code_plain IS NULL.
    const r5 = JSON.parse(psql(`SELECT public.portal_accept_quote('${token}', 'Alice', 'alice@example.com', '${wrongCode}', null, null);`));
    expect(r5).toEqual({ ok: false, status: "code_locked" });
    const row5 = psql(`SELECT failed_attempts || '|' || (consumed_at IS NOT NULL) || '|' || (code_plain IS NULL) FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}';`);
    expect(row5).toBe("5|true|true");

    // OTP-03: Even the real code is refused once locked, and counter stays at 5.
    const r6 = JSON.parse(psql(`SELECT public.portal_accept_quote('${token}', 'Alice', 'alice@example.com', '${realCode}', null, null);`));
    expect(r6.ok).toBe(false);
    expect(psql(`SELECT failed_attempts FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}';`)).toBe("5");
    expect(psql(`SELECT status FROM public.quotes WHERE id = '${quoteId}';`)).toBe("sent");
  });

  it("OTP-04: accepts an eligible quote exactly once", () => {
    const { quoteId, token } = seedQuote("11111111-1111-1111-1111-111111111111");
    psql(`SELECT public.portal_issue_otp('${token}', 'bob@example.com');`);
    const code = psql(`SELECT code_plain FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}' AND consumed_at IS NULL;`);

    const okRes = JSON.parse(psql(`SELECT public.portal_accept_quote('${token}', 'Bob', 'bob@example.com', '${code}', null, null);`));
    expect(okRes.ok).toBe(true);
    expect(okRes.status).toBe("accepted");
    expect(okRes.snapshot_id).toBeTruthy();
    expect(psql(`SELECT status FROM public.quotes WHERE id = '${quoteId}';`)).toBe("accepted");

    // Second attempt must fail.
    expect(() => psql(`SELECT public.portal_accept_quote('${token}', 'Bob', 'bob@example.com', '${code}', null, null);`)).toThrow();
  });

  it("OTP-05: concurrent wrong, concurrent right, and mixed attempts keep counter <= 5 and accept at most once", async () => {
    // Subcase A: 8 concurrent wrong attempts -> counter bounded at 5.
    const qA = seedQuote("11111111-1111-1111-1111-111111111111");
    psql(`SELECT public.portal_issue_otp('${qA.token}', 'c1@example.com');`);
    const codeA = psql(`SELECT code_plain FROM public.portal_otp_challenges WHERE quote_id = '${qA.quoteId}' AND consumed_at IS NULL;`);
    const wrongA = codeA === "111111" ? "222222" : "111111";
    await Promise.all(
      Array.from({ length: 8 }, () =>
        psqlAsync(`SELECT public.portal_accept_quote('${qA.token}', 'C1', 'c1@example.com', '${wrongA}', null, null);`),
      ),
    );
    expect(psql(`SELECT failed_attempts FROM public.portal_otp_challenges WHERE quote_id = '${qA.quoteId}';`)).toBe("5");

    // Subcase B: 6 concurrent correct attempts -> accepted at most once.
    const qB = seedQuote("11111111-1111-1111-1111-111111111111");
    psql(`SELECT public.portal_issue_otp('${qB.token}', 'c2@example.com');`);
    const codeB = psql(`SELECT code_plain FROM public.portal_otp_challenges WHERE quote_id = '${qB.quoteId}' AND consumed_at IS NULL;`);
    const resB = await Promise.all(
      Array.from({ length: 6 }, () =>
        psqlAsync(`SELECT public.portal_accept_quote('${qB.token}', 'C2', 'c2@example.com', '${codeB}', null, null);`),
      ),
    );
    const acceptedB = resB.filter((r) => r.code === 0 && r.stdout.includes('"accepted"'));
    expect(acceptedB.length).toBe(1);
    expect(psql(`SELECT count(*) FROM public.quote_snapshots WHERE quote_id = '${qB.quoteId}';`)).toBe("1");

    // Subcase C: mixed 4 wrong + 2 right concurrently -> at most 1 acceptance and counter <= 5.
    const qC = seedQuote("11111111-1111-1111-1111-111111111111");
    psql(`SELECT public.portal_issue_otp('${qC.token}', 'c3@example.com');`);
    const codeC = psql(`SELECT code_plain FROM public.portal_otp_challenges WHERE quote_id = '${qC.quoteId}' AND consumed_at IS NULL;`);
    const wrongC = codeC === "333333" ? "444444" : "333333";
    const resC = await Promise.all([
      ...Array.from({ length: 4 }, () =>
        psqlAsync(`SELECT public.portal_accept_quote('${qC.token}', 'C3', 'c3@example.com', '${wrongC}', null, null);`),
      ),
      ...Array.from({ length: 2 }, () =>
        psqlAsync(`SELECT public.portal_accept_quote('${qC.token}', 'C3', 'c3@example.com', '${codeC}', null, null);`),
      ),
    ]);
    const acceptedC = resC.filter((r) => r.code === 0 && r.stdout.includes('"accepted"'));
    expect(acceptedC.length).toBeLessThanOrEqual(1);
    expect(Number(psql(`SELECT failed_attempts FROM public.portal_otp_challenges WHERE quote_id = '${qC.quoteId}';`))).toBeLessThanOrEqual(5);
  });

  it("OTP-06: concurrent issuance respects the 5-per-15m throttle and leaves exactly 1 active challenge", async () => {
    const { quoteId, token } = seedQuote("11111111-1111-1111-1111-111111111111");
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        psqlAsync(`SELECT public.portal_issue_otp('${token}', 'issue@example.com');`),
      ),
    );
    const succeeded = results.filter((r) => r.code === 0);
    expect(succeeded.length).toBe(5);
    expect(psql(`SELECT count(*) FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}';`)).toBe("5");
    expect(psql(`SELECT count(*) FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}' AND consumed_at IS NULL;`)).toBe("1");
  });

  it("OTP-07: PUBLIC, anon, authenticated, and inherited roles lack EXECUTE and are denied at runtime", () => {
    for (const fn of [
      "public.portal_issue_otp(uuid, text)",
      "public.portal_accept_quote(uuid, text, text, text, text, text)",
      "public.portal_pending_otp(uuid)",
    ]) {
      for (const role of ["public", "anon", "authenticated", "inherited_caller"]) {
        expect(psql(`SELECT has_function_privilege('${role}', '${fn}', 'EXECUTE');`)).toBe("f");
      }
      expect(psql(`SELECT has_function_privilege('service_role', '${fn}', 'EXECUTE');`)).toBe("t");
    }

    const { quoteId, token } = seedQuote("11111111-1111-1111-1111-111111111111");
    for (const role of ["anon", "authenticated", "inherited_caller"]) {
      expect(() => psql(`SELECT public.portal_issue_otp('${token}', 'x@example.com');`, role)).toThrow(/permission denied/i);
      expect(() => psql(`SELECT public.portal_accept_quote('${token}', 'X', 'x@example.com', '000000', null, null);`, role)).toThrow(/permission denied/i);
      expect(() => psql(`SELECT public.portal_pending_otp('${quoteId}');`, role)).toThrow(/permission denied/i);
    }
  });

  it("OTP-08: database-backed tenant isolation blocks staff from another organisation from reading pending OTP", () => {
    const orgA = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const orgB = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    const staffA = "10000000-0000-0000-0000-000000000001";
    const staffB = "20000000-0000-0000-0000-000000000002";
    psql(`INSERT INTO public.test_staff_orgs(user_id, organisation_id) VALUES ('${staffA}', '${orgA}'), ('${staffB}', '${orgB}') ON CONFLICT DO NOTHING;`);

    const { quoteId, token } = seedQuote(orgA);
    psql(`SELECT public.portal_issue_otp('${token}', 'tenant@example.com');`);

    // Staff in orgA: quote_in_active_org = true and portal_pending_otp succeeds.
    const ok = psql(`SET LOCAL request.jwt.claim.sub = '${staffA}'; SELECT public.portal_pending_otp('${quoteId}');`);
    expect(JSON.parse(ok).pending).toBe(true);

    // Staff in orgB: quote_in_active_org = false and portal_pending_otp raises Not permitted.
    expect(() =>
      psql(`SET LOCAL request.jwt.claim.sub = '${staffB}'; SELECT public.portal_pending_otp('${quoteId}');`),
    ).toThrow(/Not permitted/i);
  });

  it("OTP-10: an unexpected event-write failure rolls back quote acceptance and snapshot atomically", () => {
    const { quoteId, token } = seedQuote("11111111-1111-1111-1111-111111111111");
    psql(`SELECT public.portal_issue_otp('${token}', 'atomic@example.com');`);
    const code = psql(`SELECT code_plain FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}' AND consumed_at IS NULL;`);

    // Inject a temporary trigger that fails on quote.accepted system_events insert.
    psql(`
      CREATE OR REPLACE FUNCTION public.test_fail_event() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.name = 'quote.accepted' THEN RAISE EXCEPTION 'simulated event failure'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER trg_test_fail_event BEFORE INSERT ON public.system_events
        FOR EACH ROW EXECUTE FUNCTION public.test_fail_event();
    `);
    try {
      expect(() =>
        psql(`SELECT public.portal_accept_quote('${token}', 'Atom', 'atomic@example.com', '${code}', null, null);`),
      ).toThrow(/simulated event failure/);
      expect(psql(`SELECT status FROM public.quotes WHERE id = '${quoteId}';`)).toBe("sent");
      expect(psql(`SELECT count(*) FROM public.quote_snapshots WHERE quote_id = '${quoteId}';`)).toBe("0");
    } finally {
      psql(`DROP TRIGGER IF EXISTS trg_test_fail_event ON public.system_events; DROP FUNCTION IF EXISTS public.test_fail_event();`);
    }
  });

  it("OTP-11 & OTP-13: expired and superseded challenges cannot authorize acceptance", () => {
    const { quoteId, token } = seedQuote("11111111-1111-1111-1111-111111111111");
    psql(`SELECT public.portal_issue_otp('${token}', 'sup@example.com');`);
    const firstCode = psql(`SELECT code_plain FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}' AND consumed_at IS NULL;`);

    // Issue a second code -> supersedes the first.
    psql(`SELECT public.portal_issue_otp('${token}', 'sup@example.com');`);
    const supRes = JSON.parse(psql(`SELECT public.portal_accept_quote('${token}', 'Sup', 'sup@example.com', '${firstCode}', null, null);`));
    expect(supRes.ok).toBe(false);
    expect(psql(`SELECT status FROM public.quotes WHERE id = '${quoteId}';`)).toBe("sent");

    // Expire the active challenge -> returns expired and does not accept.
    const secondCode = psql(`SELECT code_plain FROM public.portal_otp_challenges WHERE quote_id = '${quoteId}' AND consumed_at IS NULL;`);
    psql(`UPDATE public.portal_otp_challenges SET expires_at = now() - interval '1 minute' WHERE quote_id = '${quoteId}' AND consumed_at IS NULL;`);
    const expRes = JSON.parse(psql(`SELECT public.portal_accept_quote('${token}', 'Sup', 'sup@example.com', '${secondCode}', null, null);`));
    expect(expRes).toEqual({ ok: false, status: "expired" });
    expect(psql(`SELECT status FROM public.quotes WHERE id = '${quoteId}';`)).toBe("sent");
  });

  it("OTP-12: existing quote guards remain intact after applying the corrective migration", () => {
    const trig = psql(`SELECT count(*) FROM pg_trigger WHERE tgname = 'trg_enforce_quote_lock' AND NOT tgisinternal;`);
    expect(trig).toBe("1");
  });
});