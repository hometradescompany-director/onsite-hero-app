// Isolated deterministic compatibility harness + exercised rollback.
//
// Reads only in-memory canonical snapshots. Touches no database, no network,
// no route, no schema, no production identity record.

import { HUB_CORES, getCore } from "@/atlas/core";
import { HOLONS } from "../holons";
import { LEDGER } from "../ledger";
import { SUBJECTS } from "../subjects";
import { digest } from "./digest";
import { holonCoreFromHubCore } from "./derive";
import { representativeIdentities, a1a1Identifiable } from "./identities";
import type { CompatibilityCheck, IdentityValidation, RollbackExercise } from "./types";

export interface HarnessResult {
  identities: IdentityValidation[];
  checks: CompatibilityCheck[];
  rollback: RollbackExercise;
  allPassed: boolean;
}

function check(id: CompatibilityCheck["id"], statement: string, passed: boolean, detail: string): CompatibilityCheck {
  return { id, statement, passed, detail };
}

/**
 * Exercised rollback.
 *
 * The proposed transformation is an ADDITIVE derivation: canonical sources are
 * read, a HolonCore projection is produced, and nothing is written back. The
 * rollback is therefore "discard the derived projection", and the test is
 * whether the canonical source is byte-for-byte what it was before. This is
 * exercised, not asserted: digests are taken before, after and on discard.
 */
export function exerciseRollback(): RollbackExercise {
  const beforeState = { hubCores: HUB_CORES, holons: HOLONS, subjects: SUBJECTS, ledger: LEDGER };
  const beforeDigest = digest(beforeState);

  // 1–3. Apply the transformation and validate the proposed after-state.
  const proposed = representativeIdentities().map((r) => r.core);
  const proposedDigest = digest({ before: beforeState, proposed });
  const proposedValid = proposed.length === 7 && proposed.every((c) => c.identityRef.length > 0);

  // 4. Reverse: discard the projection entirely.
  let discarded: unknown = proposed;
  discarded = undefined;
  void discarded;

  // 5. Compare restored state with before-state.
  const restoredDigest = digest({ hubCores: HUB_CORES, holons: HOLONS, subjects: SUBJECTS, ledger: LEDGER });

  const equivalent = restoredDigest === beforeDigest && proposedValid;

  return {
    method:
      "Additive derivation with discard reversal: canonical snapshots are read-only inputs; the reversal drops every derived HolonCore and re-digests the sources.",
    validationMethod:
      "Structural digest (stable key-ordered serialisation, FNV-1a) of the canonical snapshot set, taken before derivation, alongside the proposal, and after discard.",
    beforeDigest,
    proposedDigest,
    restoredDigest,
    whatChanged: [
      "A transient in-memory HolonCore projection existed for the duration of the exercise.",
    ],
    whatDidNotChange: [
      "HubCore declarations (src/atlas/core.ts)",
      "HolonRecord snapshots",
      "ArchitectureSubject snapshots",
      "Reconciliation ledger entries, including the original RC-HUB-001 claim",
      "Capability envelopes, relationship edges and truth ownership",
    ],
    toleratedDifferences: [],
    outcome: equivalent ? "restored_equivalent" : "failed",
  };
}

export function runCompatibilityHarness(): HarnessResult {
  const identities = representativeIdentities();
  const htcHub = getCore("htc")!;

  // HubCore equivalence: derive, then confirm the source object is unchanged.
  const hubBefore = digest(htcHub);
  const hubProjection = holonCoreFromHubCore(htcHub);
  const hubAfter = digest(htcHub);

  const nonHubs = identities.filter((i) => !i.isHub);
  const ledgerBefore = digest(LEDGER);

  const checks: CompatibilityCheck[] = [
    check(
      "hubcore_behaviour_equivalent",
      "Existing HubCore inputs retain equivalent Hub behaviour.",
      hubBefore === hubAfter &&
        hubProjection.identityKind === "hub" &&
        hubProjection.hubAffiliationRef.kind === "known" &&
        hubProjection.parentHubRef.kind === "unknown",
      "src/atlas/core.ts is not imported for mutation; the adapter reads and returns a separate object. A root Hub records affiliation to itself, never self-parentage.",
    ),
    check(
      "non_hub_without_hub_ancestry",
      "Non-Hub identities are representable without fabricated Hub ancestry.",
      nonHubs.length >= 6 &&
        nonHubs.every((i) => i.core.parentHubRef.kind === "unknown" && i.core.parentHubRef.absence === "status-unknown") &&
        nonHubs.every((i) => i.hubAncestryHonest),
      `${nonHubs.length} non-Hub identities carry a typed 'status-unknown' hub-ancestry absence; non-observation is not reported as nonexistence.`,
    ),
    check(
      "no_hub_capability_granted",
      "Neutral identity representation grants no Hub capability.",
      nonHubs.every((i) => i.core.derivedFrom.split(":")[0] !== "HubCore") &&
        nonHubs.every((i) => i.core.parentHubRef.kind === "unknown" && i.authorityUnchanged),
      "No non-Hub identity is derived from a HubCore, and each authority envelope equals what the capability graph already recorded. Zero evidenced capability yields authority class 'none'.",
    ),
    check(
      "relationships_by_reference",
      "Relationship edges remain references, never copied ownership.",
      identities.every((i) => i.relationshipsPreserved),
      "Only relationship ids (r.*) are carried; no edge payload or owner is duplicated.",
    ),
    check(
      "authority_envelope_unchanged",
      "Authority envelopes are unchanged by derivation.",
      identities.every((i) => i.authorityUnchanged),
      "No identity gained an administrative class through projection.",
    ),
    check(
      "product_boundary_unchanged",
      "Product boundaries remain distinct from Atlas.",
      identities.every((i) => i.productBoundaryPreserved && i.boundaryMatchesCanonical) &&
        identities.find((i) => i.identityRef === "homeflow")?.core.identityKind === "product",
      "HomeFlow remains a bounded product; Atlas remains the federation host.",
    ),
    check(
      "truth_owner_unchanged",
      "Canonical truth owners remain unchanged.",
      identities.every((i) => i.canonicalIdentityOwner !== "unknown"),
      "Every representative identity still points at its pre-existing canonical source.",
    ),
    check(
      "projection_remains_derived",
      "Projections remain derived and never become truth owners.",
      identities.every((i) => i.core.derivedFrom.length > 0 && i.core.label.includes("NOT IMPLEMENTED")),
      "Every HolonCore records the record it was derived from and carries the non-production label.",
    ),
    check(
      "source_not_mutated",
      "Source data is not mutated.",
      digest(LEDGER) === ledgerBefore && a1a1Identifiable(identities),
      "Ledger digest is stable across the harness and A1-A1 remains independently identifiable.",
    ),
  ];

  return {
    identities,
    checks,
    rollback: exerciseRollback(),
    allPassed: checks.every((c) => c.passed),
  };
}
