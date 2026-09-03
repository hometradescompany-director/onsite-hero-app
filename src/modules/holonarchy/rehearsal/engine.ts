// Migration rehearsal engine. Pure and deterministic.
//
// Reads the existing reconciliation snapshot and the existing Saint Nick source
// registry. Reads no database. Writes nothing. Emits nothing. Deleting the
// returned object leaves every canonical graph and the ledger unchanged.

import { CAPABILITIES } from "../capabilities";
import { CONTRADICTIONS } from "../contradictions";
import { HOLONS } from "../holons";
import { LEDGER } from "../ledger";
import { MIGRATION } from "../migration";
import { RELATIONSHIPS } from "../relationships";
import { SERVICES } from "../services";
import type { Capability, HolonRecord, MigrationItem, Relationship, ServiceExpression, ReconciliationClaim, ContradictionEntry } from "../types";

import { buildFixtureCoverage } from "./fixtures";
import { evaluateHardStops, PRODUCT_BOUNDARIES } from "./hard-stops";
import { buildOrdering } from "./ordering";
import { detectOrphans } from "./orphans";
import {
  PROPOSED_LABEL,
  REHEARSAL_NAME,
  REHEARSAL_VERSION,
  type HardStopFinding,
  type OwnershipProjection,
  type RehearsalOutcome,
  type RehearsalReceipt,
  type RehearsalRun,
  type SupersessionCheck,
  type TypedAbsenceNote,
} from "./types";

export interface RehearsalInput {
  /** Deterministic clock. The same instant always yields the same run. */
  rehearsedAt: string;
  migration?: readonly MigrationItem[];
  holons?: readonly HolonRecord[];
  capabilities?: readonly Capability[];
  services?: readonly ServiceExpression[];
  relationships?: readonly Relationship[];
  claims?: readonly ReconciliationClaim[];
  contradictions?: readonly ContradictionEntry[];
}

const NO_CHANGE_KINDS = new Set(["KEEP", "DEFER", "DO_NOT_TOUCH"]);

function runIdFor(at: string): string {
  return `rehearsal.${REHEARSAL_VERSION}.${at.replace(/[^0-9]/g, "")}`;
}

function worstOutcome(findings: HardStopFinding[], item: MigrationItem): RehearsalOutcome {
  if (findings.some((f) => f.disposition === "reject")) return "rejected_with_reason";
  // An explicit DEFER decision outranks an unresolved absence: the item has
  // already been decided, and the absence is part of why.
  if (item.classification === "DEFER") return "deferred";
  if (findings.some((f) => f.disposition === "unresolved")) return "unresolved";
  if (findings.some((f) => f.disposition === "defer")) return "deferred";
  if (item.classification === "DO_NOT_TOUCH") {
    return "rejected_with_reason";
  }
  return "safe_for_later_review";
}

function supersessionChecks(item: MigrationItem, claims: readonly ReconciliationClaim[], findings: HardStopFinding[]): SupersessionCheck[] {
  const violated = findings.some((f) => f.code === "MUST_NOT_BE_SUPERSEDED_VIOLATED");
  return claims
    .filter((c) => c.subjects.some((s) => item.subjects.includes(s)) && c.mustNotBeSupersededBy.length > 0)
    .map((c) => ({
      claimId: c.id,
      protectedAgainst: c.mustNotBeSupersededBy.join(" "),
      held: !violated,
      note: violated
        ? "The rehearsal detected wording that would supersede a protected claim; the item fails closed."
        : "No superseding effect detected in the rehearsed item.",
    }));
}

