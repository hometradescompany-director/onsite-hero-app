// Atlas Cloud — connectivity assessment. Pure logic, no I/O, no secret values.
//
// Answers, for every declared integration: is its configuration present, may a
// cheap probe even be attempted, and what exactly is still blocking it. Names
// only — a value never enters this module.

import { CLOUD_INTEGRATIONS } from "./manifest";
import type { CloudIntegrationDefinition, CloudServiceKey } from "./types";

export type CredentialPresence = "complete" | "partial" | "absent";

export type ProbeEligibility =
  | "callable"                // required configuration present; a probe may run
  | "configuration_only"      // no runtime call exists (Cloud Run, Maps gateway)
  | "blocked_missing_config"; // fail-closed: do not call the provider

export interface IntegrationConnectivity {
  serviceKey: CloudServiceKey;
  name: string;
  credentialPresence: CredentialPresence;
  /** Names only, never values. */
  presentEnv: string[];
  missingEnv: string[];
  probe: ProbeEligibility;
  /** Exact, actionable blockers. Manual Console work is stated verbatim. */
  blockers: string[];
  manualConsoleSteps: string[];
}

/** Integrations with no runtime API of their own in this pass. */
const CONFIGURATION_ONLY: readonly CloudServiceKey[] = ["cloud_run", "google_maps"];

function presence(def: CloudIntegrationDefinition, env: Record<string, boolean>): {
  presentEnv: string[];
  missingEnv: string[];
  credentialPresence: CredentialPresence;
} {
  const gateway = def.gatewayEnvVars ?? [];
  const gatewaySatisfied = gateway.length > 0 && gateway.every((n) => env[n]);
  if (gatewaySatisfied) {
    return { presentEnv: [...gateway], missingEnv: [], credentialPresence: "complete" };
  }
  const presentEnv = def.requiredEnvVars.filter((n) => env[n]);
  const missingEnv = def.requiredEnvVars.filter((n) => !env[n]);
  const credentialPresence: CredentialPresence =
    missingEnv.length === 0 ? "complete" : presentEnv.length === 0 ? "absent" : "partial";
  return { presentEnv, missingEnv, credentialPresence };
}

export function assessIntegrationConnectivity(
  def: CloudIntegrationDefinition,
  env: Record<string, boolean>,
): IntegrationConnectivity {
  const { presentEnv, missingEnv, credentialPresence } = presence(def, env);
  const configurationOnly = CONFIGURATION_ONLY.includes(def.key);
  const probe: ProbeEligibility =
    credentialPresence !== "complete"
      ? "blocked_missing_config"
      : configurationOnly
        ? "configuration_only"
        : "callable";

  const blockers: string[] = [];
  for (const name of missingEnv) blockers.push(`missing configuration: ${name}`);
  if (configurationOnly && credentialPresence === "complete") {
    blockers.push(
      def.key === "cloud_run"
        ? "configured but undeployed — deployment is a human act and is not performed by Atlas"
        : "verified by configuration presence; server-side calls stay on the connector gateway",
    );
  }
  return {
    serviceKey: def.key,
    name: def.name,
    credentialPresence,
    presentEnv,
    missingEnv,
    probe,
    blockers,
    manualConsoleSteps: credentialPresence === "complete" ? [] : [...def.manualConsoleSteps],
  };
}

export function assessConnectivity(
  env: Record<string, boolean>,
  defs: readonly CloudIntegrationDefinition[] = CLOUD_INTEGRATIONS,
): IntegrationConnectivity[] {
  return defs.map((d) => assessIntegrationConnectivity(d, env));
}

export interface ConnectivitySummary {
  total: number;
  callable: number;
  configurationOnly: number;
  blocked: number;
  /** Deduplicated, ordered list of every missing configuration name. */
  missingConfiguration: string[];
}

export function summariseConnectivity(items: readonly IntegrationConnectivity[]): ConnectivitySummary {
  const missing = new Set<string>();
  for (const i of items) for (const n of i.missingEnv) missing.add(n);
  return {
    total: items.length,
    callable: items.filter((i) => i.probe === "callable").length,
    configurationOnly: items.filter((i) => i.probe === "configuration_only").length,
    blocked: items.filter((i) => i.probe === "blocked_missing_config").length,
    missingConfiguration: [...missing].sort(),
  };
}
