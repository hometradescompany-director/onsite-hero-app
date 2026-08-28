/**
 * Tenant registry + capability authorisation for inbound HomeFlow events.
 *
 * Pure and deny-by-default. Atlas does not adopt HomeFlow's tenancy model; it
 * keeps its own registry of which HomeFlow tenants may cross the boundary,
 * for which purposes, and with which observation capabilities.
 *
 * Configuration lives in HOMEFLOW_TENANT_REGISTRY as a JSON array:
 *   [{ "tenant_ref": "hf_workspace_2", "enabled": true,
 *      "purposes": ["homeflow.project_continuity"],
 *      "capabilities": ["observe:submission", "observe:photo"],
 *      "event_types": ["homeflow.submission.created"] }]
 * `event_types` is optional; omitted means "any event type whose required
 * capability is granted".
 */
import { INBOUND_EVENT_TYPES, type InboundEventType } from "./envelope";

export interface TenantGrant {
  tenant_ref: string;
  enabled: boolean;
  purposes: string[];
  capabilities: string[];
  event_types?: InboundEventType[];
}

export type AuthorizationRefusalReason =
  | "registry_not_configured"
  | "registry_invalid"
  | "tenant_not_registered"
  | "tenant_disabled"
  | "purpose_not_permitted"
  | "event_type_not_permitted"
  | "capability_not_granted"
  | "permission_context_exceeded";

export type AuthorizationResult =
  | { allowed: true; tenant: TenantGrant; capability: string }
  | { allowed: false; reason: AuthorizationRefusalReason; detail: string };

/** The least-privilege observation capability each inbound event requires. */
export const REQUIRED_CAPABILITY: Record<InboundEventType, string> = {
  "homeflow.submission.created": "observe:submission",
  "homeflow.pathway.selected": "observe:pathway",
  "homeflow.photo.uploaded": "observe:photo",
  "homeflow.photo.analysis.completed": "observe:photo",
  "homeflow.project.updated": "observe:project",
  "homeflow.sync.requested": "observe:sync",
};

export interface ParsedRegistry {
  entries: TenantGrant[] | null;
  error: "registry_not_configured" | "registry_invalid" | null;
}

export function parseTenantRegistry(raw: string | undefined | null): ParsedRegistry {
  if (!raw || !raw.trim()) return { entries: null, error: "registry_not_configured" };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { entries: null, error: "registry_invalid" };
  }
  if (!Array.isArray(value)) return { entries: null, error: "registry_invalid" };

  const entries: TenantGrant[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return { entries: null, error: "registry_invalid" };
    const row = item as Record<string, unknown>;
    if (typeof row["tenant_ref"] !== "string" || !row["tenant_ref"]) {
      return { entries: null, error: "registry_invalid" };
    }
    const purposes = row["purposes"];
    const capabilities = row["capabilities"];
    if (!Array.isArray(purposes) || !Array.isArray(capabilities)) {
      return { entries: null, error: "registry_invalid" };
    }
    const eventTypes = row["event_types"];
    if (eventTypes !== undefined && !Array.isArray(eventTypes)) {
      return { entries: null, error: "registry_invalid" };
    }
    entries.push({
      tenant_ref: row["tenant_ref"],
      enabled: row["enabled"] !== false,
      purposes: purposes.map(String),
      capabilities: capabilities.map(String),
      ...(Array.isArray(eventTypes)
        ? {
            event_types: eventTypes
              .map(String)
              .filter((t): t is InboundEventType => (INBOUND_EVENT_TYPES as readonly string[]).includes(t)),
          }
        : {}),
    });
  }
  return { entries, error: null };
}

export function authorizeInboundEvent(
  registry: ParsedRegistry,
  envelope: {
    tenant_ref: string | null;
    purpose: string;
    event_type: string;
    permission_context: string[];
  },
): AuthorizationResult {
  if (registry.error) {
    return {
      allowed: false,
      reason: registry.error,
      detail:
        registry.error === "registry_not_configured"
          ? "no HomeFlow tenant is registered with Atlas"
          : "the configured tenant registry could not be read",
    };
  }
  const tenant = registry.entries?.find((t) => t.tenant_ref === envelope.tenant_ref);
  if (!tenant) {
    return { allowed: false, reason: "tenant_not_registered", detail: "tenant_ref is not registered" };
  }
  if (!tenant.enabled) {
    return { allowed: false, reason: "tenant_disabled", detail: "tenant registration is disabled" };
  }
  if (!tenant.purposes.includes(envelope.purpose)) {
    return { allowed: false, reason: "purpose_not_permitted", detail: "purpose is outside this tenant's boundary" };
  }
  const eventType = envelope.event_type as InboundEventType;
  if (tenant.event_types && !tenant.event_types.includes(eventType)) {
    return { allowed: false, reason: "event_type_not_permitted", detail: "event type is outside this tenant's boundary" };
  }
  const required = REQUIRED_CAPABILITY[eventType];
  if (!required || !tenant.capabilities.includes(required)) {
    return { allowed: false, reason: "capability_not_granted", detail: "required observation capability is not granted" };
  }
  // A consumer may not claim more permission than Atlas granted it.
  const excess = envelope.permission_context.filter((p) => !tenant.capabilities.includes(p));
  if (excess.length > 0) {
    return {
      allowed: false,
      reason: "permission_context_exceeded",
      detail: "declared permission context exceeds the granted capabilities",
    };
  }
  return { allowed: true, tenant, capability: required };
}

/** Non-sensitive registry summary for the admin health surface. */
export function summariseRegistry(registry: ParsedRegistry) {
  return {
    configured: registry.error !== "registry_not_configured",
    valid: registry.error === null,
    tenants: (registry.entries ?? []).map((t) => ({
      tenant_ref: t.tenant_ref,
      enabled: t.enabled,
      purposes: t.purposes,
      capabilities: t.capabilities,
      event_types: t.event_types ?? null,
    })),
  };
}
