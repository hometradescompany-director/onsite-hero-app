// Atlas — industry hub manifest. Data only.
import type { HubId, IndustryHub } from "./types";
import { HTC_HUB } from "./industries/htc";
import { HEALTHCARE_HUB } from "./industries/healthcare";
import { PROPERTY_STEWARDSHIP_HUB } from "./industries/property-stewardship";
import { ECOLOGY_HUB } from "./industries/ecology";

export const INDUSTRY_HUBS: IndustryHub[] = [
  HTC_HUB,
  ECOLOGY_HUB,
  HEALTHCARE_HUB,
  PROPERTY_STEWARDSHIP_HUB,
];

export function getHub(id: string): IndustryHub | undefined {
  return INDUSTRY_HUBS.find((h) => h.id === id);
}

export function getConsole(hubId: string, consoleId: string) {
  return getHub(hubId)?.consoles.find((c) => c.id === consoleId);
}

export function hubRegistry(hubId: string, kind: string) {
  return getHub(hubId)?.registries.find((r) => r.kind === kind);
}

/** Registry kinds declared by more than one hub — candidate shared contracts. */
export function sharedRegistryKinds(): string[] {
  const seen = new Map<string, number>();
  for (const hub of INDUSTRY_HUBS) {
    for (const r of hub.registries) seen.set(r.kind, (seen.get(r.kind) ?? 0) + 1);
  }
  return [...seen.entries()].filter(([, n]) => n > 1).map(([k]) => k);
}

export const DEFAULT_HUB_ID: HubId = "htc";
