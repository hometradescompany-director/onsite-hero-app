import { describe, expect, it } from "vitest";
import {
  bulkReplayIdempotencyKey,
  parseRegistryQuery,
  planBulkReplay,
  projectVerificationOutcome,
  serialiseRegistryQuery,
  SECRET_MISMATCH_OUTCOMES,
  VERIFICATION_OUTCOMES,
} from "../registry";
import { queryWebhookRegistry, runBulkReplay } from "../registry.server";

describe("verification vocabulary", () => {
  it("does not fabricate no_matching_secret (single configured secret per direction)", () => {
    expect(VERIFICATION_OUTCOMES).not.toContain("no_matching_secret" as never);
  });

  it("maps the secret-mismatch alert condition onto real states", () => {
    expect(SECRET_MISMATCH_OUTCOMES).toEqual(["invalid_signature", "secret_not_configured"]);
  });

  it("types unknown verification records explicitly", () => {
    expect(projectVerificationOutcome(null)).toBe("unknown");
    expect(projectVerificationOutcome({})).toBe("unknown");
    expect(projectVerificationOutcome({ verified_at: "2026-08-29T00:00:00Z" })).toBe("verified");
    expect(projectVerificationOutcome({ failure: "invalid_signature" })).toBe("invalid_signature");
    expect(projectVerificationOutcome({ failure: "nonsense" })).toBe("unknown");
  });
});

describe("query parsing", () => {
  it("rejects crafted identifiers instead of interpolating them", () => {
    const q = parseRegistryQuery({
      eventId: "'; drop table integration_inbound_events; --",
      deliveryId: "ok-delivery",
      sort: "received_at); --",
      direction: "sideways",
      pageSize: 100000,
    });
    expect(q.eventId).toBeNull();
    expect(q.deliveryId).toBe("ok-delivery");
    expect(q.sort).toBe("received_at");
    expect(q.direction).toBe("desc");
    expect(q.pageSize).toBe(100);
  });

  it("round-trips into reproducible query params", () => {
    const q = parseRegistryQuery({ tenantRef: "tenant_a", page: 2 });
    expect(serialiseRegistryQuery(q)).toContain("tenantRef=tenant_a");
  });
});

function fakeDb(rows: any[], captured: any = {}) {
  const builder: any = {
    select: () => builder,
    eq: (col: string, val: unknown) => {
      (captured.eq ??= {})[col] = val;
      return builder;
    },
    gte: () => builder,
    lte: () => builder,
    in: (_c: string, ids: string[]) => {
      captured.in = ids;
      return Object.assign(Promise.resolve({ data: rows, error: null }), builder);
    },
    order: () => builder,
    limit: () => builder,
    range: (a: number, b: number) => {
      captured.range = [a, b];
      return Promise.resolve({ data: rows, error: null });
    },
    update: (patch: any) => {
      captured.update = patch;
      return builder;
    },
    insert: (row: any) => {
      captured.insert = row;
      return {
        select: () => ({ maybeSingle: () => Promise.resolve(captured.insertError ?? { data: { id: "e1" }, error: null }) }),
      };
    },
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    then: undefined,
  };
  return { from: () => builder, captured };
}

describe("registry query", () => {
  it("surfaces payload hash as an unavailable filter rather than ignoring it", async () => {
    const db = fakeDb([
      {
        id: "r1",
        peer: "homeflow",
        received_at: "2026-08-29T00:00:00Z",
        occurred_at: "2026-08-29T00:00:00Z",
        event_id: "11111111-1111-1111-1111-111111111111",
        event_type: "homeflow.job.created",
        event_version: 1,
        delivery_id: "d1",
        correlation_id: "22222222-2222-2222-2222-222222222222",
        tenant_ref: "tenant_a",
        subject_type: "job",
        subject_id: "s1",
        purpose: "homeflow.sync",
        processing_state: "accepted",
        verification: { verified_at: "2026-08-29T00:00:00Z" },
      },
    ]);
    const page = await queryWebhookRegistry(db as any, parseRegistryQuery({ payloadHash: "abc123" }));
    expect(page.rows[0]!.payload_hash).toBeNull();
    expect(page.rows[0]!.verification_outcome).toBe("verified");
    expect(page.unavailableFilters.map((f) => f.filter)).toContain("payloadHash");
  });
});

