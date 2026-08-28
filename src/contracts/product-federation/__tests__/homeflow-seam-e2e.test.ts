/**
 * HomeFlow <-> Atlas federation seam, proven end to end with EPHEMERAL SCOPED
 * TEST CREDENTIALS ONLY.
 *
 * The credentials below are minted per test run with crypto.randomUUID and
 * exist only inside this process. Nothing here reads, writes, mints or rotates
 * a production capability token. The federation registry therefore records the
 * seam as `tested`, not as a live production integration — that distinction is
 * asserted at the bottom of this file so the two cannot drift.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INBOUND_EVENT_TYPES, INTEGRATION_ENVELOPE_CONTRACT, parseIntegrationEnvelope } from "@/modules/integration/homeflow/envelope";
import { acceptInboundEnvelope } from "@/modules/integration/homeflow/inbound.server";
import { drainOutbox } from "@/modules/integration/homeflow/drain.server";
import {
  HEADER_DELIVERY_ID,
  HEADER_SIGNATURE,
  HEADER_TIMESTAMP,
  SIGNATURE_VERSION,
  signatureHeaderValue,
  verifySignedRequest,
} from "@/modules/integration/homeflow/signature";
import { authorizeInboundEvent, parseTenantRegistry } from "@/modules/integration/homeflow/tenant-registry";
import { createFakeDb } from "@/modules/integration/homeflow/__tests__/fake-db";
import { evaluateRemoteSync, negotiateAdapter, PINNED_ATLAS_CONTRACTS } from "@/contracts/homeflow-boundary/v1/remote-sync";
import { getFederationDeclaration } from "@/modules/software/federation";

const NOW = new Date("2026-08-28T12:00:00.000Z");

/** Ephemeral, per-run, in-process only. Never persisted, never a production key. */
function ephemeralSecret(label: string): string {
  return `ephemeral-test-${label}-${crypto.randomUUID()}`;
}

let inboundSecret = "";
let outboundSecret = "";

const DELIVERY_ID = "44444444-4444-4444-8444-444444444444";
const EVENT_ID = "55555555-5555-4555-8555-555555555555";

const REGISTRY = JSON.stringify([
  {
    tenant_ref: "hf_seam_tenant",
    enabled: true,
    purposes: ["homeflow.project_continuity"],
    capabilities: ["observe:submission"],
  },
  { tenant_ref: "hf_other_tenant", enabled: true, purposes: ["homeflow.project_continuity"], capabilities: [] },
]);

function body(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    contract: INTEGRATION_ENVELOPE_CONTRACT,
    event_id: EVENT_ID,
    event_type: "homeflow.submission.created",
    event_version: 1,
    occurred_at: NOW.toISOString(),
    source: "homeflow",
    destination: "atlas",
    subject_type: "submission",
    subject_id: "sub_seam_1",
    correlation_id: "66666666-6666-4666-8666-666666666666",
    causation_id: null,
    idempotency_key: "hf-seam-1",
    actor_ref: "hf_actor_seam",
    tenant_ref: "hf_seam_tenant",
    purpose: "homeflow.project_continuity",
    permission_context: ["observe:submission"],
    provenance: {
      origin: "homeflow",
      transformations: [],
      evidence_refs: ["hf:sub:seam-1"],
      schema_version: "homeflow/v1",
    },
    data: { submission_ref: "sub_seam_1" },
    ...overrides,
  });
}

async function sign(secret: string, rawBody: string) {
  const timestamp = String(Math.floor(NOW.getTime() / 1000));
  return { timestamp, signature: await signatureHeaderValue(secret, timestamp, DELIVERY_ID, rawBody) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  inboundSecret = ephemeralSecret("inbound");
  outboundSecret = ephemeralSecret("outbound");
  process.env["HOMEFLOW_WEBHOOK_URL"] = "https://homeflow.test.invalid/api/atlas/events";
  process.env["ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET"] = outboundSecret;
});
afterEach(() => {
  vi.useRealTimers();
  delete process.env["HOMEFLOW_WEBHOOK_URL"];
  delete process.env["ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET"];
  vi.restoreAllMocks();
});

describe("federation seam: capability gate", () => {
  const conformance = { suite: "homeflow-boundary/v1", passed: 35, failed: 0, ranAt: NOW.toISOString() };
  const negotiation = () =>
    negotiateAdapter({
      knowledgeContract: PINNED_ATLAS_CONTRACTS.knowledge,
      eventContract: PINNED_ATLAS_CONTRACTS.event,
      reviewStates: PINNED_ATLAS_CONTRACTS.reviewStates,
    });

  it("fails closed when no capability has been issued", () => {
    const decision = evaluateRemoteSync({
      operatorEnabled: true,
      conformance,
      negotiation: negotiation(),
      capabilityIssued: false,
    });
    expect(decision.enabled).toBe(false);
    expect(decision.reasons).toContain("capability-missing");
  });

  it("still fails closed when a capability exists but the contract surface drifts", () => {
    const drifted = negotiateAdapter({
      knowledgeContract: "atlas-knowledge/v2",
      eventContract: PINNED_ATLAS_CONTRACTS.event,
      reviewStates: PINNED_ATLAS_CONTRACTS.reviewStates,
    });
    const decision = evaluateRemoteSync({
      operatorEnabled: true,
      conformance,
      negotiation: drifted,
      capabilityIssued: true,
    });
    expect(decision.enabled).toBe(false);
    expect(decision.reasons).toContain("contract-unsupported");
  });

  it("enables only with conformance, a usable path and an out-of-band capability", () => {
    const decision = evaluateRemoteSync({
      operatorEnabled: true,
      conformance,
      negotiation: negotiation(),
      capabilityIssued: true,
    });
    expect(decision).toMatchObject({ enabled: true, reasons: [], path: "native-v1" });
  });
});

