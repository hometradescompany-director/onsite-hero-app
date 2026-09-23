// Explicit seed transition records.
//
// A transition records a human-authored state change or authority grant. It is
// evidence of a decision, not a runtime permission token. Runtime execution,
// spending, deployment and provider calls remain subject to their own gates.

export type SeedTransitionKind =
  | "establishment"
  | "capability_authorisation"
  | "incubation_authorisation";

export interface SeedTransitionRecord {
  /** Stable append-only id. Never reused. */
  id: string;
  /** Seed identity affected by the transition. */
  seedId: string;
  /** Semantic type of transition. */
  kind: SeedTransitionKind;
  /** ISO date of the human decision. */
  decidedAt: string;
  /** Accountable human decision actor. */
  decisionActor: string;
  /** Institutional continuity holder. */
  continuingSteward: string;
  /** Provenance pointer for the decision. */
  source: string;
  /** Capabilities explicitly authorised by this transition. */
  authorisedCapabilities: readonly string[];
  /** Boundaries that remain explicitly withheld. */
  withheld: readonly string[];
  /** Human-readable interpretation. */
  statement: string;
}

export const SEED_TRANSITIONS: readonly SeedTransitionRecord[] = [
  {
    id: "TRANS-COUNCIL-ESTABLISH-2026-09-14",
    seedId: "seed.council-v0",
    kind: "establishment",
    decidedAt: "2026-09-14",
    decisionActor: "Jarrod Cobb",
    continuingSteward: "Endless Technologies",
    source: "docs/integration/council-v0-implementation-receipt-2026-09-14.md",
    authorisedCapabilities: [
      "bounded advisory council surface",
      "provider-independent seat declarations",
      "evidenced Lovable AI Gateway transport for supported seats",
      "provenance-preserving transcript and partial-result handling",
    ],
    withheld: [
      "Authority over Atlas, repositories, deployment, security actions or truth ownership",
      "Silent activation of unavailable seats or undeclared providers",
      "Data mutation, impersonation or spending outside existing Cloud budget controls",
      "Any reinterpretation of the Ethical Review Panel or Mythic Senate",
    ],
    statement:
      "Council/v0 is established as a bounded advisory implementation. Establishment does not imply authority outside the capabilities listed here.",
  },
  {
    id: "TRANS-COUNCIL-CAPAUTH-2026-09-14",
    seedId: "seed.council-v0",
    kind: "capability_authorisation",
    decidedAt: "2026-09-14",
    decisionActor: "Jarrod Cobb",
    continuingSteward: "Endless Technologies",
    source: "docs/integration/council-v0-implementation-receipt-2026-09-14.md",
    authorisedCapabilities: [
      "advisory fan-out within the bounded Council/v0 contract",
      "partial results with explicit unavailable standing",
    ],
    withheld: [
      "Any execution capability not separately represented and authorised",
      "Any provider or credential path not evidenced by the repository",
    ],
    statement:
      "Capability authorisation is explicit and narrower than establishment: Council may advise through evidenced transports, but may not infer new authority from seat membership or connectivity.",
  },
  {
    id: "TRANS-GCP-INCUBATION-2026-08-18",
    seedId: "seed.google-cloud-incubation",
    kind: "incubation_authorisation",
    decidedAt: "2026-08-18",
    decisionActor: "Jarrod Cobb",
    continuingSteward: "Endless Technologies",
    source: "mem/changes/POST-PR5-GOOGLE-CLOUD-SEED-INCUBATION-2026-08-18.md",
    authorisedCapabilities: [
      "prepare a bounded Google Cloud research/incubation run",
      "verify promotional-credit envelope and eligible services",
      "build seed inventory and reproducible research manifests before compute spend",
    ],
    withheld: [
      "Any cloud execution before the retained execution gate is satisfied",
      "Any cash spend beyond the verified promotional-credit envelope without explicit approval",
      "Any automatic promotion of research output into doctrine, truth or deployment state",
      "Any silent private-data ingestion or cross-product authority",
    ],
    statement:
      "Google Cloud incubation is an accepted direction with execution and spending still gated. This transition authorises preparation and governed incubation only; it activates no resource by itself.",
  },
  {
    id: "TRANS-PROVENANCE-RECEIVER-ESTABLISH-2026-09-19",
    seedId: "seed.live-account-provenance-receiver",
    kind: "establishment",
    decidedAt: "2026-09-19",
    decisionActor: "Jarrod Cobb",
    continuingSteward: "Endless Technologies",
    source: "docs/integration/live-account-provenance-hand-2026-09-18.md#identity-reconciliation-2026-09-19",
    authorisedCapabilities: [
      "receive one explicitly delivered completed conversation turn through the authenticated server-to-server hook",
      "write exact raw turn bytes to the existing private Cloud Storage raw-custody adapter",
      "emit one idempotent self_provenance.chat_turn_captured receipt through the existing event spine",
    ],
    withheld: [
      "Any claim that Conversation-as-Graph is implemented or promoted",
      "Any automatic ChatGPT-account source bridge or account-wide capture claim",
      "Deployment, credential creation, IAM widening, quota changes or spending authority",
      "Semantic interpretation, truth ownership, agentic action or provider authority",
    ],
    statement:
      "Reconciles the already-observed bounded receiver under its own identity. It does not create new runtime, connect the missing source bridge, or alter the standing of Conversation-as-Graph.",
  },
] as const;

export function transitionsForSeed(seedId: string): SeedTransitionRecord[] {
  return SEED_TRANSITIONS.filter((transition) => transition.seedId === seedId);
}

export function transitionById(id: string): SeedTransitionRecord | undefined {
  return SEED_TRANSITIONS.find((transition) => transition.id === id);
}
