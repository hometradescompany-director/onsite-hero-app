/**
 * HomeFlow → Atlas → HomeFlow, using real signature verification in both
 * directions and the real outbox drain. No HTTP server; the transport is the
 * only thing faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INBOUND_EVENT_TYPES, INTEGRATION_ENVELOPE_CONTRACT, parseIntegrationEnvelope } from "../envelope";
import { acceptInboundEnvelope } from "../inbound.server";
import { drainOutbox } from "../drain.server";
import {
  HEADER_DELIVERY_ID,
  HEADER_SIGNATURE,
  HEADER_TIMESTAMP,
  SIGNATURE_VERSION,
  signatureHeaderValue,
  verifySignedRequest,
} from "../signature";
import { authorizeInboundEvent, parseTenantRegistry } from "../tenant-registry";
import { createFakeDb } from "./fake-db";

const NOW = new Date("2026-08-28T12:00:00.000Z");
const IN_SECRET = "homeflow-to-atlas-secret";
const OUT_SECRET = "atlas-to-homeflow-secret";
const DELIVERY_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const CORRELATION_ID = "33333333-3333-4333-8333-333333333333";

const REGISTRY = JSON.stringify([
  {
    tenant_ref: "hf_workspace_2",
    enabled: true,
    purposes: ["homeflow.project_continuity"],
    capabilities: ["observe:submission"],
  },
]);

function homeflowBody() {
  return JSON.stringify({
    contract: INTEGRATION_ENVELOPE_CONTRACT,
    event_id: EVENT_ID,
    event_type: "homeflow.submission.created",
    event_version: 1,
    occurred_at: NOW.toISOString(),
    source: "homeflow",
    destination: "atlas",
    subject_type: "submission",
    subject_id: "sub_e2e_1",
    correlation_id: CORRELATION_ID,
    causation_id: null,
    idempotency_key: "hf-sub-e2e-1",
    actor_ref: "hf_actor_7",
    tenant_ref: "hf_workspace_2",
    purpose: "homeflow.project_continuity",
    permission_context: ["observe:submission"],
    provenance: {
      origin: "homeflow",
      transformations: ["normalised"],
      evidence_refs: ["hf:sub:e2e-1"],
      schema_version: "homeflow/v1",
    },
    data: { submission_ref: "sub_e2e_1" },
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  process.env["HOMEFLOW_WEBHOOK_URL"] = "https://homeflow.example/api/atlas/events";
  process.env["ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET"] = OUT_SECRET;
});
afterEach(() => {
  vi.useRealTimers();
  delete process.env["HOMEFLOW_WEBHOOK_URL"];
  delete process.env["ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET"];
  vi.restoreAllMocks();
});

async function signedInbound(bodyOverride?: string) {
  const rawBody = bodyOverride ?? homeflowBody();
  const timestamp = String(Math.floor(NOW.getTime() / 1000));
  const signature = await signatureHeaderValue(IN_SECRET, timestamp, DELIVERY_ID, rawBody);
  return { rawBody, timestamp, signature };
}

describe("HomeFlow → Atlas → HomeFlow acknowledgement round trip", () => {
  it("verifies the real inbound signature, authorises the tenant, and returns a signed acknowledgement", async () => {
    const { rawBody, timestamp, signature } = await signedInbound();

    const verification = await verifySignedRequest({
      secret: IN_SECRET,
      rawBody,
      headers: {
        deliveryId: DELIVERY_ID,
        timestamp,
        eventType: "homeflow.submission.created",
        signatureVersion: SIGNATURE_VERSION,
        signature,
      },
      toleranceSeconds: 300,
    });
    expect(verification.ok).toBe(true);

    const parsed = parseIntegrationEnvelope(JSON.parse(rawBody), {
      expectedSource: "homeflow",
      allowedEventTypes: INBOUND_EVENT_TYPES,
    });

    const authorization = authorizeInboundEvent(parseTenantRegistry(REGISTRY), {
      tenant_ref: parsed.tenant_ref,
      purpose: parsed.purpose,
      event_type: parsed.event_type,
      permission_context: parsed.permission_context,
    });
    expect(authorization.allowed).toBe(true);

    const db = createFakeDb();
    const accepted = await acceptInboundEnvelope(db, parsed, {
      deliveryId: DELIVERY_ID,
      signatureVersion: SIGNATURE_VERSION,
      verifiedAt: NOW.toISOString(),
      toleranceSeconds: 300,
    });
    expect(accepted.outcome).toBe("accepted");

    let sent: { headers: Record<string, string>; body: string } | null = null;
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      sent = { headers: init.headers, body: init.body };
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;

    const summary = await drainOutbox({ db, fetchImpl, now: NOW, workerId: "e2e" });
    expect(summary.delivered).toBe(1);
    expect(sent).not.toBeNull();

    // HomeFlow's side of the round trip: verify Atlas's signature for real.
    const outHeaders = sent!.headers;
    const homeflowVerification = await verifySignedRequest({
      secret: OUT_SECRET,
      rawBody: sent!.body,
      headers: {
        deliveryId: outHeaders[HEADER_DELIVERY_ID]!,
        timestamp: outHeaders[HEADER_TIMESTAMP]!,
        eventType: "atlas.event.accepted",
        signatureVersion: SIGNATURE_VERSION,
        signature: outHeaders[HEADER_SIGNATURE]!,
      },
      toleranceSeconds: 300,
    });
    expect(homeflowVerification.ok).toBe(true);

    const ack = JSON.parse(sent!.body);
    expect(ack.source).toBe("atlas");
    expect(ack.destination).toBe("homeflow");
    expect(ack.event_type).toBe("atlas.event.accepted");
    expect(ack.correlation_id).toBe(CORRELATION_ID);
    expect(ack.causation_id).toBe(EVENT_ID);
    expect(ack.tenant_ref).toBe("hf_workspace_2");
    expect(JSON.stringify(ack)).not.toContain(OUT_SECRET);
    expect(JSON.stringify(ack)).not.toContain(IN_SECRET);
  });

  it("rejects a tampered body at the signature boundary before any storage", async () => {
    const { timestamp, signature } = await signedInbound();
    const tampered = homeflowBody().replace("sub_e2e_1", "sub_tampered");

    const verification = await verifySignedRequest({
      secret: IN_SECRET,
      rawBody: tampered,
      headers: {
        deliveryId: DELIVERY_ID,
        timestamp,
        eventType: "homeflow.submission.created",
        signatureVersion: SIGNATURE_VERSION,
        signature,
      },
      toleranceSeconds: 300,
    });
    expect(verification.ok).toBe(false);
  });

  it("replays the acknowledgement without minting a new canonical event", async () => {
    const { rawBody } = await signedInbound();
    const parsed = parseIntegrationEnvelope(JSON.parse(rawBody), {
      expectedSource: "homeflow",
      allowedEventTypes: INBOUND_EVENT_TYPES,
    });
    const db = createFakeDb();
    await acceptInboundEnvelope(db, parsed, {
      deliveryId: DELIVERY_ID,
      signatureVersion: SIGNATURE_VERSION,
      verifiedAt: NOW.toISOString(),
      toleranceSeconds: 300,
    });

    const row = db.tables["integration_outbox"]![0];
    row.status = "dead_letter";
    const canonicalEventId = row.event_id;

    const fetchImpl = vi.fn(async () => new Response("ok", { status: 200 })) as unknown as typeof fetch;
    const summary = await drainOutbox({ db, fetchImpl, now: NOW, replayIds: [row.id], triggeredBy: "replay" });

    expect(summary.delivered).toBe(1);
    expect(db.tables["integration_outbox"]).toHaveLength(1);
    expect(db.tables["integration_outbox"]![0].event_id).toBe(canonicalEventId);
  });
});
