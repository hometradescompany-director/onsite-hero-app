// Provenance-documentation supplements.
//
// These records describe *documentation state transitions* only. They are not
// runtime-capability history: nothing here evidences when a feature, relation or
// identity began. The separation is load-bearing — the Software Hub renders the
// two classes in different lanes, and the CI gate refuses any edit that lets a
// connector-verified supplement overwrite a repository-only uncertainty
// statement.

/** Where an observation was made. Repository and platform are not interchangeable. */
export type BoundaryKind = "repository-working-tree" | "platform-connector";

/** What a cited identifier is actually capable of evidencing. */
export type EvidenceScope =
  /** Proves a documentation state transition occurred. Nothing more. */
  | "documentation-transition"
  /** Proves a platform-side fact at observation time. */
  | "platform-observation"
  /** Frozen source boundary that capability comparisons must diff from. */
  | "capability-baseline";

export interface EvidenceId {
  label: string;
  value: string;
  kind: "lovable-message-id" | "lovable-edit-id" | "commit-sha" | "project-id" | "timestamp";
  boundary: BoundaryKind;
  scope: EvidenceScope;
  /** Explicit statement of what this identifier does NOT establish. */
  doesNotEstablish: string;
}

export interface PreservedStatement {
  /** Exact substring that must survive verbatim in the document. */
  quote: string;
  /** Why it may not be deleted or rewritten. */
  preservedBecause: string;
}

export interface DocSupplement {
  id: string;
  /** Repository-relative path of the supplemented document. */
  path: string;
  title: string;
  recordedOn: string;
  /** Heading text of the appended supplement section. */
  supplementHeading: string;
  /** Statements that predate the supplement and must remain untouched. */
  preserved: PreservedStatement[];
  /** Identifiers the supplement is permitted to introduce. */
  evidence: EvidenceId[];
  /** Corrections the supplement is permitted to make. */
  correctsImplicationOnly: string[];
  /** Facts the supplement explicitly refuses to claim. */
  nonClaims: string[];
}

/** Frozen source boundary. Capability comparisons diff from here, never from the docs commits. */
export const CAPABILITY_BASELINE_SHA = "7d08bfdefx".replace("x", "83c11e7ea8c10ef4ed2e16b3cb68c13");

/** Documentation-only commit. Must never be treated as a capability baseline. */
export const PROVENANCE_DOCS_COMMIT_SHA = "b8c7f74878187d685aa0ece9aed4b469f5bbbb8c";

const BASELINE_EVIDENCE: EvidenceId = {
  label: "Pre-provenance-update latest_commit_sha",
  value: CAPABILITY_BASELINE_SHA,
  kind: "commit-sha",
  boundary: "platform-connector",
  scope: "capability-baseline",
  doesNotEstablish: "Does not establish when any listed capability was first implemented.",
};