function typedAbsencesFor(item: MigrationItem): TypedAbsenceNote[] {
  const notes: TypedAbsenceNote[] = [];
  if (item.truthOwnerBefore.kind === "unknown") {
    notes.push({
      subject: `${item.id}.truthOwnerBefore`,
      absence: item.truthOwnerBefore.absence,
      statement: item.truthOwnerBefore.question ?? "Current truth owner is not declared.",
    });
  }
  if (item.truthOwnerAfter.kind === "unknown") {
    notes.push({
      subject: `${item.id}.truthOwnerAfter`,
      absence: item.truthOwnerAfter.absence,
      statement: item.truthOwnerAfter.question ?? "Proposed truth owner is not declared.",
    });
  }
  return notes;
}

function projectionFor(
  item: MigrationItem,
  side: "before" | "after",
  input: Required<Pick<RehearsalInput, "capabilities" | "services" | "relationships" | "contradictions">>,
): OwnershipProjection {
  const caps = input.capabilities.filter((c) =>
    item.subjects.some((s) => c.ownerHolon.kind === "known" && c.ownerHolon.value === s),
  );
  const svcs = input.services.filter((s) => item.subjects.includes(s.truthOwner) || item.subjects.includes(s.providerHolon));
  const edges = input.relationships.filter((r) => item.subjects.includes(r.from) || item.subjects.includes(r.to));

  return {
    ...(side === "after" ? { label: PROPOSED_LABEL } : {}),
    truthOwner: side === "before" ? item.truthOwnerBefore : item.truthOwnerAfter,
    identityContinuity: item.subjects,
    capabilityOwnership: caps.map((c) => ({ capabilityId: c.id, owner: c.ownerHolon })),
    serviceEmbodiments: svcs.map((s) => ({ serviceId: s.id, capabilityRef: s.capabilityRef, truthOwner: s.truthOwner })),
    relationshipEdges: edges.map((e) => e.id),
    permissionEnvelopes: edges.map((e) => `${e.id}: authority ${e.authorityGrant.kind}`),
    contradictionCount: input.contradictions.filter((c) => c.subjects.some((s) => item.subjects.includes(s))).length,
    unresolvedEvidence: item.unresolvedQuestions,
    orphanCount: caps.filter((c) => c.ownerHolon.kind === "unknown").length,
    affectedProductBoundaries: item.subjects.filter((s) => PRODUCT_BOUNDARIES.has(s)),
  };
}

function validationMethod(item: MigrationItem, outcome: RehearsalOutcome): string {
  if (outcome !== "safe_for_later_review") {
    return "Not applicable: the item did not reach safe_for_later_review, so no validation was designed.";
  }
  if (NO_CHANGE_KINDS.has(item.classification)) {
    return "Re-run the reconciliation invariant suite and confirm the graph is byte-identical.";
  }
  return "Re-run the reconciliation invariant suite plus the affected contract conformance tests, and confirm the declared truth owner is unchanged.";
}

function observableBenefit(item: MigrationItem, outcome: RehearsalOutcome): string {
  if (outcome === "rejected_with_reason") return "No benefit is claimed; the item is refused in this pass.";
  if (outcome === "unresolved") return "Benefit cannot be stated while canonical ownership is a typed absence.";
  if (outcome === "deferred") return "Benefit deferred with the item.";
  return item.why;
}

