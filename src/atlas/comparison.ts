// Atlas — sibling comparison findings.
//
// The five questions the sibling hubs exist to answer. This file is the
// machine-readable form of COMPARISON.md and feeds the Comparison report
// console. Findings are observations, not doctrine: nothing here amends the
// constitution until it survives the Five-Gate Gauntlet.

export type FindingKind =
  | "survived"
  | "forked"
  | "failed"
  | "new-abstraction"
  | "incubating";

export const FINDING_KIND_LABEL: Record<FindingKind, string> = {
  survived: "Survived all three",
  forked: "Required an industry fork",
  failed: "Failed under comparison",
  "new-abstraction": "New Atlas-level abstraction needed",
  incubating: "Remains incubating",
};

export interface ComparisonFinding {
  kind: FindingKind;
  subject: string;
  detail: string;
  /** Hubs that produced the evidence. */
  evidence: string[];
}

export const COMPARISON_FINDINGS: ComparisonFinding[] = [
  // 1. Which HTC assumptions survived both new implementations.
  { kind: "survived", subject: "Event as substrate", evidence: ["healthcare", "property-stewardship"],
    detail: "Immutable clinical observations and 25-year property timelines both reduce to timestamped, attributed events. No sibling needed a second history mechanism." },
  { kind: "survived", subject: "Registry contract (identity, history, provenance, relationships, emits, subscribes, audit)", evidence: ["healthcare", "property-stewardship"],
    detail: "All 24 sibling registries were declarable through the existing seven duties without adding a duty." },
  { kind: "survived", subject: "Relationship engine over bespoke join tables", evidence: ["property-stewardship"],
    detail: "Property → Building → Space → Asset nesting expresses as edges with attributes. No tree table required." },
  { kind: "survived", subject: "Place as first-class identity", evidence: ["healthcare", "property-stewardship"],
    detail: "Facility/Room and Property/Space are the same primitive. HTC's Property-as-first-class was not a trade artefact." },
  { kind: "survived", subject: "Procedure (SOP) as a generative record", evidence: ["healthcare", "property-stewardship"],
    detail: "Clinical protocol and maintenance standard both generate work, evidence requirements and acceptance criteria — as SOPs do in HTC." },
  { kind: "survived", subject: "Finance as a module, never a Domain", evidence: ["healthcare", "property-stewardship"],
    detail: "Episode billing and certified spend attach to existing spines. Neither industry made money a governance boundary." },

  // 2. Which components required industry-specific forks.
  { kind: "forked", subject: "Today / home console", evidence: ["healthcare", "property-stewardship"],
    detail: "Salience horizon differs by orders of magnitude: shift-level deterioration vs multi-decade degradation. Same primitives, incompatible projections." },
  { kind: "forked", subject: "Bottom navigation tab set", evidence: ["healthcare", "property-stewardship"],
    detail: "Tabs are a Projection of a hub's spine. Hard-coded HTC tabs in AppShell are the single clearest coupling found." },
  { kind: "forked", subject: "Pricing engine, assemblies, supplier hub", evidence: ["healthcare"],
    detail: "No clinical analogue. Stewardship replaces markup with budget envelopes and approval thresholds." },
  { kind: "forked", subject: "Continuity spine", evidence: ["healthcare", "property-stewardship"],
    detail: "Intentional fork. If spines converged, the hubs would be skins." },
  { kind: "forked", subject: "Domain-resident specialist agents", evidence: ["healthcare"],
    detail: "Trade Assistant does not transfer. Agent lifecycle (C6) may; this specialist does not." },

  // 3. Which supposed universal primitives failed under comparison.
  { kind: "failed", subject: "Customer", evidence: ["property-stewardship", "healthcare"],
    detail: "A customer is a role in a relationship, not a kind of identity. Stewardship needs Party (owner/occupant/contractor/regulator, each with term and authority); Healthcare needs Patient plus payer plus next-of-kin. Customer is an HTC projection masquerading as a primitive." },
  { kind: "failed", subject: "Operator-granted Capability", evidence: ["healthcare"],
    detail: "Consent inverts the grantor: the governed party grants access, revocably and with expiry. The current permission layer has no vocabulary for this." },
  { kind: "failed", subject: "Reversible-where-appropriate events", evidence: ["healthcare"],
    detail: "An administered medication has no compensating event. The Kernel's reversibility clause needs an explicit irreversibility class." },
  { kind: "failed", subject: "One steward per domain (C12)", evidence: ["healthcare"],
    detail: "A care team is many concurrent professional stewards over one identity. C12's single-steward default is construction-shaped." },
  { kind: "failed", subject: "Quote / Job / Invoice / Project as four identities", evidence: ["healthcare"],
    detail: "Encounter is one identity with lifecycle states and still supports proposal, execution and billing. Strong evidence for contradiction #2 resolving toward a single Engagement identity." },
  { kind: "failed", subject: "Time as timestamp", evidence: ["property-stewardship"],
    detail: "Degradation requires intervals, recurrence and trend. Timestamps cannot express 'every 12 months, forever' or a lifespan curve." },

  // 4. Which new Atlas-level abstractions became necessary.
  { kind: "new-abstraction", subject: "Party / Role-in-relationship", evidence: ["property-stewardship", "healthcare"],
    detail: "Replaces Customer. An identity holds roles over other identities, each with term, authority and interest. Passes Independent Rediscovery in both siblings." },
  { kind: "new-abstraction", subject: "Obligation", evidence: ["property-stewardship", "healthcare"],
    detail: "A duty that exists whether or not any identity intends it — statutory compliance, escalation deadlines. Intent cannot express duties nobody wanted. Candidate Policy-layer primitive." },
  { kind: "new-abstraction", subject: "Observation as distinct from Event", evidence: ["healthcare", "property-stewardship"],
    detail: "Clinical observation and property inspection share one contract: witnessed fact, author, instrument, confidence, supersedable but never mutable. Currently collapsed into Event." },
  { kind: "new-abstraction", subject: "Salience with consequence", evidence: ["healthcare"],
    detail: "Escalation is selection with a deadline where silence is itself a failure event. The strongest case yet for ratifying Salience — but as Policy, since the consequence is governance." },
  { kind: "new-abstraction", subject: "Recurrence", evidence: ["property-stewardship"],
    detail: "Possibly a projection of Time + Obligation rather than a primitive. Must fail the Removability gate before being taken seriously." },

  // 5. Which decisions should remain incubating.
  { kind: "incubating", subject: "Domain vs Console (contradiction #1)", evidence: ["healthcare", "property-stewardship"],
    detail: "Both siblings mapped onto Domain/Console without protest — which is weak evidence, not resolution. Do not extract the console layer into shared runtime yet." },
  { kind: "incubating", subject: "AI Memory (contradiction #3)", evidence: ["healthcare"],
    detail: "Clinical continuity makes the authoritative-vs-reconstructed question urgent, but urgency is not resolution. C12 stays gated." },
  { kind: "incubating", subject: "Registry overload (Thing vs Catalog)", evidence: ["property-stewardship"],
    detail: "Asset identity surviving replacement of the physical instance sharpens the split. Still Stage Two research — no schema work assuming one primitive." },
  { kind: "incubating", subject: "Customer portal → external party portal", evidence: ["healthcare", "property-stewardship"],
    detail: "Patient portal and owner portal are plainly the same pattern. Extraction contract does not exist; leave duplicated." },
  { kind: "incubating", subject: "Document intake as universal relationship resolver", evidence: ["healthcare", "property-stewardship"],
    detail: "Referral letters and inspection reports fit the pattern. Hold — generalising the extractor now would freeze a construction-shaped schema." },
  { kind: "incubating", subject: "Identity Coherence Budget fragile band", evidence: ["healthcare"],
    detail: "Care-team overload is the clearest discontinuity example available, but the fragile-band `hold` recommendation remains unresolved. Evaluator unchanged." },

  // Ecology sibling — unowned, self-evolving systems.
  { kind: "survived", subject: "Event + Observation as substrate under decade-scale lag", evidence: ["ecology"],
    detail: "Field surveys, rainfall series and intervention trials all reduce to attributed, timestamped records. No third history mechanism was needed even across 1,000-year recharge horizons." },
  { kind: "survived", subject: "Relationship as substrate", evidence: ["ecology"],
    detail: "Predation, pollination and mycorrhizal exchange ARE the ecosystem. The strongest available evidence that Relationship is a primitive rather than a join table." },
  { kind: "failed", subject: "Registry requires a responsible owning party", evidence: ["ecology"],
    detail: "A biome has no author, owner or operator, and cannot grant or revoke capability. Registries need a steward, not an owner — and the governed identity may be unable to consent at all." },
  { kind: "failed", subject: "Every action has a compensating event", evidence: ["ecology", "healthcare"],
    detail: "A cleared old-growth stand and an administered medication share the property: no reversal exists. Irreversibility must be an explicit Kernel class, declared before the act." },
  { kind: "failed", subject: "Salience ranks toward action", evidence: ["ecology"],
    detail: "Ecological leverage inverts it: the higher the potential leverage, the higher the evidentiary bar. A high score must be able to LOWER readiness to act." },
  { kind: "new-abstraction", subject: "Unknown (absence of knowledge as identity)", evidence: ["ecology"],
    detail: "Critical assumptions, unknown interactions, missing monitoring and halt conditions need identity, history and provenance. Atlas records what is known and silently omits what is not." },
  { kind: "new-abstraction", subject: "Hypothesis / superposition", evidence: ["ecology"],
    detail: "Several mutually exclusive futures held open on purpose, collapsing only when confidence crosses a threshold. Contradiction as a valid governed state has no expression anywhere in Atlas." },
  { kind: "new-abstraction", subject: "Provenance carrying inference method, locality and transferability", evidence: ["ecology"],
    detail: "Aquifer structure is inferred, not observed, and evidence from one landscape may be invalid in the next. Origin and author are insufficient." },
  { kind: "incubating", subject: "The Steward\'s First Law", evidence: ["ecology"],
    detail: "\"The first responsibility of a steward is not to improve a system, but to understand it well enough that improvement does not become destruction.\" Candidate for inheritance by every hub. Not ratified." },
];

export function findingsOfKind(kind: FindingKind) {
  return COMPARISON_FINDINGS.filter((f) => f.kind === kind);
}