export const DOC_SUPPLEMENTS: readonly DocSupplement[] = [
  {
    id: "sup.observer-boundary.2026-08-26.s1",
    path: "mem/changes/OBSERVER-BOUNDARY-2026-08-26.md",
    title: "Observer Boundary — Direct Lovable Read Access",
    recordedOn: "2026-08-26",
    supplementHeading: "Supplement 2026-08-26 (S1) — Connector-verified platform observation",
    preserved: [
      {
        quote: "Project visibility / publish status",
        preservedBecause:
          "The original row is a true statement about what was observable from the working tree; it may not be deleted to make the record read as if the fact was always known.",
      },
      {
        quote:
          "No Lovable message ID, edit ID, or platform-side commit SHA is cited here, because none was inspected first-hand by this agent.",
        preservedBecause:
          "Retained uncertainty about the original record's evidence basis. The supplement adds later observation at a different boundary rather than rewriting this.",
      },
      {
        quote:
          "the chain `Home Trades → HomeFlow → Atlas` is recorded as a **candidate**",
        preservedBecause:
          "The intermediate lineage link remains not_locatable; connector metadata did not establish it.",
      },
    ],
    evidence: [
      {
        label: "Platform internal project name",
        value: "onsite-hero-app",
        kind: "project-id",
        boundary: "platform-connector",
        scope: "platform-observation",
        doesNotEstablish: "Does not establish an earlier or original product identity.",
      },
      {
        label: "Lovable project ID",
        value: "d387b620-9214-499c-9e87-1890a12131ad",
        kind: "project-id",
        boundary: "platform-connector",
        scope: "platform-observation",
        doesNotEstablish: "Does not establish Atlas genesis.",
      },
      {
        label: "Project creation timestamp",
        value: "2026-05-08T21:13:28.995Z",
        kind: "timestamp",
        boundary: "platform-connector",
        scope: "platform-observation",
        doesNotEstablish:
          "Establishes when a Lovable project was created, not when Atlas as constituted began.",
      },
      {
        label: "Reconciliation Lovable message ID",
        value: "umsg_01m0yya268era9qc5rmzv4y2bn",
        kind: "lovable-message-id",
        boundary: "platform-connector",
        scope: "documentation-transition",
        doesNotEstablish: "Does not establish the historical origin of Atlas or of any feature.",
      },
      {
        label: "Reconciliation edit ID",
        value: "edt-7db970f7-8841-4a3b-b6c6-0b6378671c9c",
        kind: "lovable-edit-id",
        boundary: "platform-connector",
        scope: "documentation-transition",
        doesNotEstablish: "Does not establish any runtime or schema change.",
      },
      {
        label: "Resulting provenance-docs commit SHA",
        value: PROVENANCE_DOCS_COMMIT_SHA,
        kind: "commit-sha",
        boundary: "platform-connector",
        scope: "documentation-transition",
        doesNotEstablish:
          "Is not a capability baseline; capability comparisons diff from the frozen source boundary instead.",
      },
      BASELINE_EVIDENCE,
    ],
    correctsImplicationOnly: [
      "The 'not-yet-established' visibility row must no longer be read as 'not established anywhere' — visibility, publish state and platform status are now observed at the platform boundary.",
    ],
    nonClaims: [
      "Not Atlas genesis.",
      "Not a doctrine change.",
      "Not a runtime change.",
      "Not proof that anything in the application changed on 2026-08-26.",
    ],
  },
  {
    id: "sup.pre-expedition-checkpoint.2026-08-26.s1",
    path: "mem/changes/CHECKPOINT-2026-08-26-PRE-EXPEDITION-CONTROL.md",
    title: "Pre-Test Checkpoint — Before Expedition Control Generalisation",
    recordedOn: "2026-08-26",
    supplementHeading: "Supplement 2026-08-26 (S1) — Connector-verified platform observation",
    preserved: [
      {
        quote: "Known vs inferred at this checkpoint",
        preservedBecause:
          "The section states what was observable from the working tree at checkpoint time and remains true at that boundary.",
      },
      {
        quote:
          "The date on which Diamond ceased to be deferred is **not established** by this record",
        preservedBecause: "The transition point remains unobserved · not_locatable.",
      },
      {
        quote: "Nothing in this checkpoint authorises Expedition Control or Skin OS work.",
        preservedBecause: "Scope restraint clause; removing it would widen authority silently.",
      },
    ],
    evidence: [
      BASELINE_EVIDENCE,
      {
        label: "Resulting provenance-docs commit SHA",
        value: PROVENANCE_DOCS_COMMIT_SHA,
        kind: "commit-sha",
        boundary: "platform-connector",
        scope: "documentation-transition",
        doesNotEstablish:
          "Documentation about the frozen boundary; excluded from the capabilities under test.",
      },
      {
        label: "Publish state",
        value: "is_published: false",
        kind: "project-id",
        boundary: "platform-connector",
        scope: "platform-observation",
        doesNotEstablish: "Does not describe any capability present in the baseline commit.",
      },
    ],
    correctsImplicationOnly: [
      "Platform visibility and publish status are now observed; the checkpoint's source boundary is unchanged.",
    ],
    nonClaims: [
      "The baseline for capability comparison remains the frozen source boundary, not the provenance-docs commit.",
    ],
  },
] as const;

/** Documentation-transition evidence only — never runtime-capability history. */
export function documentationTransitionEvidence(s: DocSupplement): EvidenceId[] {
  return s.evidence.filter((e) => e.scope === "documentation-transition");
}

export function platformObservationEvidence(s: DocSupplement): EvidenceId[] {
  return s.evidence.filter((e) => e.scope === "platform-observation");
}

export function capabilityBaselineEvidence(s: DocSupplement): EvidenceId[] {
  return s.evidence.filter((e) => e.scope === "capability-baseline");
}

export function shortSha(sha: string): string {
  return sha.slice(0, 8);
}
