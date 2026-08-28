import { describe, expect, it } from "vitest";
import { authorizeInboundEvent, parseTenantRegistry, summariseRegistry } from "../tenant-registry";

const registryJson = JSON.stringify([
  {
    tenant_ref: "hf_workspace_2",
    enabled: true,
    purposes: ["homeflow.project_continuity"],
    capabilities: ["observe:submission", "observe:photo"],
  },
  {
    tenant_ref: "hf_workspace_disabled",
    enabled: false,
    purposes: ["homeflow.project_continuity"],
    capabilities: ["observe:submission"],
  },
  {
    tenant_ref: "hf_workspace_narrow",
    enabled: true,
    purposes: ["homeflow.project_continuity"],
    capabilities: ["observe:submission"],
    event_types: ["homeflow.submission.created"],
  },
]);

const registry = parseTenantRegistry(registryJson);

function envelope(overrides: Record<string, unknown> = {}) {
  return {
    tenant_ref: "hf_workspace_2",
    purpose: "homeflow.project_continuity",
    event_type: "homeflow.submission.created",
    permission_context: ["observe:submission"],
    ...overrides,
  } as any;
}

describe("tenant registry authorisation", () => {
  it("allows a registered tenant with the required capability", () => {
    const result = authorizeInboundEvent(registry, envelope());
    expect(result.allowed).toBe(true);
    if (result.allowed) expect(result.capability).toBe("observe:submission");
  });

  it("denies by default when no registry is configured", () => {
    const result = authorizeInboundEvent(parseTenantRegistry(undefined), envelope());
    expect(result).toMatchObject({ allowed: false, reason: "registry_not_configured" });
  });

  it("refuses an unreadable registry rather than falling open", () => {
    const result = authorizeInboundEvent(parseTenantRegistry("{not json"), envelope());
    expect(result).toMatchObject({ allowed: false, reason: "registry_invalid" });
  });

  it("refuses an unregistered tenant", () => {
    const result = authorizeInboundEvent(registry, envelope({ tenant_ref: "hf_unknown" }));
    expect(result).toMatchObject({ allowed: false, reason: "tenant_not_registered" });
  });

  it("refuses a disabled tenant", () => {
    const result = authorizeInboundEvent(registry, envelope({ tenant_ref: "hf_workspace_disabled" }));
    expect(result).toMatchObject({ allowed: false, reason: "tenant_disabled" });
  });

  it("refuses a purpose outside the tenant boundary", () => {
    const result = authorizeInboundEvent(registry, envelope({ purpose: "homeflow.marketing" }));
    expect(result).toMatchObject({ allowed: false, reason: "purpose_not_permitted" });
  });

  it("refuses an event type outside a narrowed tenant grant", () => {
    const result = authorizeInboundEvent(
      registry,
      envelope({ tenant_ref: "hf_workspace_narrow", event_type: "homeflow.photo.uploaded", permission_context: [] }),
    );
    expect(result).toMatchObject({ allowed: false, reason: "event_type_not_permitted" });
  });

  it("refuses when the required capability is not granted", () => {
    const result = authorizeInboundEvent(
      registry,
      envelope({ event_type: "homeflow.project.updated", permission_context: [] }),
    );
    expect(result).toMatchObject({ allowed: false, reason: "capability_not_granted" });
  });

  it("refuses a consumer claiming more permission than Atlas granted", () => {
    const result = authorizeInboundEvent(
      registry,
      envelope({ permission_context: ["observe:submission", "propose:registry"] }),
    );
    expect(result).toMatchObject({ allowed: false, reason: "permission_context_exceeded" });
  });

  it("summarises the registry without inventing entries", () => {
    const summary = summariseRegistry(registry);
    expect(summary.configured).toBe(true);
    expect(summary.valid).toBe(true);
    expect(summary.tenants).toHaveLength(3);
    expect(summariseRegistry(parseTenantRegistry(undefined))).toMatchObject({ configured: false, tenants: [] });
  });
});
