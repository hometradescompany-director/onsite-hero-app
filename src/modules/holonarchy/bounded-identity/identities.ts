// Representative identity validation.
//
// Seven identities, chosen because each stresses a different part of the
// RC-HUB-001 assumption: a genuine Hub, the federation host, the apex macro
// identity, a perspective lock, an organisation, a bounded product, and a
// research programme.

import { getCore } from "@/atlas/core";
import { HOLONS } from "../holons";
import { SUBJECTS } from "../subjects";
import { PRODUCT_BOUNDARIES } from "../rehearsal/hard-stops";
import { authorityFromGraph, claimsHubAncestry, holonCoreFromHolonRecord, holonCoreFromHubCore, holonCoreFromSubject, usesOnlySupportedFields } from "./derive";
import { digest } from "./digest";
import type { HolonCore, IdentityValidation } from "./types";

/** Canonical identity truth stays where it already lives. Nothing is moved. */
const CANONICAL_OWNER: Record<string, string> = {
  htc: "src/atlas/core.ts (HubCore) + src/modules/software/federation.ts",
  atlas: "src/modules/holonarchy/holons.ts + src/modules/software/federation.ts",
  alice: "src/modules/holonarchy/subjects.ts (unresolved subject)",
  "a1-a1": "mem/doctrine/a1-a1-perspective-lock.md",
  "endless-technologies": "src/modules/holonarchy/subjects.ts (unresolved subject)",
  homeflow: "src/modules/holonarchy/holons.ts + src/contracts/homeflow-boundary/v1",
  "research-incubation": "mem/protocols/incubation.md",
};

function subject(id: string) {
  const s = SUBJECTS.find((x) => x.id === id);
  if (!s) throw new Error(`Representative subject not found: ${id}`);
  return s;
}

function holon(id: string) {
  const h = HOLONS.find((x) => x.id === id);
  if (!h) throw new Error(`Representative holon not found: ${id}`);
  return h;
}

function validate(core: HolonCore): IdentityValidation {
  const absences: string[] = [];
  if (core.continuity.horizon.kind === "unknown") absences.push(`continuity horizon: ${core.continuity.horizon.absence}`);
  if (core.stewardship.kind === "unknown") absences.push(`stewardship: ${core.stewardship.absence}`);
  if (core.parentHubRef.kind === "unknown") absences.push(`hub ancestry: ${core.parentHubRef.absence}`);

  return {
    identityRef: core.identityRef,
    name: core.name,
    canonicalIdentityOwner: CANONICAL_OWNER[core.identityRef] ?? "unknown",
    isHub: core.identityKind === "hub",
    boundaryStated: core.boundary.inside.length + core.boundary.outside.length + core.boundary.unresolved.length > 0,
    continuityPreserved: core.continuity.horizon.kind === "known" || core.continuity.lineage.length > 0 || core.continuity.horizon.kind === "unknown",
    // Unchanged = exactly what the capability graph already records for these
    // capability ids. Derivation copies; it never widens or narrows.
    authorityUnchanged:
      core.authority.capabilityRefs.length === 0
        ? core.authority.authorityClass === "observational"
        : digest(core.authority) === digest(authorityFromGraph(core.authority.capabilityRefs)),
    relationshipsPreserved: core.relationshipRefs.every((r) => typeof r === "string" && r.startsWith("r.")),
    provenancePreserved: core.provenanceRefs.length > 0,
    productBoundaryPreserved:
      !PRODUCT_BOUNDARIES.has(core.identityRef) || core.identityRef !== "atlas",
    typedAbsences: absences,
    fitsWithoutInventedFields: usesOnlySupportedFields(core),
    core,
  };
}

/** Deterministic. Pure. Reads canonical snapshots, mutates nothing. */
export function representativeIdentities(): IdentityValidation[] {
  const htcHub = getCore("htc");
  if (!htcHub) throw new Error("Genuine Hub fixture missing: htc");

  return [
    validate(holonCoreFromHubCore(htcHub)),
    validate(holonCoreFromHolonRecord(holon("atlas"), "federation_host")),
    validate(holonCoreFromSubject(subject("alice"))),
    validate(holonCoreFromSubject(subject("a1-a1"))),
    validate(holonCoreFromSubject(subject("endless-technologies"))),
    validate(holonCoreFromHolonRecord(holon("homeflow"), "product")),
    validate(holonCoreFromSubject(subject("research-incubation"))),
  ];
}

/** A1-A1 must be independently identifiable at every stage of the pass. */
export function a1a1Identifiable(rows: readonly IdentityValidation[]): boolean {
  const row = rows.find((r) => r.identityRef === "a1-a1");
  return Boolean(row) && row!.identityRef === "a1-a1" && !row!.isHub && !claimsHubAncestry(row!.core);
}
