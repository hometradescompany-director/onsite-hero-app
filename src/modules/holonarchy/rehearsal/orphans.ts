// Orphan and collision detection. Reports; never repairs.

import { CAPABILITIES } from "../capabilities";
import { HOLONS } from "../holons";
import { MIGRATION } from "../migration";
import { PROJECTIONS } from "../projections";
import { RELATIONSHIPS } from "../relationships";
import { SERVICES } from "../services";
import { SUBJECTS } from "../subjects";
import { buildReceiptsAudit } from "@/modules/saint-nick/lib/receipts-audit";

import { buildOrdering } from "./ordering";
import type { OrphanFinding } from "./types";

const SPINE = new Set(["identity", "events", "relationships", "evidence", "stewardship"]);

function finding(
  kind: OrphanFinding["kind"],
  subject: string,
  statement: string,
  evidence: string[],
): OrphanFinding {
  return { kind, subject, statement, evidence, repaired: false };
}

export function detectOrphans(): OrphanFinding[] {
  const out: OrphanFinding[] = [];
  const subjectIds = new Set(SUBJECTS.map((s) => s.id));
  const capabilityIds = new Set(CAPABILITIES.map((c) => c.id));
  const holonIds = new Set(HOLONS.map((h) => h.id));

  for (const cap of CAPABILITIES) {
    if (cap.ownerHolon.kind === "unknown") {
      out.push(
        finding("CAPABILITY_WITHOUT_OWNER", cap.id, `Capability "${cap.name}" has a typed stewardship absence (${cap.ownerHolon.absence}).`, [cap.id]),
      );
    } else if (!holonIds.has(cap.ownerHolon.value)) {
      out.push(
        finding("COMPETING_TRUTH_OWNERS", cap.id, `Declared owner "${cap.ownerHolon.value}" is not a promoted holon.`, [cap.id]),
      );
    }
  }

  for (const svc of SERVICES) {
    if (!capabilityIds.has(svc.capabilityRef)) {
      out.push(finding("SERVICE_WITHOUT_CAPABILITY", svc.id, `Service references unknown capability "${svc.capabilityRef}".`, [svc.id]));
    }
    if (svc.eventContracts.length === 0) {
      out.push(
        finding("EVENT_WITHOUT_REGISTRY_OR_CONSUMER", svc.id, `Service "${svc.id}" declares no event contract, so no consumer can be identified.`, [svc.id]),
      );
    }
    if (svc.provenanceContract.kind === "unknown") {
      out.push(
        finding("CONTRACT_WITHOUT_CALLER", svc.id, `Service "${svc.id}" names no provenance contract (${svc.provenanceContract.absence}).`, [svc.id]),
      );
    }
  }

  for (const rel of RELATIONSHIPS) {
    for (const end of [rel.from, rel.to]) {
      if (!subjectIds.has(end)) {
        out.push(finding("RELATIONSHIP_MISSING_ENDPOINT", rel.id, `Endpoint "${end}" is not a registered subject.`, [rel.id]));
      }
    }
  }

  // Competing canonical truth owners for one subject.
  const owners = new Map<string, Set<string>>();
  for (const rel of RELATIONSHIPS.filter((r) => r.type === "OWNS_TRUTH_FOR")) {
    const set = owners.get(rel.to) ?? new Set<string>();
    set.add(rel.from);
    owners.set(rel.to, set);
  }
  for (const [subject, set] of owners) {
    if (set.size > 1) {
      out.push(
        finding("COMPETING_TRUTH_OWNERS", subject, `More than one holon claims truth ownership: ${[...set].join(", ")}.`, [...set]),
      );
    }
  }

  // Duplicated responsibility: one capability offered by several holons.
  const capProviders = new Map<string, Set<string>>();
  for (const svc of SERVICES) {
    const set = capProviders.get(svc.capabilityRef) ?? new Set<string>();
    set.add(svc.providerHolon);
    capProviders.set(svc.capabilityRef, set);
  }
  for (const [cap, providers] of capProviders) {
    if (providers.size > 1) {
      out.push(
        finding("DUPLICATED_RESPONSIBILITY", cap, `Capability is expressed by several providers: ${[...providers].join(", ")}. Embodiment is not truth ownership.`, [...providers]),
      );
    }
  }

  // Subjects at the projection layer that are also declared truth owners.
  for (const subject of SUBJECTS.filter((s) => s.layer === "projection")) {
    if (owners.has(subject.id) || [...owners.values()].some((set) => set.has(subject.id))) {
      out.push(
        finding("PROJECTION_ACTING_AS_CANONICAL_STATE", subject.id, `Projection-layer subject appears as a truth owner.`, [subject.id]),
      );
    }
  }

  // Modules outside the five-layer spine, as declared by the projection lenses.
  for (const p of PROJECTIONS) {
    if (p.lens.toLowerCase().includes("spine")) {
      for (const root of p.roots) {
        if (!SPINE.has(root.id.toLowerCase()) && !SPINE.has(root.label.toLowerCase())) {
          out.push(finding("MODULE_OUTSIDE_SPINE", root.id, `Projection root "${root.label}" sits outside the five-layer spine.`, [p.id]));
        }
      }
    }
  }

  // Migration ordering findings.
  const ordering = buildOrdering(MIGRATION);
  for (const cycle of ordering.cycles) {
    out.push(finding("MIGRATION_DEPENDENCY_CYCLE", cycle.join(" -> "), "A dependency cycle was preserved rather than resolved.", cycle));
  }
  for (const entry of ordering.ordered) {
    for (const pre of entry.prerequisites) {
      const preEntry = ordering.ordered.find((e) => e.migrationItemId === pre);
      if (!preEntry || (preEntry.position ?? Infinity) >= (entry.position ?? 0)) {
        out.push(
          finding("MIGRATION_ORDERED_BEFORE_PREREQUISITE", entry.migrationItemId, `Prerequisite "${pre}" is not ordered earlier.`, [pre]),
        );
      }
    }
  }

  // Identity continuity.
  for (const holon of HOLONS) {
    if (holon.continuity.origin.kind === "unknown" && holon.continuity.lineage.length === 0) {
      out.push(
        finding("IDENTITY_CONTINUITY_WOULD_BREAK", holon.id, `Holon has neither a known origin nor recorded lineage; a migration could not preserve continuity.`, [holon.id]),
      );
    }
  }

  // Saint Nick acceptance provenance.
  const audit = buildReceiptsAudit();
  for (const pkg of audit.packages) {
    const granted = pkg.recipients.reduce((n, r) => n + r.granted.length, 0);
    const provenanced = pkg.recipients.some((r) => r.granted.some((g) => g.sources.length > 0));
    if (granted > 0 && !provenanced) {
      out.push(
        finding("ACCEPTED_PACKAGE_WITH_INADEQUATE_PROVENANCE", pkg.packageId, "An accepted package routed facets without a named source.", [pkg.packageId]),
      );
    }
  }

  return out;
}
