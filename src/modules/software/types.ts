// Software Hub — ontology types.
//
// The Software Hub is a domain projection of the existing Atlas substrate.
// It declares NO new primitives. Everything here maps back to Identity,
// Event, Relationship, Evidence, Provenance and Constraint.
//
// Absence is typed (C17 / Preserve the Path): a value is either known with
// provenance, or explicitly unknown with a reason and, ideally, a question.

/** Why a value is not present. Never silent, never inferred. */
export type AbsenceKind =
  | "never-existed"
  | "cannot-locate"
  | "not-yet-declared"
  | "superseded"
  | "provenance-lost"
  | "status-unknown";

export type ProvenanceConfidence = "declared" | "observed" | "inferred" | "mocked";

export interface ProvenanceRef {
  /** Where this value came from: repo path, commit, doctrine file, human. */
  source: string;
  confidence: ProvenanceConfidence;
  at?: string;
  by?: string;
}

export type Field<T> =
  | { kind: "known"; value: T; provenance: ProvenanceRef }
  | { kind: "unknown"; absence: AbsenceKind; question?: string };

export function k<T>(value: T, provenance: ProvenanceRef): Field<T> {
  return { kind: "known", value, provenance };
}

export function u<T>(absence: AbsenceKind, question?: string): Field<T> {
  return { kind: "unknown", absence, question };
}

/** Node kinds the Software Map can render. Each is a declared object. */
export type SoftwareNodeKind =
  | "product"
  | "repository"
  | "application"
  | "service"
  | "module"
  | "agent"
  | "api"
  | "database"
  | "deployment"
  | "environment"
  | "dependency";

/** Declared relationship kinds. Never invented to decorate the graph. */
export type RelationKind =
  | "contains"
  | "depends-on"
  | "calls"
  | "publishes-to"
  | "consumes-from"
  | "deploys-to"
  | "governed-by"
  | "documented-by"
  | "tested-by"
  | "owned-by"
  // Separated ontology relations. Never inferred from one another.
  | "founded-by"
  | "parent-provenance"
  | "stewarded-by"
  | "legal-owner-of-asset"
  | "generated-from"
  | "supersedes";

/**
 * Every declared relation kind, enumerated for exhaustiveness checks. The
 * assignment below fails to compile if a RelationKind is added to the union
 * without being listed here, which is what forces new kinds to be explicitly
 * classified rather than silently defaulting into a transmission channel.
 */
export const RELATION_KINDS = [
  "contains",
  "depends-on",
  "calls",
  "publishes-to",
  "consumes-from",
  "deploys-to",
  "governed-by",
  "documented-by",
  "tested-by",
  "owned-by",
  "founded-by",
  "parent-provenance",
  "stewarded-by",
  "legal-owner-of-asset",
  "generated-from",
  "supersedes",
] as const satisfies readonly RelationKind[];

// Compile-time completeness: every RelationKind must appear in RELATION_KINDS.
type _RelationKindsExhaustive = Exclude<RelationKind, (typeof RELATION_KINDS)[number]> extends never
  ? true
  : ["RELATION_KINDS is missing a RelationKind", Exclude<RelationKind, (typeof RELATION_KINDS)[number]>];
const _relationKindsExhaustive: _RelationKindsExhaustive = true;
void _relationKindsExhaustive;

export interface SoftwareRelation {
  from: string;
  to: string;
  kind: RelationKind;
  confidence: ProvenanceConfidence;
  note?: string;
}

/** Lifecycle is per object type, never one hard-coded ladder. */
export type LifecycleState =
  | "idea"
  | "proposed"
  | "approved"
  | "building"
  | "testing"
  | "released"
  | "operating"
  | "deprecated"
  | "archived"
  | "deferred"
  | "unknown";

export interface LifecycleModel {
  /** Object kind this ladder applies to. */
  appliesTo: SoftwareNodeKind | "decision" | "change";
  states: LifecycleState[];
  note: string;
}

/** Health never collapses to one badge. Dimensions stand alone. */
export type HealthDimension =
  | "availability"
  | "correctness"
  | "tests"
  | "dependency-integrity"
  | "maintainability"
  | "security"
  | "documentation"
  | "deployment"
  | "provenance-confidence"
  | "unresolved-observations"
  | "constraint-pressure";

export type HealthLevel = "strong" | "fair" | "strained" | "unknown";

export type HealthProfile = Partial<Record<HealthDimension, HealthLevel>>;

export interface SoftwareNode {
  id: string;
  kind: SoftwareNodeKind;
  name: string;
  purpose: Field<string>;
  lifecycle: LifecycleState;
  domain: string;
  productId?: string;
  repositoryId?: string;
  environment?: string;
  health: HealthProfile;
  /** Qualitative usable-state-space reading. No fabricated numeric score. */
  usableStateSpace?: UsableStateSpace;
  mocked?: boolean;
}

export interface Repository extends SoftwareNode {
  kind: "repository";
  provider: Field<string>;
  url: Field<string>;
  languages: Field<string[]>;
  frameworks: Field<string[]>;
  defaultBranch: Field<string>;
  currentBranch: Field<string>;
  latestCommit: Field<string>;
  openPullRequests: Field<number>;
  openIssues: Field<number>;
  deploymentStatus: Field<string>;
  documentationStatus: Field<string>;
  testStatus: Field<string>;
  dependencyHealth: Field<string>;
  responsibleParty: Field<string>;
  connectedAgentIds: string[];
  lastMeaningfulChange: Field<string>;
}

export interface Product extends SoftwareNode {
  kind: "product";
  repositoryIds: string[];
  moduleIds: string[];
  interfaces: string[];
  environments: string[];
  responsibleParty: Field<string>;
  risks: string[];
  openQuestionIds: string[];
}