describe("federation seam: signed transport with ephemeral credentials", () => {
  it("carries a HomeFlow event into Atlas and returns a signed acknowledgement", async () => {
    const rawBody = body();
    const { timestamp, signature } = await sign(inboundSecret, rawBody);

    const verification = await verifySignedRequest({
      secret: inboundSecret,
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
    const auth = authorizeInboundEvent(parseTenantRegistry(REGISTRY), {
      tenant_ref: parsed.tenant_ref,
      purpose: parsed.purpose,
      event_type: parsed.event_type,
      permission_context: parsed.permission_context,
    });
    expect(auth.allowed).toBe(true);

    const db = createFakeDb();
    const accepted = await acceptInboundEnvelope(db, parsed, {
      deliveryId: DELIVERY_ID,
      signatureVersion: SIGNATURE_VERSION,
      verifiedAt: NOW.toISOString(),
      toleranceSeconds: 300,
    });
    expect(accepted.outcome).toBe("accepted");

    let sent: { headers: Record<string, string>; body: string } | null = null;
    const fetchImpl = vi.fn(async (_u: unknown, init: { headers: Record<string, string>; body: string }) => {
      sent = { headers: init.headers, body: init.body };
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;

    const summary = await drainOutbox({ db, fetchImpl, now: NOW, workerId: "federation-seam" });
    expect(summary.delivered).toBe(1);

    const captured = sent as unknown as { headers: Record<string, string>; body: string };
    const back = await verifySignedRequest({
      secret: outboundSecret,
      rawBody: captured.body,
      headers: {
        deliveryId: captured.headers[HEADER_DELIVERY_ID]!,
        timestamp: captured.headers[HEADER_TIMESTAMP]!,
        eventType: "atlas.event.accepted",
        signatureVersion: SIGNATURE_VERSION,
        signature: captured.headers[HEADER_SIGNATURE]!,
      },
      toleranceSeconds: 300,
    });
    expect(back.ok).toBe(true);

    // Attribution survives the round trip; no secret crosses the boundary.
    const ack = JSON.parse(captured.body);
    expect(ack.tenant_ref).toBe("hf_seam_tenant");
    expect(ack.causation_id).toBe(EVENT_ID);
    expect(captured.body).not.toContain(inboundSecret);
    expect(captured.body).not.toContain(outboundSecret);
  });

  it("refuses an event signed with a credential Atlas does not hold", async () => {
    const rawBody = body();
    const { timestamp, signature } = await sign(ephemeralSecret("attacker"), rawBody);
    const verification = await verifySignedRequest({
      secret: inboundSecret,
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
    expect(verification.ok).toBe(false);
  });

  it("refuses a tenant that holds no capability for the event type", () => {
    const parsed = parseIntegrationEnvelope(JSON.parse(body({ tenant_ref: "hf_other_tenant" })), {
      expectedSource: "homeflow",
      allowedEventTypes: INBOUND_EVENT_TYPES,
    });
    const auth = authorizeInboundEvent(parseTenantRegistry(REGISTRY), {
      tenant_ref: parsed.tenant_ref,
      purpose: parsed.purpose,
      event_type: parsed.event_type,
      permission_context: parsed.permission_context,
    });
    expect(auth.allowed).toBe(false);
  });

  it("refuses an unregistered tenant by default", () => {
    const parsed = parseIntegrationEnvelope(JSON.parse(body({ tenant_ref: "hf_unknown" })), {
      expectedSource: "homeflow",
      allowedEventTypes: INBOUND_EVENT_TYPES,
    });
    const auth = authorizeInboundEvent(parseTenantRegistry(REGISTRY), {
      tenant_ref: parsed.tenant_ref,
      purpose: parsed.purpose,
      event_type: parsed.event_type,
      permission_context: parsed.permission_context,
    });
    expect(auth.allowed).toBe(false);
  });

  it("is idempotent: the same event twice yields one canonical record", async () => {
    const db = createFakeDb();
    const parsed = parseIntegrationEnvelope(JSON.parse(body()), {
      expectedSource: "homeflow",
      allowedEventTypes: INBOUND_EVENT_TYPES,
    });
    const opts = {
      deliveryId: DELIVERY_ID,
      signatureVersion: SIGNATURE_VERSION,
      verifiedAt: NOW.toISOString(),
      toleranceSeconds: 300,
    };
    const first = await acceptInboundEnvelope(db, parsed, opts);
    const second = await acceptInboundEnvelope(db, parsed, opts);
    expect(first.outcome).toBe("accepted");
    expect(second.outcome).not.toBe("accepted");
    expect(db.tables["integration_inbound_events"]).toHaveLength(1);
  });
});

describe("federation seam: recorded edge state matches the evidence", () => {
  it("records HomeFlow as tested, not as a live production integration", () => {
    const decl = getFederationDeclaration("homeflow")!;
    expect(decl.atlasMount.state).toBe("tested");
    expect(decl.authority.grantsAuthority).toBe(false);
    // The absence of a production token must stay visible.
    expect(decl.uncertainty.join(" ")).toMatch(/no production gateway token/i);
  });
});
