import { describe, expect, it } from "vitest";

import {
  EXTERNAL_ENTITY_CONTRACT, EntityContractError, REGISTERABLE_ENTITY_KINDS,
  parseEntityRegistration, resolveExisting, type ExternalMapRow,
} from "../lib/external-map";

const base = {
  contract: EXTERNAL_ENTITY_CONTRACT,
  external_type: "homeflow_property",
  external_id: "hf:9f2c4d7a10b3",
  atlas_entity_kind: "property",
};

function row(over: Partial<ExternalMapRow> = {}): ExternalMapRow {
  return {
    atlas_entity_kind: "property",
    atlas_entity_id: "11111111-1111-4111-8111-111111111111",
    external_type: base.external_type,
    external_id: base.external_id,
    enabled: true,
    created_at: "2026-08-07T00:00:00.000Z",
    ...over,
  };
}

describe("external entity registration boundary", () => {
  it("accepts an opaque registration", () => {
    const parsed = parseEntityRegistration(base);
    expect(parsed.external_id).toBe("hf:9f2c4d7a10b3");
    expect(parsed.atlas_entity_kind).toBe("property");
    expect(parsed.metadata).toEqual({});
  });

  it("refuses an unsupported contract version", () => {
    expect(() => parseEntityRegistration({ ...base, contract: "atlas-entity/v2" }))
      .toThrow(EntityContractError);
  });

  it("refuses an unregisterable entity kind", () => {
    expect(() => parseEntityRegistration({ ...base, atlas_entity_kind: "invoice" }))
      .toThrow(/atlas_entity_kind must be one of/);
    expect(REGISTERABLE_ENTITY_KINDS).not.toContain("invoice" as never);
  });

  it.each([
    ["address", { address: "12 Example St" }],
    ["latitude", { latitude: -27.4 }],
    ["photo_url", { photo_url: "https://example.com/a.jpg" }],
    ["email", { email: "a@example.com" }],
    ["property_id", { property_id: "abc" }],
  ])("refuses %s as a privacy violation", (field, extra) => {
    try {
      parseEntityRegistration({ ...base, ...extra });
      throw new Error("should have refused");
    } catch (error) {
      expect(error).toBeInstanceOf(EntityContractError);
      const e = error as EntityContractError;
      expect(e.privacy).toBe(true);
      expect(e.status).toBe(422);
      expect(e.field).toBe(field);
    }
  });

  it("refuses PII hidden inside metadata", () => {
    const err = (() => {
      try { parseEntityRegistration({ ...base, metadata: { suburb: "Redcliffe" } }); }
      catch (e) { return e as EntityContractError; }
      return null;
    })();
    expect(err?.privacy).toBe(true);
    expect(err?.message).toMatch(/metadata/);
  });

  it("refuses an external_id that is not opaque", () => {
    for (const bad of ["12 Example St", "owner@example.com", "short", "has space here"]) {
      expect(() => parseEntityRegistration({ ...base, external_id: bad }))
        .toThrow(EntityContractError);
    }
  });

  it("accepts an opaque agent mapping for federated runtimes", () => {
    const parsed = parseEntityRegistration({
      contract: EXTERNAL_ENTITY_CONTRACT,
      external_type: "agent_identity",
      external_id: "agent:swarm_01",
      atlas_entity_kind: "agent",
    });
    expect(parsed.atlas_entity_kind).toBe("agent");
    expect(parsed.external_id).toBe("agent:swarm_01");
    expect(REGISTERABLE_ENTITY_KINDS).toContain("agent");
  });

  it("keeps non-identifying metadata", () => {
    const parsed = parseEntityRegistration({
      ...base,
      metadata: { dwelling_kind: "detached", storeys: 2, has_gutters: true },
    });
    expect(parsed.metadata).toEqual({ dwelling_kind: "detached", storeys: 2, has_gutters: true });
  });
});

describe("idempotent resolution", () => {
  it("returns the existing identity unchanged", () => {
    const result = resolveExisting(row(), parseEntityRegistration(base));
    expect(result.created).toBe(false);
    expect(result.atlas_entity_id).toBe("11111111-1111-4111-8111-111111111111");
    expect(result.registered_at).toBe("2026-08-07T00:00:00.000Z");
  });

  it("reports a disabled mapping rather than hiding it", () => {
    const result = resolveExisting(row({ enabled: false }), parseEntityRegistration(base));
    expect(result.enabled).toBe(false);
  });

  it("refuses to re-point an identity to a different kind", () => {
    expect(() => resolveExisting(row({ atlas_entity_kind: "asset" }), parseEntityRegistration(base)))
      .toThrow(/human reconciliation/);
  });
});
