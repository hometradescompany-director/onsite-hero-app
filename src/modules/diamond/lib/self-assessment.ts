// Diamond — Atlas self-assessment.
//
// Atlas is the one target Diamond may treat as self-owned without a human
// typing a hostname: the deployment surface Atlas is being served from. The
// attestation is still explicit, still expires, and is still bound to the
// operator who ran it.

import { executeRun, type Fetcher } from "./executor";
import { PASSIVE_BASELINE } from "./probes";
import { clampEnvelope } from "./envelope";
import { reportedSeverity, clampConfidence } from "./findings";
import { PROBE_BY_ID } from "./probes";
import type { DiamondActors, DiamondTarget, FindingSeverity, ProbeResult } from "../types";

export const ATLAS_SELF_TARGET_LABEL = "Atlas deployment surface (self)";

/** A bounded self-target for exactly one origin. */
export function buildSelfTarget(origin: string, operatorUserId: string, hours = 2): DiamondTarget {
  const host = new URL(origin).hostname;
  const now = new Date();
  return {
    id: `self:${host}`,
    label: `${ATLAS_SELF_TARGET_LABEL} — ${host}`,
    enabled: true,
    scope: { includeHosts: [host], excludeHosts: [], includePaths: ["/"], excludePaths: [] },
    attestation: {
      basis: "self_owned",
      statement: `Atlas self-assessment of its own deployment surface at ${host}, run before publication.`,
      attestedByUserId: operatorUserId,
      attestedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + hours * 3_600_000).toISOString(),
    },
  };
}

export interface PrePublicationVerdict {
  origin: string;
  results: ProbeResult[];
  blockers: { probeId: string; severity: FindingSeverity; observation: string; remediation: string }[];
  advisories: { probeId: string; severity: FindingSeverity; observation: string; remediation: string }[];
  refusals: string[];
  /** READY when no blocker-grade finding stands. */
  readiness: "ready_to_publish" | "blocked";
  reason: string;
}

/**
 * Pre-publication assessment. Passive tier only, so it needs attestation and
 * nothing else — and it can still be stopped by the emergency switch.
 */
export async function assessDeploymentSurface(
  input: { origin: string; actors: DiamondActors; emergencyStop?: boolean },
  fetcher?: Fetcher,
): Promise<PrePublicationVerdict> {
  const target = buildSelfTarget(input.origin, input.actors.operatorUserId);
  const executed = await executeRun(
    {
      target,
      actors: input.actors,
      origin: new URL(input.origin).origin,
      probeIds: PASSIVE_BASELINE.slice(),
      envelope: clampEnvelope(undefined),
      emergencyStop: Boolean(input.emergencyStop),
    },
    fetcher,
  );

  const blockers: PrePublicationVerdict["blockers"] = [];
  const advisories: PrePublicationVerdict["advisories"] = [];
  for (const r of executed.results) {
    if (r.outcome !== "fail") continue;
    const probe = PROBE_BY_ID.get(r.probeId)!;
    const severity = reportedSeverity("suspected_vulnerability", probe.severityIfFailed);
    const entry = { probeId: r.probeId, severity, observation: r.observation, remediation: probe.remediation };
    // Only exposure of secrets or an unauthenticated private-data surface may
    // block publication. Missing hardening headers are advisories.
    if (probe.severityIfFailed === "critical" || probe.severityIfFailed === "high") blockers.push(entry);
    else advisories.push(entry);
  }

  const readiness = blockers.length === 0 ? "ready_to_publish" : "blocked";
  return {
    origin: new URL(input.origin).origin,
    results: executed.results,
    blockers,
    advisories,
    refusals: executed.refusals.map((r) => r.decision.reason),
    readiness,
    reason:
      readiness === "ready_to_publish"
        ? `No exposure-grade finding stands against ${new URL(input.origin).hostname}. ${advisories.length} hardening advisory(ies) recorded, at ≤ medium reported severity, each with a stated fix.`
        : `${blockers.length} exposure-grade finding(s) must be resolved before publication.`,
    // confidence discipline: nothing here is a confirmation
  };
}

export const SELF_ASSESSMENT_CONFIDENCE = clampConfidence("suspected_vulnerability", 0.65);
