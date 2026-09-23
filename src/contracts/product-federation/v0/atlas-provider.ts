// Provider-side declaration: what Atlas exposes to a federated product.
//
// This is the smallest explicit statement of the seam Atlas PROVIDES, so a
// consumer (today: HomeFlow) can read one place instead of inferring the
// surface from route files. It is a declaration, not a second federation
// registry, not a router, and not an authority grant: appearing here gives no
// product any permission it was not separately granted at the gateway.
//
// Truth ownership is unchanged. Atlas owns identity mapping, event custody and
// governed knowledge exposure; the product owns its own domain.

export const ATLAS_PROVIDER_DECLARATION_VERSION = "AtlasProviderDeclaration/v0" as const;

export interface AtlasProvidedEndpoint {
  /** Contract identifier the endpoint speaks. */
  contract: string;
  /** Public path, exactly as routed. */
  path: string;
  method: "POST";
  purpose: string;
  /** Only opaque pseudonymous references may cross this seam. */
  pseudonymousOnly: true;
  /** What the endpoint refuses rather than silently accepting. */
  refuses: string[];
  /** Evidence for the endpoint's existence in this repository. */
  evidence: string;
}

export const ATLAS_PROVIDED_ENDPOINTS: readonly AtlasProvidedEndpoint[] = [
  {
    contract: "atlas-entity/v1",
    path: "/api/public/v1/entities",
    method: "POST",
    purpose:
      "Resolve-or-create a pseudonymous external identity map keyed by (client_id, external_type, external_id).",
    pseudonymousOnly: true,
    refuses: [
      "PII in external_id, subject_ref or metadata (422, privacy refusal stage)",
      "Re-pointing an established external identity to a different Atlas kind (409)",
    ],
    evidence: "src/routes/api/public/v1/entities.ts",
  },
  {
    contract: "atlas-event/v1",
    path: "/api/public/v1/events",
    method: "POST",
    purpose:
      "Ingest a consumer-owned event. The consumer owns event identity; a stable UUID is the idempotency key and replays return the first landing.",
    pseudonymousOnly: true,
    refuses: [
      "PII inside payload or metadata (422, privacy refusal stage)",
      "Any registry mutation — ingestion is custody, never a write into a product's domain",
    ],
    evidence: "src/routes/api/public/v1/events.ts",
  },
  {
    contract: "atlas-knowledge/v1",
    path: "/api/public/v1/knowledge",
    method: "POST",
    purpose: "Read governed knowledge through the gateway under a narrow declared scope.",
    pseudonymousOnly: true,
    refuses: [
      "Reads outside the client's declared capability scope",
      "Any write or authority derived from the existence of the connection",
    ],
    evidence: "src/routes/api/public/v1/knowledge.ts",
  },
  {
    contract: "atlas-authority/v1",
    path: "/api/public/v1/authority",
    method: "POST",
    purpose:
      "Answer one narrow authority question for an opaque mapped subject after the Gateway has independently authorised the caller.",
    pseudonymousOnly: true,
    refuses: [
      "Callers without read:authority.swarm.residence",
      "PII or non-opaque subject references",
      "Any interpretation that a positive answer overrides Swarm habitat or lifecycle policy",
    ],
    evidence: "src/routes/api/public/v1/authority.ts",
  },
] as const;

export interface AtlasProviderDeclaration {
  version: typeof ATLAS_PROVIDER_DECLARATION_VERSION;
  /** The federation registry identity of the provider. Always Atlas. */
  providerSoftwareId: "atlas";
  /** Federation registry identities this declaration currently serves. */
  consumerSoftwareIds: readonly string[];
  endpoints: readonly AtlasProvidedEndpoint[];
  /** Sync only proceeds while the consumer's contract conformance passes. */
  conformanceGated: true;
  grantsAuthority: false;
  notes: readonly string[];
}

export const ATLAS_PROVIDER_DECLARATION: AtlasProviderDeclaration = {
  version: ATLAS_PROVIDER_DECLARATION_VERSION,
  providerSoftwareId: "atlas",
  consumerSoftwareIds: ["homeflow", "swarm-home-hub"],
  endpoints: ATLAS_PROVIDED_ENDPOINTS,
  conformanceGated: true,
  grantsAuthority: false,
  notes: [
    "HomeFlow remains the canonical truth owner for its spatial/redesign product domain; Atlas is the federation and continuity provider only.",
    "Swarm Home Hub remains the canonical owner of residence, habitat and readiness truth; Atlas supplies only opaque identity and bounded authority services.",
    "Connection is not permission: gateway capabilities are granted per client and are independently revocable.",
    "Remote integration stays gated on contract conformance; a blocked or absent host is a valid state, not an error to route around.",
  ],
} as const;
