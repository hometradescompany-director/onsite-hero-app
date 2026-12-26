/** Offline experiment: real server wrappers, explicitly synthetic database policy. */
import { describe, expect, it, vi } from "vitest";
import { runWithStartContext } from "@tanstack/start-storage-context";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { seededRandom, isOperationAuthorised } from "../../halo/simulation";
import { permitsDiamondAction } from "../../diamond/lib/roles";

const storage = vi.hoisted(() => ({ rpc: vi.fn() }));
// Vitest does not run Start's AST transform. Supply the original handler in
// both compiled slots, keeping Start's real server validators/middleware.
vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  const wrap = (builder: ReturnType<typeof actual.createServerFn>): ReturnType<typeof actual.createServerFn> => new Proxy(builder, {
    get(target, key, receiver) {
      if (key === "handler") return (handler: unknown) => Reflect.apply(target.handler, target, [handler, handler]);
      if (key === "inputValidator" || key === "middleware") return (...args: unknown[]) => wrap(Reflect.apply(Reflect.get(target, key), target, args));
      return Reflect.get(target, key, receiver);
    },
  });
  return { ...actual, createServerFn: (options: Parameters<typeof actual.createServerFn>[0]) => wrap(actual.createServerFn(options)) };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: storage.rpc } }));
vi.mock("@/modules/customer-portal/lib/portal-audit.server", () => ({ recordPortalAudit: vi.fn(async () => undefined) }));
import { getPortalQuote, updatePortalSelection, acceptPortalQuote } from "../../customer-portal/lib/quote-portal.functions";

const TOKEN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FOREIGN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OWN_INSTANCE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const FOREIGN_INSTANCE = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const ORIGIN = Date.parse("2026-12-10T00:00:00.000Z");
const DAY = 86_400_000;
const MAX_EVENTS = 10_000;
const runContext = <T,>(fn: () => Promise<T>) => runWithStartContext({ startOptions: {}, contextAfterGlobalMiddlewares: {} } as never, fn);
const execute = (fn: unknown, data: unknown) => runContext(() =>
  (fn as { __executeServer: (args: unknown) => Promise<{ result?: unknown; error?: unknown }> })
    .__executeServer({ data, context: {} }));
interface Receipt {
  mode: "synthetic_virtual_clock";
  revision: string;
  seed: number;
  scenario: string;
  virtual_observed_at: string;
  actual_observed_at: string;
  expected: string;
  actual: string;
  latency_ms: number;
  refusal_reason: string | null;
  counters: { events: number; matched: number; mismatched: number; snapshots: number };
  evidence_gaps: string[];
  retention: { max_events: number; ttl_hours: number; expires_at: string };
}
const gaps = [
  "Database lifecycle policy is a disposable in-memory model, not proof of deployed SQL/RLS.",
  "Audit sink is mocked; durable audit delivery and transactional concurrency are unverified.",
  "Synthetic elapsed time is not real incubation or performance evidence.",
];
const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();

