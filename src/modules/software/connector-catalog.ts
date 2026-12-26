/** Connector capability declarations only. No credentials, connection IDs, or live state.
 * The existing gateway, credential store and provider-specific adapters remain truth owners.
 */
export type ConnectorDirection = "inbound" | "outbound" | "transport";
export type ConnectorStanding = "declared" | "registration_required" | "qualification_required";
export type ConnectorDeclaration = Readonly<{
  id: string;
  name: string;
  direction: ConnectorDirection;
  standing: ConnectorStanding;
  mechanism: string;
  existingSeam: string;
  nextGate: string;
}>;
export const CONNECTOR_CATALOG = [
  { id: "chatgpt-mcp", name: "ChatGPT → Atlas", direction: "inbound", standing: "registration_required", mechanism: "MCP / OAuth", existingSeam: "Atlas MCP endpoint and plugin package", nextGate: "Verify the deployed MCP endpoint, register the actual connection, and test read and refusal cases." },
  { id: "lovable-mcp", name: "Lovable → Atlas", direction: "inbound", standing: "registration_required", mechanism: "Custom MCP / OAuth", existingSeam: "Atlas MCP endpoint", nextGate: "Register through the Lovable connector dashboard and authorize only the intended scopes." },
  { id: "openai-api", name: "Atlas → OpenAI API", direction: "outbound", standing: "declared", mechanism: "Provider credential binding", existingSeam: "Existing OpenAI credential service", nextGate: "Use existing tenant-scoped credential setup and independently verify runtime consumption." },
  { id: "lovable-api", name: "Atlas → Lovable", direction: "outbound", standing: "qualification_required", mechanism: "Provider API / delegated authorization candidate", existingSeam: "No qualified Atlas outbound Lovable adapter established by this catalog", nextGate: "Verify supported provider APIs, scopes, status and revocation before adding an adapter." },
  { id: "github", name: "Atlas → GitHub", direction: "outbound", standing: "declared", mechanism: "Existing explicit direct / delegated authorization paths", existingSeam: "GitHub Direct and delegated owner-bound setup", nextGate: "Use the existing Cloud Console; inspect each path independently." },
  { id: "mtls", name: "Mutual TLS", direction: "transport", standing: "qualification_required", mechanism: "Mutual certificate authentication", existingSeam: "No qualified mTLS transport established by this catalog", nextGate: "Qualify endpoint identity, trust roots, issuance, rotation, expiry and revocation in a disposable environment." },
] as const satisfies readonly ConnectorDeclaration[];
export type ConnectorCatalogEntry = ConnectorDeclaration & Readonly<{ connectionState: "unknown"; authorityEffect: "none" }>;
/** A declaration cannot establish a connection or authorize invocation. */
export function projectConnectorCatalog(): readonly ConnectorCatalogEntry[] {
  return CONNECTOR_CATALOG.map(entry => Object.freeze({ ...entry, connectionState: "unknown", authorityEffect: "none" }));
}
