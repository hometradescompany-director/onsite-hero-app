// Council/v0 — Metropolis projection.
//
// A skyline, not a throne. This is a pure topology projection over existing
// ownership boundaries. It stores nothing, grants nothing and invokes nothing.
export const COUNCIL_METROPOLIS_CONTRACT = "CouncilMetropolisProjection/v1" as const;

export type MetropolisAuthorityStanding =
  | "constitutional_orchestration"
  | "product_local"
  | "advisory_only";

export interface MetropolisOrgan {
  readonly id: "atlas" | "swarm-home-hub" | "diamond-security-suite" | "council-v0";
  readonly owns: readonly string[];
  readonly knows: readonly string[];
  readonly emits: readonly string[];
  readonly relationships: readonly string[];
  readonly authority: MetropolisAuthorityStanding;
  readonly canonicalTruthOwner: "atlas" | "product";
}

export const METROPOLIS_ORGANS: readonly MetropolisOrgan[] = [
  {
    id: "atlas",
    owns: ["global identity references", "gateway capability grants", "canonical event custody", "relationships", "evidence", "stewardship"],
    knows: ["opaque product references", "attributable events and receipts"],
    emits: ["gateway request receipts", "authority decisions", "canonical event observations"],
    relationships: ["gateway client -> capability", "external identity -> Atlas identity", "product -> federation declaration"],
    authority: "constitutional_orchestration",
    canonicalTruthOwner: "atlas",
  },
  {
    id: "swarm-home-hub",
    owns: ["residence lifecycle", "habitat capacity", "rest and readiness state", "ready handoff capsules"],
    knows: ["opaque Atlas identity refs", "Atlas authority decisions", "local habitat policy"],
    emits: ["swarm.residence.* events", "ready handoff capsules"],
    relationships: ["agent -> residence", "residence -> habitat", "residence transition -> evidence"],
    authority: "product_local",
    canonicalTruthOwner: "product",
  },
  {
    id: "diamond-security-suite",
    owns: ["defensive operation catalogue", "local target authorisation", "execution records", "findings", "receipts", "remediation verification"],
    knows: ["opaque Atlas handoff refs", "locally registered target scope", "catalogued operations"],
    emits: ["findings", "refusals", "replayable receipts"],
    relationships: ["handoff -> local target review", "execution -> authorisation", "finding -> evidence"],
    authority: "product_local",
    canonicalTruthOwner: "product",
  },
  {
    id: "council-v0",
    owns: ["bounded advisory transcript and topology projection"],
    knows: ["declared federation standing", "evidence-backed topology", "typed absences"],
    emits: ["opinions and proposal artifacts only"],
    relationships: ["seat -> provider binding", "seat -> optional residence", "projection -> federation declaration"],
    authority: "advisory_only",
    canonicalTruthOwner: "atlas",
  },
] as const;

export const METROPOLIS_INVARIANTS: readonly string[] = [
  "The Council sees the metropolis; it does not govern product truth by being above it in the projection.",
  "Connection is a channel, never an authority grant.",
  "Swarm Home Hub owns operational residence/readiness; Atlas Model Commons remains a descriptive topology projection.",
  "Diamond retains the final local execution gate; an Atlas handoff can never manufacture an accepted Diamond target.",
  "Cross-boundary identities are opaque and pseudonymous.",
  "No repository shares mutable storage with another repository.",
  "Every state-changing product remains independently testable and independently versioned.",
] as const;

export interface MetropolisViolation {
  readonly code: "DUPLICATE_ORGAN" | "COUNCIL_AUTHORITY" | "PRODUCT_TRUTH_DRIFT";
  readonly organId: string;
  readonly detail: string;
}

export function metropolisViolations(
  organs: readonly MetropolisOrgan[] = METROPOLIS_ORGANS,
): MetropolisViolation[] {
  const out: MetropolisViolation[] = [];
  const seen = new Set<string>();

  for (const organ of organs) {
    if (seen.has(organ.id)) {
      out.push({ code: "DUPLICATE_ORGAN", organId: organ.id, detail: "Organ identity declared twice." });
    }
    seen.add(organ.id);

    if (organ.id === "council-v0" && organ.authority !== "advisory_only") {
      out.push({ code: "COUNCIL_AUTHORITY", organId: organ.id, detail: "Council may never acquire runtime authority from topology." });
    }
    if (
      (organ.id === "swarm-home-hub" || organ.id === "diamond-security-suite") &&
      organ.canonicalTruthOwner !== "product"
    ) {
      out.push({ code: "PRODUCT_TRUTH_DRIFT", organId: organ.id, detail: "Standalone product truth must remain product-owned." });
    }
  }
  return out;
}
