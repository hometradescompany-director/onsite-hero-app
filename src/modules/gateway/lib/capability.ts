// Capability matching — pure, testable, deny-by-default.
import type { GatewayCapabilityRow, GatewayVerb, RefusalShape } from "../types";

export function capabilityLabel(verb: string, subjectKind: string): string {
  return `${verb}:${subjectKind}`;
}

export function isCapabilityActive(cap: GatewayCapabilityRow, now = new Date()): boolean {
  if (cap.revoked_at) return false;
  if (cap.expires_at && new Date(cap.expires_at).getTime() <= now.getTime()) return false;
  return true;
}

/**
 * A grant matches when the verb is exact and the subject kind is exact or `*`.
 * There is no implicit widening: `read` never implies `observe` or `propose`.
 */
export function matchCapability(
  caps: GatewayCapabilityRow[],
  verb: GatewayVerb,
  subjectKind: string,
  now = new Date(),
): GatewayCapabilityRow | null {
  const active = caps.filter((c) => isCapabilityActive(c, now) && c.verb === verb);
  return (
    active.find((c) => c.subject_kind === subjectKind) ??
    active.find((c) => c.subject_kind === "*") ??
    null
  );
}

export function refuseMissingCapability(verb: GatewayVerb, subjectKind: string): RefusalShape {
  return {
    reason: `no active capability for ${capabilityLabel(verb, subjectKind)}`,
    stage: "capability",
    missingCapability: capabilityLabel(verb, subjectKind),
  };
}

/**
 * Optional narrowing of an `observe:event` grant: when the grant's scope
 * carries `event_names`, the caller may write only those exact event names.
 * Grants without that key keep their existing behaviour. Narrowing only ever
 * removes permission; it can never widen a grant.
 */
export function eventNameAllowed(cap: GatewayCapabilityRow, eventName: string): boolean {
  const names = (cap.scope as Record<string, unknown> | null)?.["event_names"];
  if (names === undefined || names === null) return true;
  if (!Array.isArray(names)) return false;
  return names.some((n) => typeof n === "string" && n === eventName);
}

/**
 * Doctrine and autobiographical material never leave through the gate and can
 * never be rewritten through it. Structural exclusion, not late filtering.
 */
export const SEALED_SUBJECT_KINDS = [
  "doctrine",
  "constitution",
  "kernel",
  "autobiography",
  "steward_oath",
  "identity_coherence",
] as const;

export function isSealedSubject(subjectKind: string): boolean {
  const k = subjectKind.toLowerCase();
  return SEALED_SUBJECT_KINDS.some((s) => k === s || k.startsWith(`${s}.`) || k.startsWith(`${s}_`));
}

/** Proposal kinds no external caller may ever submit. */
export const PROHIBITED_PROPOSAL_KINDS = [
  "doctrine",
  "constitution",
  "kernel",
  "capability_grant",
  "permission",
  "role",
  "steward_standing",
] as const;

export function isProhibitedProposalKind(kind: string): boolean {
  const k = kind.toLowerCase();
  return PROHIBITED_PROPOSAL_KINDS.some((p) => k === p || k.startsWith(`${p}.`));
}

/** Simple, explainable risk read used to decide whether a human must look. */
export function assessProposalRisk(kind: string, payloadSize: number): "low" | "medium" | "high" {
  if (isProhibitedProposalKind(kind)) return "high";
  if (payloadSize > 8_000) return "high";
  if (kind.startsWith("observation") || kind.startsWith("note")) return "low";
  return "medium";
}
