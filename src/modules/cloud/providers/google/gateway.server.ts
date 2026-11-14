// Atlas Cloud — Lovable connector-gateway transport. SERVER ONLY.
//
// Some Google capabilities are reachable through an already-linked Lovable
// connector instead of a service-account key. This module is transport only:
// it holds no policy, mints nothing, and never returns a credential value.

const CONNECTION_ENV: Record<string, string> = {
  bigquery: "BIGQUERY_API_KEY",
  google_drive: "GOOGLE_DRIVE_API_KEY",
  google_maps: "GOOGLE_MAPS_API_KEY",
  google_cloud_platform: "GOOGLE_CLOUD_PLATFORM_API_KEY",
};

const BASE = "https://connector-gateway.lovable.dev";

/** Names only — never values. */
export function gatewayEnvNames(connectorId: string): string[] {
  const connection = CONNECTION_ENV[connectorId];
  return connection ? ["LOVABLE_API_KEY", connection] : ["LOVABLE_API_KEY"];
}

export function gatewayAvailable(connectorId: string): boolean {
  return gatewayEnvNames(connectorId).every((n) => Boolean(process.env[n]));
}

export async function gatewayFetch(
  connectorId: string,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const connection = CONNECTION_ENV[connectorId];
  if (!connection) throw new Error(`No connector-gateway mapping for '${connectorId}'.`);
  const apiKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env[connection];
  if (!apiKey || !connectionKey) {
    throw new Error(`Connector gateway unavailable: missing ${gatewayEnvNames(connectorId).join(", ")}`);
  }
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${apiKey}`);
  headers.set("X-Connection-Api-Key", connectionKey);
  return fetch(`${BASE}/${connectorId}${path}`, { ...init, headers });
}
