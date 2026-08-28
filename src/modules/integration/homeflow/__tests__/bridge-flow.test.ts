import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INBOUND_EVENT_TYPES, INTEGRATION_ENVELOPE_CONTRACT, parseIntegrationEnvelope } from "../envelope";
import { acceptInboundEnvelope } from "../inbound.server";
import { drainOutbox } from "../drain.server";
import { HEADER_SIGNATURE, HEADER_DELIVERY_ID, HEADER_TIMESTAMP, signatureHeaderValue } from "../signature";
import { createFakeDb } from "./fake-db";

const NOW = new Date("2026-08-28T12:00:00.000Z");
const OUT_SECRET = "atlas-to-homeflow-test-secret";

function envelope(overrides: Record<string, unknown> = {}) {
  return parseIntegrationEnvelope(
    {
      contract: INTEGRATION_ENVELOPE_CONTRACT,
      event_id: "22222222-2222-4222-8222-222222222222",
      event_type: "homeflow.submission.created",
      event_version: 1,
      occurred_at: NOW.toISOString(),
      source: "homeflow",
      destination: "atlas",
      subject_type: "submission",
      subject_id: "sub_123",
      correlation_id: "33333333-3333-4333-8333-333333333333",
      causation_id: null,
      idempotency_key: "hf-sub-123-v1",
      actor_ref: "hf_actor_7",
      tenant_ref: "hf_workspace_2",
      purpose: "homeflow.project_continuity",
      permission_context: ["observe:submission"],
      provenance: { origin: "homeflow", transformations: ["normalised"], evidence_refs: ["hf:sub:123"], schema_version: "homeflow/v1" },
      data: { submission_ref: "sub_123" },
      ...overrides,
    },
    { expectedSource: "homeflow", allowedEventTypes: INBOUND_EVENT_TYPES },
  );
}

const verification = {
  deliveryId: "11111111-1111-4111-8111-111111111111",
  signatureVersion: "v1",
  verifiedAt: NOW.toISOString(),
  toleranceSeconds: 300,
};

beforeEach(() => {
  process.env["HOMEFLOW_WEBHOOK_URL"] = "https://homeflow.example/api/atlas/events";
  process.env["ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET"] = OUT_SECRET;
});
afterEach(() => {
  delete process.env["HOMEFLOW_WEBHOOK_URL"];
  delete process.env["ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET"];
  vi.restoreAllMocks();
});

describe("inbound acceptance", () => {
  it("stores the envelope durably and enqueues an acknowledgement", async () => {
    const db = createFakeDb();
    const result = await acceptInboundEnvelope(db, envelope(), verification);

    expect(result.outcome).toBe("accepted");
    expect(db.tables["integration_inbound_events"]).toHaveLength(1);
    const stored = db.tables["integration_inbound_events"]![0];
    expect(stored.provenance.origin).toBe("homeflow");
    expect(stored.causation_id).toBeNull();
    expect(db.tables["integration_outbox"]).toHaveLength(1);
    expect(db.tables["integration_outbox"]![0].event_type).toBe("atlas.event.accepted");
    // Causality is preserved: the ack is caused by the inbound event.
    expect(db.tables["integration_outbox"]![0].causation_id).toBe("22222222-2222-4222-8222-222222222222");
    expect(db.tables["system_events"]).toHaveLength(1);
  });

  it("is idempotent for a duplicate delivery", async () => {
    const db = createFakeDb();
    await acceptInboundEnvelope(db, envelope(), verification);
    const again = await acceptInboundEnvelope(db, envelope(), verification);

    expect(again.outcome).toBe("duplicate");
    expect(db.tables["integration_inbound_events"]).toHaveLength(1);
    expect(db.tables["integration_outbox"]).toHaveLength(1);
  });

  it("acknowledges a sync request with atlas.sync.acknowledged", async () => {
    const db = createFakeDb();
    await acceptInboundEnvelope(db, envelope({ event_type: "homeflow.sync.requested" }), verification);
    expect(db.tables["integration_outbox"]![0].event_type).toBe("atlas.sync.acknowledged");
  });

  it("keeps tenant isolation on the stored record", async () => {
    const db = createFakeDb();
    await acceptInboundEnvelope(db, envelope({ tenant_ref: "hf_workspace_9" }), verification);
    expect(db.tables["integration_inbound_events"]![0].tenant_ref).toBe("hf_workspace_9");
  });
});