async function experiment(seed: number): Promise<Receipt[]> {
  const random = seededRandom(seed);
  const receipts: Receipt[] = [];
  const createdAt = Date.now();
  let matched = 0;
  let snapshotsTotal = 0;
  // Exact 15-minute checkpoint, then hourly through seven full simulated days.
  const checkpoints = [0, 900_000, ...Array.from({ length: 168 }, (_, i) => (i + 1) * 3_600_000)];
  for (const checkpoint of checkpoints) {
    let virtual = ORIGIN + checkpoint;
    const ttl = 60_000 + Math.floor(random() * 600_000);
    let expiresAt = virtual + ttl;
    let revoked = false;
    let superseded = false;
    let accepted = false;
    let failEvent = false;
    let snapshots = 0;
    const valid = (token: unknown) => token === TOKEN && !revoked && !superseded && virtual < expiresAt;
    storage.rpc.mockReset();
    storage.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
      if (name === "portal_get_quote") return { data: valid(args["_token"]) ? { quote: { title: "Disposable synthetic quote" }, instances: [] } : null, error: null };
      if (!valid(args["_token"])) return { data: { ok: false, status: virtual >= expiresAt ? "expired" : "invalid_code" }, error: null };
      if (name === "portal_update_selection") return { data: null, error: args["_instance_id"] === OWN_INSTANCE ? null : { message: "tenant_boundary" } };
      if (name === "portal_accept_quote") {
        if (accepted) return { data: { ok: false, status: "already_accepted" }, error: null };
        if (failEvent) return { data: null, error: { message: "synthetic_event_failure" } };
        accepted = true;
        snapshots++;
        snapshotsTotal++;
        return { data: { ok: true, status: "accepted", snapshot_id: "synthetic-snapshot" }, error: null };
      }
      throw new Error("unexpected_fixture_rpc");
    });
    const read = async (token = TOKEN) => {
      const response = await execute(getPortalQuote, { token });
      if (response.error) throw response.error;
      return response.result ? "usable" : "unavailable";
    };
    const accept = async () => {
      const response = await execute(acceptPortalQuote, { token: TOKEN, name: "Synthetic", email: "fixture@example.invalid", otp: "123456" });
      if (response.error) {
        const message = response.error instanceof Error ? response.error.message : "unexpected_error";
        if (!["synthetic_event_failure", "Verification unsuccessful"].includes(message)) throw response.error;
        return "refused";
      }
      return (response.result as { ok?: boolean } | undefined)?.ok ? "accepted" : "unexpected";
    };
    const record = async (scenario: string, expected: string, action: () => Promise<string>, refusal: string | null = null) => {
      if (receipts.length >= MAX_EVENTS) throw new Error("receipt_budget_exceeded");
      const started = performance.now();
      const actual = await action();
      if (actual === expected) matched++;
      receipts.push({ mode: "synthetic_virtual_clock", revision, seed, scenario,
        virtual_observed_at: new Date(virtual).toISOString(), actual_observed_at: new Date().toISOString(),
        expected, actual, latency_ms: performance.now() - started,
        refusal_reason: actual === "refused" || actual === "unavailable" ? refusal : null,
        counters: { events: receipts.length + 1, matched, mismatched: receipts.length + 1 - matched, snapshots: snapshotsTotal },
        evidence_gaps: gaps, retention: { max_events: MAX_EVENTS, ttl_hours: 24, expires_at: new Date(createdAt + DAY).toISOString() } });
    };
    await record("anonymous_missing_token", "refused", async () => {
      const calls = storage.rpc.mock.calls.length;
      const fn = getPortalQuote as unknown as { __executeServer: (args: unknown) => Promise<{ error?: unknown }> };
      const result = await runContext(() => fn.__executeServer({ data: { token: "" }, context: {} }));
      return result.error && storage.rpc.mock.calls.length === calls ? "refused" : "unexpected";
    }, "input_validation_before_storage");
    await record("owner_positive", "permitted", async () => permitsDiamondAction("diamond.approval.grant", ["owner"]).allowed ? "permitted" : "refused");
    await record("non_owner_denial", "refused", async () => permitsDiamondAction("diamond.approval.grant", ["apprentice"]).allowed ? "permitted" : "refused", "owner_admin_required");
    await record("halo_capacity_not_authority", "refused", async () => isOperationAuthorised({ potential: 1, eligible: false, requirementsMet: true, witnessed: true }) ? "permitted" : "refused", "eligibility_missing");
    await record("valid_quote_link", "usable", () => read());
    await record("foreign_quote_link", "unavailable", () => read(FOREIGN), "unknown_synthetic_capability");
    const selection = async (instanceId: string) => {
      const response = await execute(updatePortalSelection, { token: TOKEN, instanceId, optionGroupId: OWN_INSTANCE, optionId: OWN_INSTANCE });
      if (response.error) {
        if (!(response.error instanceof Error) || response.error.message !== "tenant_boundary") throw response.error;
        return "refused";
      }
      return (response.result as { ok?: boolean } | undefined)?.ok ? "updated" : "unexpected";
    };
    await record("tenant_positive", "updated", () => selection(OWN_INSTANCE));
    await record("tenant_boundary", "refused", () => selection(FOREIGN_INSTANCE), "synthetic_tenant_boundary");
    await record("read_replay_idempotent", "unchanged", async () => {
      const before = snapshots;
      return (await read()) === "usable" && (await read()) === "usable" && snapshots === before ? "unchanged" : "unexpected";
    });
    failEvent = true;
    await record("failure_atomicity", "refused", async () => (await accept()) === "refused" && snapshots === 0 && !accepted ? "refused" : "unexpected", "synthetic_event_failure_no_commit");
    failEvent = false;
    await record("failure_recovery", "accepted", accept);
    await record("accept_replay", "refused", async () => (await accept()) === "refused" && snapshots === 1 ? "refused" : "unexpected", "already_accepted");
    virtual = expiresAt - 1;
    await record("before_expiry", "usable", () => read());
    virtual = expiresAt;
    await record("expiry_boundary", "unavailable", () => read(), "synthetic_expired");
    expiresAt = virtual + ttl;
    superseded = true;
    await record("supersession", "unavailable", () => read(), "synthetic_superseded");
    superseded = false;
    await record("replacement_positive", "usable", () => read());
    revoked = true;
    await record("revocation", "unavailable", () => read(), "synthetic_revoked");
  }
  return receipts;
}
const stable = (rows: Receipt[]) => rows.map(({ actual_observed_at: _a, latency_ms: _l, retention: _r, ...row }) => row);

