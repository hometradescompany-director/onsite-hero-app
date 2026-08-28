/**
 * Integration configuration surface. Reads env inside functions only, and
 * never returns or logs a secret value — only whether one is configured.
 */

export interface IntegrationConfigState {
  endpointConfigured: boolean;
  endpointHost: string | null;
  endpointVariable: "HOMEFLOW_WEBHOOK_URL" | "HOMEFLOW_ALERT_WEBHOOK_URL" | null;
  inboundSecretConfigured: boolean;
  outboundSecretConfigured: boolean;
  replayToleranceSeconds: number;
  tenantRegistryConfigured: boolean;
}

/**
 * HOMEFLOW_WEBHOOK_URL is the unambiguous name. HOMEFLOW_ALERT_WEBHOOK_URL is
 * still honoured as a fallback so existing configuration keeps working.
 */
export function readOutboundEndpoint(): { url: string | null; variable: IntegrationConfigState["endpointVariable"] } {
  const preferred = process.env["HOMEFLOW_WEBHOOK_URL"];
  if (preferred) return { url: preferred, variable: "HOMEFLOW_WEBHOOK_URL" };
  const legacy = process.env["HOMEFLOW_ALERT_WEBHOOK_URL"];
  if (legacy) return { url: legacy, variable: "HOMEFLOW_ALERT_WEBHOOK_URL" };
  return { url: null, variable: null };
}

export function readInboundSecret(): string | undefined {
  return process.env["HOMEFLOW_TO_ATLAS_WEBHOOK_SECRET"] || undefined;
}

export function readOutboundSecret(): string | undefined {
  return process.env["ATLAS_TO_HOMEFLOW_WEBHOOK_SECRET"] || undefined;
}

export function readTenantRegistryRaw(): string | undefined {
  return process.env["HOMEFLOW_TENANT_REGISTRY"] || undefined;
}

export function readReplayToleranceSeconds(): number {
  const raw = Number(process.env["HOMEFLOW_WEBHOOK_TOLERANCE_SECONDS"]);
  return Number.isFinite(raw) && raw > 0 ? raw : 300;
}

export function readConfigState(): IntegrationConfigState {
  const endpoint = readOutboundEndpoint();
  let host: string | null = null;
  if (endpoint.url) {
    try {
      host = new URL(endpoint.url).host;
    } catch {
      host = null;
    }
  }
  return {
    endpointConfigured: Boolean(endpoint.url),
    endpointHost: host,
    endpointVariable: endpoint.variable,
    inboundSecretConfigured: Boolean(readInboundSecret()),
    outboundSecretConfigured: Boolean(readOutboundSecret()),
    replayToleranceSeconds: readReplayToleranceSeconds(),
    tenantRegistryConfigured: Boolean(readTenantRegistryRaw()),
  };
}