describe("outbound drain", () => {
  async function seeded() {
    const db = createFakeDb();
    await acceptInboundEnvelope(db, envelope(), verification);
    return db;
  }

  it("signs and delivers, recording attempt history without secrets", async () => {
    const db = await seeded();
    const seen: any[] = [];
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      seen.push(init);
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;

    const summary = await drainOutbox({ db, fetchImpl, now: NOW, workerId: "w1" });
    expect(summary.delivered).toBe(1);

    const row = db.tables["integration_outbox"]![0];
    const expected = await signatureHeaderValue(
      OUT_SECRET,
      String(Math.floor(NOW.getTime() / 1000)),
      row.delivery_id,
      seen[0].body,
    );
    expect(seen[0].headers[HEADER_SIGNATURE]).toBe(expected);
    expect(seen[0].headers[HEADER_DELIVERY_ID]).toBe(row.delivery_id);
    expect(seen[0].headers[HEADER_TIMESTAMP]).toBeTruthy();
    expect(row.status).toBe("delivered");

    const attempt = db.tables["integration_outbox_attempts"]![0];
    expect(attempt.outcome).toBe("delivered");
    expect(JSON.stringify(attempt)).not.toContain(OUT_SECRET);
  });

  it("schedules a retry for a retryable failure", async () => {
    const db = await seeded();
    const fetchImpl = vi.fn(async () => new Response("busy", { status: 503 })) as unknown as typeof fetch;
    const summary = await drainOutbox({ db, fetchImpl, now: NOW, random: () => 0.5 });
    expect(summary.retrying).toBe(1);
    const row = db.tables["integration_outbox"]![0];
    expect(row.status).toBe("pending");
    expect(row.attempt_count).toBe(1);
    expect(Date.parse(row.next_attempt_at)).toBeGreaterThan(NOW.getTime());
  });

  it("fails permanently on a 400 without scheduling a retry", async () => {
    const db = await seeded();
    const fetchImpl = vi.fn(async () => new Response("bad", { status: 400 })) as unknown as typeof fetch;
    const summary = await drainOutbox({ db, fetchImpl, now: NOW });
    expect(summary.failed).toBe(1);
    expect(db.tables["integration_outbox"]![0].status).toBe("failed");
  });

  it("dead-letters after the configured attempt limit", async () => {
    const db = await seeded();
    db.tables["integration_outbox"]![0].attempt_count = 7;
    db.tables["integration_outbox"]![0].max_attempts = 8;
    const fetchImpl = vi.fn(async () => new Response("busy", { status: 503 })) as unknown as typeof fetch;
    const summary = await drainOutbox({ db, fetchImpl, now: NOW });
    expect(summary.deadLettered).toBe(1);
    expect(db.tables["integration_outbox"]![0].status).toBe("dead_letter");
  });

  it("replays an authorised delivery without creating a new canonical event", async () => {
    const db = await seeded();
    const row = db.tables["integration_outbox"]![0];
    row.status = "dead_letter";
    const eventIdBefore = row.event_id;
    const fetchImpl = vi.fn(async () => new Response("ok", { status: 200 })) as unknown as typeof fetch;

    const summary = await drainOutbox({ db, fetchImpl, now: NOW, replayIds: [row.id], triggeredBy: "replay" });
    expect(summary.delivered).toBe(1);
    expect(db.tables["integration_outbox"]).toHaveLength(1);
    expect(db.tables["integration_outbox"]![0].event_id).toBe(eventIdBefore);
    expect(db.tables["integration_outbox_attempts"]!.at(-1)!.triggered_by).toBe("replay");
  });

  it("does not double-deliver a live claim held by another worker", async () => {
    const db = await seeded();
    const row = db.tables["integration_outbox"]![0];
    row.status = "delivering";
    row.claimed_at = new Date(NOW.getTime() - 5_000).toISOString();
    const fetchImpl = vi.fn(async () => new Response("ok", { status: 200 })) as unknown as typeof fetch;

    const summary = await drainOutbox({ db, fetchImpl, now: NOW, workerId: "w2" });
    expect(summary.claimed).toBe(0);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("refuses to send when the endpoint or secret is missing", async () => {
    const db = await seeded();
    delete process.env["ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET"];
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const summary = await drainOutbox({ db, fetchImpl, now: NOW });
    expect(summary.skipped).toContain("outbound_secret_not_configured");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("completes the HomeFlow → Atlas → HomeFlow acknowledgement round trip", async () => {
    const db = createFakeDb();
    const accepted = await acceptInboundEnvelope(db, envelope(), verification);
    let deliveredBody: any = null;
    const fetchImpl = vi.fn(async (_u: any, init: any) => {
      deliveredBody = JSON.parse(init.body);
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;

    await drainOutbox({ db, fetchImpl, now: NOW });
    expect(accepted.outcome).toBe("accepted");
    expect(deliveredBody.source).toBe("atlas");
    expect(deliveredBody.destination).toBe("homeflow");
    expect(deliveredBody.correlation_id).toBe("33333333-3333-4333-8333-333333333333");
    expect(deliveredBody.data.accepted_event_id).toBe("22222222-2222-4222-8222-222222222222");
  });
});
