// Steward Research — canonical event names for the research loop.
// Mirrors the pattern in src/modules/steward/lib/registry.ts.

export const RESEARCH_EVENT_NAMES: ReadonlyArray<string> = [
  "research.mission.created",
  "research.boundary.proposed",
  "research.boundary.approved",
  "research.boundary.returned",
  "research.run.started",
  "research.run.stage_changed",
  "research.run.paused",
  "research.run.resumed",
  "research.source.registered",
  "research.source.fetch_failed",
  "research.source.refused",
  "research.source.fingerprint_verified",
  "research.source.fingerprint_mismatch",
  "research.claim.recorded",
  "research.claim.revised",
  "research.identity.reconciled",
  "research.relationship.proposed",
  "research.unknown.recorded",
  "research.model.run",
  "research.promotion.submitted",
  "research.promotion.reviewed",
  "research.capability.refused",
  "research.answer.composed",
];
