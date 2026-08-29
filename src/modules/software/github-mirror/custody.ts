// Immutable custody snapshot — hand-recorded historical fact.
//
// This is NOT generated, NOT derived from the current git HEAD, and must never
// be advanced by a build step, workflow, or later Atlas development. It records
// one preservation event: the exact source state that was exported to an
// external redundancy copy on 2026-08-29.
//
// Atlas remains the authority for this fact; GitHub is only a copy of it.

export interface CustodySnapshot {
  readonly kind: "custody";
  /** Immutable source commit that was preserved. */
  readonly commit: string;
  /** Immutable source tree of that commit. */
  readonly tree: string;
  /** Tracked file count at that commit. */
  readonly fileCount: number;
  /** Where the verified custody copy currently lives. */
  readonly custodyCopy: {
    readonly owner: string;
    readonly repo: string;
    readonly rootCommit: string;
  };
  /** Plain-language provenance of the record itself. */
  readonly recordedBy: string;
}

export const CUSTODY_SNAPSHOT: CustodySnapshot = {
  kind: "custody",
  commit: "da09f23d97fd6e8c9b43c34b412ba5e9fb955584",
  tree: "2e58dd5cfaddb5c04a8d02711668ce33161d5e12",
  fileCount: 1309,
  custodyCopy: {
    owner: "hometradescompany-director",
    repo: "atlas",
    rootCommit: "92c4858b89082d5f900c0ec8687d094b60e1c7e0",
  },
  recordedBy:
    "Recorded by hand from the 2026-08-29 emergency preservation pass. The custody copy is a historical redundancy artefact, not the ratified canonical owner.",
} as const;

/**
 * An operational snapshot describes some *current* Atlas source state that an
 * operational mirror may track. It is deliberately a different type with a
 * different discriminant so it can never be substituted for custody facts.
 */
export interface OperationalSnapshot {
  readonly kind: "operational";
  readonly commit: string;
  readonly tree: string;
  readonly fileCount: number;
  readonly observedAt: string;
}

export function operationalSnapshot(input: {
  commit: string;
  tree: string;
  fileCount: number;
  observedAt: string;
}): OperationalSnapshot {
  return { kind: "operational", ...input };
}