export function rehearseMigration(input: RehearsalInput): RehearsalRun {
  const migration = input.migration ?? MIGRATION;
  const claims = input.claims ?? LEDGER;
  const contradictions = input.contradictions ?? CONTRADICTIONS;
  const capabilities = input.capabilities ?? CAPABILITIES;
  const services = input.services ?? SERVICES;
  const relationships = input.relationships ?? RELATIONSHIPS;
  const holons = input.holons ?? HOLONS;
  const rehearsalRunId = runIdFor(input.rehearsedAt);

  const projectionInput = { capabilities, services, relationships, contradictions };

  const receipts: RehearsalReceipt[] = migration.map((item) => {
    const findings = evaluateHardStops(item);
    const outcome = worstOutcome(findings, item);
    const relatedClaims = claims.filter((c) => c.subjects.some((s) => item.subjects.includes(s)));
    const before = projectionFor(item, "before", projectionInput);
    const after = projectionFor(item, "after", projectionInput);

    const expectedTransformations =
      NO_CHANGE_KINDS.has(item.classification)
        ? ["No transformation proposed."]
        : [
            item.whatChanges,
            `Backwards compatibility: ${item.backwardsCompatibility}`,
            "Hypothetical only — nothing in this receipt has been applied.",
          ];

    return {
      receiptId: `receipt.${item.id}`,
      migrationItemId: item.id,
      rehearsalRunId,
      classification: item.classification,
      currentTruthOwner: item.truthOwnerBefore,
      proposedTruthOwner: item.truthOwnerAfter,
      affectedIdentities: item.subjects,
      affectedCapabilities: before.capabilityOwnership.map((c) => c.capabilityId),
      affectedRelationships: before.relationshipEdges,
      evidenceFor: item.evidence,
      evidenceAgainst: relatedClaims.flatMap((c) => c.evidenceAgainst),
      provenanceRefs: item.evidence.map((e) => e.source),
      contradictionsEncountered: contradictions
        .filter((c) => c.subjects.some((s) => item.subjects.includes(s)))
        .map((c) => c.id),
      typedAbsences: typedAbsencesFor(item),
      mustNotBeSupersededByChecks: supersessionChecks(item, relatedClaims, findings),
      authorityBefore: "inspection_only",
      authorityAfter: "inspection_only",
      expectedTransformations,
      validationMethod: validationMethod(item, outcome),
      rollbackMethod: item.rollbackStrategy,
      observableBenefit: observableBenefit(item, outcome),
      runtimeRisk: item.runtimeRisk,
      outcome,
      withheldReasons: findings,
      projections: { before, after, expectedTransformations },
      createdAt: input.rehearsedAt,
    };
  });

  const outcomeCounts: Record<RehearsalOutcome, number> = {
    safe_for_later_review: 0,
    deferred: 0,
    rejected_with_reason: 0,
    unresolved: 0,
  };
  for (const r of receipts) outcomeCounts[r.outcome] += 1;

  const ordering = buildOrdering([...migration]);

  return {
    name: REHEARSAL_NAME,
    version: REHEARSAL_VERSION,
    rehearsalRunId,
    rehearsedAt: input.rehearsedAt,
    inputs: [
      "src/modules/holonarchy/migration.ts",
      "src/modules/holonarchy/ledger.ts",
      "src/modules/holonarchy/contradictions.ts",
      "src/modules/holonarchy/capabilities.ts",
      "src/modules/holonarchy/services.ts",
      "src/modules/holonarchy/relationships.ts",
      "src/modules/holonarchy/holons.ts",
      "src/modules/saint-nick/lib/source-registry.ts",
    ],
    receipts,
    outcomeCounts,
    fixtureCoverage: buildFixtureCoverage(),
    ordering,
    orphans: detectOrphans(),
    typedAbsences: [
      ...receipts.flatMap((r) => r.typedAbsences),
      ...buildFixtureCoverage()
        .entries.map((e) => e.typedAbsence)
        .filter((x): x is TypedAbsenceNote => x !== null),
      ...holons
        .filter((h) => h.truth.canonicalTruthOwner.kind === "unknown")
        .map((h) => ({
          subject: h.id,
          absence: h.truth.canonicalTruthOwner.kind === "unknown" ? h.truth.canonicalTruthOwner.absence : "status-unknown",
          statement: `Holon "${h.name}" has no declared canonical truth owner.`,
        }) as TypedAbsenceNote),
    ],
    rollbackReadiness: migration.map((m) => ({
      migrationItemId: m.id,
      reversible:
        NO_CHANGE_KINDS.has(m.classification) ||
        (m.rollbackStrategy.trim().length > 0 && !/not applicable/i.test(m.rollbackStrategy)),
      method: m.rollbackStrategy,
    })),
    implementationAuthority: "inspection_only",
    emits: [],
  };
}
