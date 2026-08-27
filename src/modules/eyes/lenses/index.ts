// The eight analyst lenses.
//
// Each is a specialist reading of ONE shared evidence base. They are not
// agents: no lens has memory, authority, a private data source, or the ability
// to act. Disagreement between lenses is preserved, never averaged away.

import type { AnalystLens, LensId } from "../contracts/lens-result.v1";
import { workflowReworkLens } from "./workflow-rework";
import { dataQualityLens } from "./data-quality";
import { handoffContinuityLens } from "./handoff-continuity";
import { discoverabilityLens } from "./discoverability";
import { authorityFrictionLens } from "./authority-friction";
import { reconciliationLens } from "./reconciliation";
import { timingLens } from "./timing";
import { provenanceGapLens } from "./provenance-gap";

export const ANALYST_LENSES: readonly AnalystLens[] = [
  workflowReworkLens,
  dataQualityLens,
  handoffContinuityLens,
  discoverabilityLens,
  authorityFrictionLens,
  reconciliationLens,
  timingLens,
  provenanceGapLens,
] as const;

export const LENS_BY_ID: ReadonlyMap<LensId, AnalystLens> = new Map(
  ANALYST_LENSES.map((lens) => [lens.id, lens]),
);

export {
  workflowReworkLens,
  dataQualityLens,
  handoffContinuityLens,
  discoverabilityLens,
  authorityFrictionLens,
  reconciliationLens,
  timingLens,
  provenanceGapLens,
};