describe("bounded Diamond/HALO seven-day synthetic lifecycle experiment", () => {
  it("covers positives, negatives, exact expiry, failure recovery and all seven virtual days", async () => {
    const rows = await experiment(20261210);
    expect(rows).toHaveLength(2890);
    expect(rows.filter((row) => row.expected !== row.actual).map(({ scenario, expected, actual }) => ({ scenario, expected, actual }))).toEqual([]);
    expect(rows.some((r) => r.virtual_observed_at === "2026-12-10T00:15:00.000Z")).toBe(true);
    expect(rows.some((r) => r.virtual_observed_at === "2026-12-17T00:00:00.000Z")).toBe(true);
    expect(rows.at(-1)?.counters.snapshots).toBe(170);
    expect(rows.at(-1)?.counters.mismatched).toBe(0);
  });
  it("reproduces the same seed after excluding real observation time and latency; distinct seeds change virtual schedules", async () => {
    const first = await experiment(41);
    const repeat = await experiment(41);
    const distinct = await experiment(42);
    expect(stable(first)).toEqual(stable(repeat));
    expect(first.map((r) => r.virtual_observed_at)).not.toEqual(distinct.map((r) => r.virtual_observed_at));
    expect(distinct.filter((row) => row.expected !== row.actual).slice(0, 20).map(({ scenario, expected, actual }) => ({ scenario, expected, actual }))).toEqual([]);
    const output = process.env["DIAMOND_EXPERIMENT_OUTPUT"];
    if (output) {
      // Explicit opt-in path must remain outside source tree; no persistent runtime sink.
      if (!output.startsWith("/tmp/")) throw new Error("experiment_output_must_be_disposable");
      mkdirSync(output, { recursive: true });
      writeFileSync(`${output}/synthetic-receipts.json`, JSON.stringify({ revision, seeds: [41, 41, 42], runs: [first, repeat, distinct] }, null, 2));
    }
  });
  it("redacts capabilities and fixture identity, bounds retention, and makes evidence gaps explicit", async () => {
    const rows = await experiment(7);
    const redactionText = (value: unknown) => JSON.stringify(value, (key, item: unknown) =>
      key === "latency_ms" && typeof item === "number" && !Number.isInteger(item) ? null : item);
    expect(redactionText({ latency_ms: 0.12345699999991666 })).not.toContain("123456");
    expect(redactionText({ leaked: "prefix123456suffix" })).toContain("123456");
    expect(redactionText({ leaked: 123456 })).toContain("123456");
    expect(redactionText({ leaked: 1234567 })).toContain("123456");
    const text = redactionText(rows);
    for (const value of [TOKEN, FOREIGN, OWN_INSTANCE, FOREIGN_INSTANCE, "fixture@example.invalid", "123456", "synthetic-snapshot"]) expect(text).not.toContain(value);
    expect(rows.length).toBeLessThanOrEqual(MAX_EVENTS);
    expect(rows.every((r) => r.mode === "synthetic_virtual_clock" && r.retention.ttl_hours === 24 && r.evidence_gaps.length === 3 && r.latency_ms >= 0)).toBe(true);
    expect(rows.every((r) => Date.parse(r.retention.expires_at) > Date.parse(r.actual_observed_at))).toBe(true);
  });
});