describe("bulk replay planning", () => {
  const many = (n: number, tenant: string | null, status = "failed") =>
    Array.from({ length: n }, (_, i) => ({
      id: `${tenant}-${i}`,
      tenant_ref: tenant,
      status,
      attempt_count: 1,
      max_attempts: 8,
    }));

  it("classifies delivered and in-flight work without queueing it", () => {
    const plan = planBulkReplay([
      { id: "a", tenant_ref: "t1", status: "delivered", attempt_count: 1, max_attempts: 8 },
      { id: "b", tenant_ref: "t1", status: "delivering", attempt_count: 1, max_attempts: 8 },
      { id: "c", tenant_ref: "t1", status: "failed", attempt_count: 1, max_attempts: 8 },
    ]);
    expect(plan.counts.already_satisfied).toBe(1);
    expect(plan.counts.blocked).toBe(1);
    expect(plan.eligibleIds).toEqual(["c"]);
  });

  it("resists a burst via per-tenant and global limits", () => {
    const plan = planBulkReplay(many(40, "t1"));
    expect(plan.counts.eligible).toBe(20);
    expect(plan.counts.rate_limited).toBe(20);
    const mixed = planBulkReplay([...many(20, "t1"), ...many(20, "t2"), ...many(20, "t3")]);
    expect(mixed.counts.eligible).toBe(50);
  });

  it("produces a bounded sample", () => {
    expect(planBulkReplay(many(40, "t1")).sample).toHaveLength(10);
  });

  it("is idempotent for the same actor, set and minute regardless of order", () => {
    const at = new Date("2026-08-29T10:00:30Z");
    const a = bulkReplayIdempotencyKey({ actorRef: "admin", outboxIds: ["x", "y"], at });
    const b = bulkReplayIdempotencyKey({ actorRef: "admin", outboxIds: ["y", "x"], at });
    expect(a).toBe(b);
    expect(bulkReplayIdempotencyKey({ actorRef: "other", outboxIds: ["x", "y"], at })).not.toBe(a);
  });
});

describe("bulk replay execution", () => {
  const rows = [{ id: "o1", tenant_ref: "t1", status: "failed", attempt_count: 1, max_attempts: 8 }];

  it("dry run performs zero mutation", async () => {
    const db = fakeDb(rows);
    const result = await runBulkReplay({ db: db as any, outboxIds: ["o1"], actorRef: "admin", dryRun: true });
    expect(result.mode).toBe("dry_run");
    expect(result.queued).toBe(0);
    expect(db.captured.update).toBeUndefined();
    expect(db.captured.insert).toBeUndefined();
  });

  it("queues eligible work and records the request on the spine", async () => {
    const db = fakeDb(rows);
    const result = await runBulkReplay({ db: db as any, outboxIds: ["o1"], actorRef: "admin", dryRun: false });
    expect(result.queued).toBe(1);
    expect(db.captured.insert.name).toBe("integration.homeflow.bulk_replay_requested");
    expect(db.captured.update.status).toBe("pending");
  });

  it("refuses duplicate work when the idempotency claim fails", async () => {
    const db = fakeDb(rows);
    db.captured.insertError = { data: null, error: { message: "duplicate key" } };
    const result = await runBulkReplay({ db: db as any, outboxIds: ["o1"], actorRef: "admin", dryRun: false });
    expect(result.duplicateRequest).toBe(true);
    expect(result.queued).toBe(0);
    expect(db.captured.update).toBeUndefined();
  });

  it("never emits secret material in the recorded request payload", async () => {
    const db = fakeDb(rows);
    await runBulkReplay({ db: db as any, outboxIds: ["o1"], actorRef: "admin", dryRun: false });
    expect(JSON.stringify(db.captured.insert)).not.toMatch(/secret|signature|authorization/i);
  });
});
