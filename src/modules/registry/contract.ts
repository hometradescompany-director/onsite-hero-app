// Universal Registry Framework — contract scoring helpers.
import type { DutyScore, RegistryContract, RegistryDefinition } from "./types";

export const DUTY_KEYS = [
  "identity", "history", "provenance", "relationships", "emits", "subscribes", "audit",
] as const;
export type DutyKey = (typeof DUTY_KEYS)[number];

function hasContent(v: unknown): boolean {
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "string") return v.trim().length > 0;
  return false;
}

export function scoreDuty(c: RegistryContract, key: DutyKey): DutyScore {
  const v = c[key];
  if (!hasContent(v)) return "red";
  if (typeof v === "string" && /^(planned|todo|n\/a|tbd)$/i.test(v.trim())) return "amber";
  return "green";
}

export function scoreContract(c: RegistryContract): Record<DutyKey, DutyScore> {
  return Object.fromEntries(DUTY_KEYS.map((k) => [k, scoreDuty(c, k)])) as Record<DutyKey, DutyScore>;
}

export function complianceRatio(def: RegistryDefinition): { green: number; total: number } {
  const scores = scoreContract(def.duties);
  const green = Object.values(scores).filter((s) => s === "green").length;
  return { green, total: DUTY_KEYS.length };
}
