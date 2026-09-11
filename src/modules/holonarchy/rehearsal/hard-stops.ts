// Hard-stop evaluation. Pure, deterministic, fail-closed.
//
// Every condition below either defers, rejects or marks a migration item
// unresolved. None of them can allow execution: no code path in this module
// returns permission.

import type { MigrationItem } from "../types";
import { SEED_REGISTER } from "../seeds/register";
import { requiresSeedGuard } from "../seeds/types";

import { resolveContext, type RehearsalContext } from "./context";
import type { HardStopFinding } from "./types";

/**
 * Literals that must stay guarded, DERIVED from seed records whose PRESENT
 * standing is independently `deferred`, or is `unresolved_but_guarded` while
 * independent standing evidence is absent. Nothing here is hand-maintained: a historical record
 * saying something used to be deferred cannot make the current guard block it,
 * and a bounded implementation with a human receipt is not blocked merely
 * because its ancestor seed was once deferred.
 *
 * Naming a literal here is not activating it.
 */
export function derivedDeferredSeedLiterals(
  register: readonly { standing: string; aliases: string[] }[] = SEED_REGISTER,
): Set<string> {
  const literals = new Set<string>();
  for (const seed of register) {
    if (!requiresSeedGuard(seed)) continue;
    for (const alias of seed.aliases) literals.add(alias);
  }
  // A literal claimed by any non-deferred seed record may never be guarded.
  for (const seed of register) {
    if (requiresSeedGuard(seed)) continue;
    for (const alias of seed.aliases) literals.delete(alias);
  }
  return literals;
}

/** Compatibility export. Contents are derived, never hand-edited. */
export const DEFERRED_SEEDS: ReadonlySet<string> = derivedDeferredSeedLiterals();


/** Subjects whose bounded product identity may not be collapsed into Atlas. */
export const PRODUCT_BOUNDARIES = new Set([
  "htc",
  "homeflow",
  "alice-chess",
  "world-weaver",
  "founders-compass",
]);

const AUTHORITY_WORDS = /\b(grant|granting|authorise|authorize|permission|privilege)\b/i;
const AGENCY_WORDS = /\b(autonomous|agentic|advisory|act on behalf)\b/i;
const PII_WORDS = /\b(email address|phone number|full name|home address|personal information)\b/i;
const SCHEMA_WORDS = /\b(create table|alter table|migration file|schema change|new column)\b/i;
const REMOVAL_KINDS = new Set(["MERGE", "RENAME", "REMOVE_IMPLEMENTATION_ONLY", "EXTRACT", "DEMOTE_TO_PROJECTION"]);
const NO_CHANGE_KINDS = new Set(["KEEP", "DEFER", "DO_NOT_TOUCH"]);

function text(item: MigrationItem): string {
  return [item.whatChanges, item.why, item.backwardsCompatibility, item.rollbackStrategy].join(" \n");
}

