// One immutable snapshot per rehearsal run.
//
// Before this existed, the evaluators imported module-global LEDGER /
// CONTRADICTIONS / MIGRATION / graph state directly while the engine accepted
// overrides — so a run could validate Snapshot A and report Snapshot B. Every
// evaluator now reads the SAME context object it was handed.
//
// Still inspection only: the context is a read-only view of canonical
// snapshots, owns nothing and mutates nothing.

import { buildReceiptsAudit, type ReceiptsAudit } from "@/modules/saint-nick/lib/receipts-audit";

import { CAPABILITIES } from "../capabilities";
import { CONTRADICTIONS } from "../contradictions";
import { HOLONS } from "../holons";
import { LEDGER } from "../ledger";
import { MIGRATION } from "../migration";
import { PROJECTIONS } from "../projections";
import { RELATIONSHIPS } from "../relationships";
import { SERVICES } from "../services";
import { SUBJECTS } from "../subjects";
import type {
  Capability,
  ContradictionEntry,
  HolonRecord,
  MigrationItem,
  ProjectionView,
  ReconciliationClaim,
  Relationship,
  ArchitectureSubject,
  ServiceExpression,
} from "../types";

export interface RehearsalContext {
  readonly migration: readonly MigrationItem[];
  readonly claims: readonly ReconciliationClaim[];
  readonly contradictions: readonly ContradictionEntry[];
  readonly capabilities: readonly Capability[];
  readonly services: readonly ServiceExpression[];
  readonly relationships: readonly Relationship[];
  readonly holons: readonly HolonRecord[];
  readonly subjects: readonly ArchitectureSubject[];
  readonly projections: readonly ProjectionView[];
  /**
   * Saint Nick acceptance provenance, snapshotted with everything else.
   * Previously the orphan evaluator called buildReceiptsAudit() directly, so a
   * run could report on a different snapshot than the one it validated.
   */
  readonly receiptsAudit: ReceiptsAudit;
}

export type RehearsalContextOverrides = Partial<RehearsalContext>;

/** Freeze one snapshot set for the whole run. Deterministic and read-only. */
export function resolveContext(overrides: RehearsalContextOverrides = {}): RehearsalContext {
  return Object.freeze({
    migration: overrides.migration ?? MIGRATION,
    claims: overrides.claims ?? LEDGER,
    contradictions: overrides.contradictions ?? CONTRADICTIONS,
    capabilities: overrides.capabilities ?? CAPABILITIES,
    services: overrides.services ?? SERVICES,
    relationships: overrides.relationships ?? RELATIONSHIPS,
    holons: overrides.holons ?? HOLONS,
    subjects: overrides.subjects ?? SUBJECTS,
    projections: overrides.projections ?? PROJECTIONS,
    receiptsAudit: overrides.receiptsAudit ?? buildReceiptsAudit(),
  });
}
