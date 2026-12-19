// Steward Research — pure failure-state guards.
//
// These are the refusal rules the server functions enforce. They live here as
// pure functions so they can be tested directly and so there is exactly one
// definition of each refusal.

/** Doctrine promotion is constitutionally prohibited in this slice. */
export const PROHIBITED_PROMOTION_TYPES: ReadonlySet<string> = new Set([
  "doctrine", "constitution", "primitive",
]);

export function isProhibitedPromotion(candidateType: string): boolean {
  return PROHIBITED_PROMOTION_TYPES.has((candidateType ?? "").trim().toLowerCase());
}

export interface RunState {
  paused?: boolean | null;
}

/** A paused run performs no retrieval, no promotion, no state advance. */
export function assertRunActive(run: RunState | null | undefined, action: string): void {
  if (run?.paused) throw new Error(`Run is paused. ${action}`);
}

/** Aliases collapse on case, surrounding space and internal whitespace runs. */
export function normaliseAlias(value: string): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

export interface AliasRecord {
  entity_id: string;
  value: { missionId?: string; alias?: string; normalised?: string; label?: string } | null;
}

export interface IdentityResolution {
  identityId: string | null;
  reason: "alias_match" | "label_match" | "new";
}

/**
 * Resolve an alias against existing mission aliases without ever producing a
 * duplicate: an exact normalised alias wins, then a matching label, else new.
 */
export function resolveIdentity(
  rows: ReadonlyArray<AliasRecord>,
  missionId: string,
  alias: string,
  label?: string,
): IdentityResolution {
  const scoped = rows.filter((r) => r.value?.missionId === missionId);
  const normalised = normaliseAlias(alias);

  const aliasMatch = scoped.find((r) => r.value?.normalised === normalised);
  if (aliasMatch) return { identityId: aliasMatch.entity_id, reason: "alias_match" };

  const wantedLabel = normaliseAlias(label ?? alias);
  const labelMatch = scoped.find((r) => normaliseAlias(r.value?.label ?? "") === wantedLabel);
  if (labelMatch) return { identityId: labelMatch.entity_id, reason: "label_match" };

  return { identityId: null, reason: "new" };
}

/**
 * Preserved snapshots are staff-only. Only an explicit, error-free `true`
 * staff check may read or verify one; errors and malformed results deny.
 */
export function assertSnapshotReader(
  check: { data: unknown; error: unknown } | null | undefined,
): void {
  if (!check || check.error || check.data !== true) {
    throw new Error("Forbidden: staff access is required to check a preserved snapshot.");
  }
}