export interface EnvironmentRecord {
  id: string;
  name: string;
  tier: "local" | "development" | "preview" | "staging" | "production" | "archived" | "other";
  deployedVersion: Field<string>;
  health: HealthProfile;
  connectedServiceIds: string[];
  responsibleRepositoryId?: string;
  branch: Field<string>;
  activeIncidents: Field<number>;
  configurationProvenance: Field<string>;
  mocked?: boolean;
}

export interface DeploymentRecord {
  id: string;
  environmentId: string;
  repositoryId: string;
  version: Field<string>;
  at: Field<string>;
  outcome: "succeeded" | "failed" | "rolled-back" | "unknown";
  authorisedBy: Field<string>;
  mocked?: boolean;
}

export type DependencyClass = "direct" | "transitive" | "external" | "platform";

export interface DependencyRecord {
  id: string;
  name: string;
  dependencyClass: DependencyClass;
  versionConstraint: Field<string>;
  purpose: Field<string>;
  usedBy: string[];
  concerns: string[];
  singlePointOfFailure: boolean;
  abandoned: Field<boolean>;
  provenance: ProvenanceRef;
}

export interface SoftwareEvent {
  id: string;
  at: string;
  verb: string;
  subjectId: string;
  summary: string;
  provenance: ProvenanceRef;
  /** Boundary crossed by this event, if any. */
  thresholdId?: string;
}

export interface SoftwareObservation {
  id: string;
  at: string;
  subjectId: string;
  statement: string;
  /** Events that provoked this observation, if any. */
  fromEventIds: string[];
  evidence: Field<string>;
  status: "open" | "explained" | "contradicted" | "unknown";
}

export interface SoftwareDecision {
  id: string;
  at: Field<string>;
  question: string;
  context: string;
  optionsConsidered: string[];
  chosen: Field<string>;
  rejected: string[];
  evidence: string[];
  constraintIds: string[];
  consequence: Field<string>;
  reversibility: "reversible" | "costly" | "irreversible" | "unknown";
  responsibleParty: Field<string>;
  linkedEventIds: string[];
  linkedObservationIds: string[];
  reassessment: Field<string>;
  lifecycle: LifecycleState;
}

export type ConstraintType =
  | "technical"
  | "security"
  | "compatibility"
  | "financial"
  | "legal"
  | "architectural"
  | "performance"
  | "dependency"
  | "human"
  | "temporal"
  | "environmental"
  | "policy"
  | "authority";

/** Judgement about a constraint. Never auto-removed; surfaced for inspection. */
export type ConstraintVerdict = "useful" | "overhead" | "obsolete" | "unknown-purpose";

export interface ConstraintRecord {
  id: string;
  name: string;
  constraintType: ConstraintType;
  statement: string;
  constrains: string[];
  verdict: ConstraintVerdict;
  rationale: Field<string>;
  provenance: ProvenanceRef;
}

/** Qualitative capacity-versus-freedom reading. Evidence first, numbers later. */
export interface UsableStateSpace {
  capacity: string;
  consumedBy: string[];
  practicalFreedom: "wide" | "workable" | "narrow" | "unknown";
  evidence: string[];
}

export interface AgentRecord {
  id: string;
  name: string;
  purpose: string;
  permissions: string[];
  currentAuthority: "observe" | "propose" | "act-bounded" | "act-delegated" | "none";
  allowedActions: string[];
  prohibitedActions: string[];
  connectedDomains: string[];
  connectedRepositoryIds: string[];
  recentActions: string[];
  decisionsInfluenced: string[];
  consequenceBoundary: string;
  provenance: ProvenanceRef;
}

export interface ThresholdRecord {
  id: string;
  from: string;
  to: string;
  guardedBy: string;
  authorisedBy: Field<string>;
  reversible: boolean;
  note: string;
}

export interface ChangeRecord {
  id: string;
  kind: "branch" | "commit" | "pull-request" | "release";
  reference: string;
  title: string;
  repositoryId: string;
  state: LifecycleState;
  decisionId?: string;
  eventIds: string[];
  observationIds: string[];
  deploymentId?: string;
  mocked?: boolean;
  note?: string;
}

/**
 * One historical state of a question. States are appended, never rewritten:
 * an earlier OPEN state remains readable after a candidate answer arrives.
 */
export interface QuestionStateEntry {
  status: "open" | "under-test" | "answered";
  /** ISO timestamp the state was recorded. */
  at: string;
  /** Where this state came from (session, doctrine file, human statement). */
  source: string;
  /** How this state relates to the state before it. */
  relationToPrior: "initial" | "refines" | "answer-candidate" | "supersedes" | "reopens";
  /** Evidence / provenance reference for the state. */
  evidence: string;
  /** The statement recorded at this state, if any. */
  statement?: string;
}

export interface OpenQuestion {
  id: string;
  question: string;
  aboutIds: string[];
  category: "ontology" | "ownership" | "purpose" | "lifecycle" | "constraint" | "dependency";
  status: "open" | "under-test" | "answered";
  whyItMatters: string;
  /** Append-only state history. The first entry is the original state. */
  stateHistory?: QuestionStateEntry[];
  /** Current answer candidate, if one has been recorded. Never a settled answer. */
  answerCandidate?: {
    statement: string;
    at: string;
    source: string;
    evidence: string;
    invariants: string[];
    unresolved: string[];
  };
}

/** Next Pressure: what would most efficiently break the current assumption. */
export interface PressureProbe {
  id: string;
  assumption: string;
  probe: string;
  wouldFalsifyBy: string;
}