export function evaluateHardStops(
  item: MigrationItem,
  ctx: RehearsalContext = resolveContext(),
): HardStopFinding[] {
  const findings: HardStopFinding[] = [];
  const body = text(item);
  const before = item.truthOwnerBefore;
  const after = item.truthOwnerAfter;

  // 1. Duplicated truth ownership.
  if (before.kind === "known" && after.kind === "known" && before.value !== after.value) {
    findings.push({
      code: "TRUTH_OWNERSHIP_DUPLICATED",
      disposition: "reject",
      reason: `Truth ownership would move from "${before.value}" to "${after.value}" with no transfer contract in evidence. A rehearsal may not relocate canonical ownership.`,
      evidence: [item.id],
    });
  }

  // 2. Canonical ownership cannot be established.
  if (before.kind === "unknown" || after.kind === "unknown") {
    findings.push({
      code: "CANONICAL_OWNERSHIP_UNESTABLISHED",
      disposition: "unresolved",
      reason:
        "At least one side of truth ownership is a typed absence. Ownership must be declared before the item can be reviewed for implementation.",
      evidence: [
        before.kind === "unknown" ? `before:${before.absence}` : `before:${before.value}`,
        after.kind === "unknown" ? `after:${after.absence}` : `after:${after.value}`,
      ],
    });
  }

  // 3. Provenance missing or lost.
  if (item.evidence.length === 0) {
    findings.push({
      code: "PROVENANCE_MISSING_OR_LOST",
      disposition: "reject",
      reason: "The migration item carries no evidence reference. An unsupported proposal cannot be marked safe for later review.",
      evidence: [],
    });
  }

  // 4. Contradictory provenance touching the same subjects.
  const provenanceContradictions = ctx.contradictions.filter(
    (c) =>
      (c.kind === "CONTRADICTORY_PROVENANCE" || c.kind === "PROVENANCE_MISSING") &&
      c.subjects.some((s) => item.subjects.includes(s)),
  );
  if (provenanceContradictions.length > 0) {
    findings.push({
      code: "PROVENANCE_CONTRADICTORY",
      disposition: "defer",
      reason: "An open provenance contradiction covers a subject of this item.",
      evidence: provenanceContradictions.map((c) => c.id),
    });
  }

  // 5. mustNotBeSupersededBy protections.
  for (const claim of ctx.claims) {
    if (!claim.subjects.some((s) => item.subjects.includes(s))) continue;
    if (claim.mustNotBeSupersededBy.length === 0) continue;
    const wouldSupersede =
      REMOVAL_KINDS.has(item.classification) && /supersede|replace|retire|absorb/i.test(body);
    if (wouldSupersede) {
      findings.push({
        code: "MUST_NOT_BE_SUPERSEDED_VIOLATED",
        disposition: "reject",
        reason: `Claim ${claim.id} protects against: ${claim.mustNotBeSupersededBy.join(" ")}`,
        evidence: [claim.id],
      });
    }
  }

  // 6. A1-A1 preservation.
  if (item.subjects.includes("a1-a1") && !NO_CHANGE_KINDS.has(item.classification)) {
    findings.push({
      code: "A1A1_WOULD_BE_LOST",
      disposition: "reject",
      reason:
        "A1-A1 remains an active, unresolved, perspective-dependent agent class. It may not be removed, absorbed or silently renamed by a migration.",
      evidence: ["mem/doctrine/a1-a1-perspective-lock.md"],
    });
  }

  // 7. Calibration identities gaining authority.
  if (/professional identit|calibration identit|187/i.test(body) && AGENCY_WORDS.test(body)) {
    findings.push({
      code: "CALIBRATION_IDENTITY_WOULD_GAIN_AUTHORITY",
      disposition: "reject",
      reason: "The 187 professional identities are calibration/reference identities and may not gain advisory, autonomous or agentic capability.",
      evidence: ["src/modules/holons/taxonomy.ts"],
    });
  }

  // 8. Product boundary collapse.
  if (
    item.classification === "MERGE" &&
    item.subjects.includes("atlas") &&
    item.subjects.some((s) => PRODUCT_BOUNDARIES.has(s))
  ) {
    findings.push({
      code: "PRODUCT_BOUNDARY_WOULD_COLLAPSE",
      disposition: "reject",
      reason: "Merging a bounded product identity into Atlas would make the orchestration layer the product layer it excludes.",
      evidence: item.subjects,
    });
  }

  // 9. Projection becoming a truth owner.
  if (
    item.architecturalLayerAffected === "projection" &&
    before.kind === "known" &&
    after.kind === "known" &&
    before.value !== after.value
  ) {
    findings.push({
      code: "PROJECTION_WOULD_BECOME_TRUTH_OWNER",
      disposition: "reject",
      reason: "A projection-layer change may not alter canonical truth ownership.",
      evidence: [item.id],
    });
  }

  // 10. Relationship read as permission.
  if (AUTHORITY_WORDS.test(body) && /relationship|edge|connection|federat/i.test(body) && !/never|not/i.test(body)) {
    findings.push({
      code: "RELATIONSHIP_INTERPRETED_AS_PERMISSION",
      disposition: "reject",
      reason: "The item's text derives an authority from the existence of a connection.",
      evidence: [item.id],
    });
  }

  // 11. Deferred seed activation.
  if (item.subjects.some((s) => DEFERRED_SEEDS.has(s)) && !NO_CHANGE_KINDS.has(item.classification)) {
    findings.push({
      code: "DEFERRED_SEED_WOULD_ACTIVATE",
      disposition: "defer",
      reason: "A deferred seed would acquire runtime behaviour. Recording a seed is not authorisation to implement it.",
      evidence: item.subjects.filter((s) => DEFERRED_SEEDS.has(s)),
    });
  }

  // 12. Rollback absent or untestable.
  const rollback = item.rollbackStrategy.trim();
  if (!NO_CHANGE_KINDS.has(item.classification) && (rollback.length === 0 || /not applicable/i.test(rollback))) {
    findings.push({
      code: "ROLLBACK_ABSENT_OR_UNTESTABLE",
      disposition: "defer",
      reason: "A changing item must state a rollback that can be exercised.",
      evidence: [rollback || "(empty)"],
    });
  }

  // 13. Validation cannot observe the benefit.
  if (!NO_CHANGE_KINDS.has(item.classification) && item.evidence.every((e) => e.confidence === "inferred")) {
    findings.push({
      code: "VALIDATION_CANNOT_OBSERVE_BENEFIT",
      disposition: "defer",
      reason: "All supporting evidence is inferred; no observation could confirm the claimed benefit.",
      evidence: item.evidence.map((e) => e.id),
    });
  }

  // 14. PII crossing a boundary.
  if (PII_WORDS.test(body)) {
    findings.push({
      code: "PII_WOULD_CROSS_BOUNDARY",
      disposition: "reject",
      reason: "Cross-boundary data must carry opaque pseudonymous references, never personal information.",
      evidence: [item.id],
    });
  }

  // 15. Orphaning.
  if (item.classification === "REMOVE_IMPLEMENTATION_ONLY") {
    findings.push({
      code: "WOULD_ORPHAN_AN_ARTEFACT",
      disposition: "defer",
      reason: "Removal items must first prove no event, contract, module or table is left without a consumer.",
      evidence: [item.id],
    });
  }

  // 16. Unapproved schema change.
  if (SCHEMA_WORDS.test(body)) {
    findings.push({
      code: "UNAPPROVED_SCHEMA_CHANGE_REQUIRED",
      disposition: "reject",
      reason: "The item requires a production schema change that this pass cannot approve.",
      evidence: [item.id],
    });
  }

  return findings;
}
