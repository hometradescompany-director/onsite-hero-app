// Healthcare Operations Hub — sibling industry projection of Atlas.
//
// Pressure axis: rapid, human, confidential, consequence-heavy.
// This hub exists to break the substrate, not to demonstrate it. Every
// registry below carries an explicit `pressure` statement naming the
// assumption it is trying to fracture.
//
// Declarative only. No tables, no permissions, no events yet.

import type { IndustryHub } from "../types";

export const HEALTHCARE_HUB: IndustryHub = {
  id: "healthcare",
  name: "Healthcare Operations Hub",
  shortName: "Healthcare",
  tagline: "Continuity of care across changing human state.",
  pressureAxis:
    "Confidentiality, professional boundaries, evidence provenance, critical escalation, and state that changes faster than any procedure can be written.",
  accent: "info",
  status: "declared",

  spine: [
    { id: "patient", name: "Patient", owns: "The person — a sovereign human identity with continuity across every encounter.", emits: ["patient.registered", "patient.identity_merged", "patient.state_changed"] },
    { id: "encounter", name: "Encounter", owns: "A bounded interaction between a patient and a care system.", emits: ["encounter.opened", "encounter.closed", "encounter.transferred"] },
    { id: "observation", name: "Observation", owns: "A measured or witnessed fact about the patient at a point in time.", emits: ["observation.recorded", "observation.amended", "observation.disputed"] },
    { id: "decision", name: "Decision", owns: "A clinical judgement, its reasoning, and its author.", emits: ["decision.proposed", "decision.authorised", "decision.declined", "decision.reversed"] },
    { id: "intervention", name: "Intervention", owns: "An action taken on the patient's behalf.", emits: ["intervention.ordered", "intervention.administered", "intervention.aborted"] },
    { id: "outcome", name: "Outcome", owns: "What actually happened after the intervention.", emits: ["outcome.observed", "outcome.reconciled"] },
    { id: "continuity", name: "Continuity", owns: "Preservation of understanding across handover, shift, facility and time.", emits: ["handover.initiated", "handover.accepted", "continuity.gap_detected"] },
  ],

  registries: [
    { kind: "patient", name: "Patients", spineStageId: "patient", status: "contract", eventPrefix: "patient.", description: "Sovereign human identity. Never merged without provenance and authority.", relatesTo: ["encounter", "consent", "care_team", "clinical_record"],
      pressure: "HTC assumes an identity's state is edited. A patient's state changes independently of the system observing it. Tests whether Registry can hold identity whose truth is external." },
    { kind: "encounter", name: "Encounters", spineStageId: "encounter", status: "contract", eventPrefix: "encounter.", description: "Bounded episode of care. The clinical analogue of a Job — and a test of that analogy.", relatesTo: ["patient", "facility", "care_team", "observation"],
      pressure: "Directly stresses open contradiction #2 (Job/Quote/Invoice/Project identity). If Encounter is one identity with lifecycle states, HTC's four-identity split is a construction artefact." },
    { kind: "clinical_observation", name: "Clinical Observations", spineStageId: "observation", status: "contract", eventPrefix: "observation.", description: "Immutable measured fact with author, instrument, time and confidence.", relatesTo: ["patient", "encounter", "device", "clinical_record"],
      pressure: "Observations are never updated, only superseded or disputed. Tests whether the event spine can serve as the sole history mechanism without mutable rows." },
    { kind: "clinical_decision", name: "Clinical Decisions", spineStageId: "decision", status: "contract", eventPrefix: "decision.", description: "Judgement + reasoning + authorising clinician + evidence set.", relatesTo: ["clinical_observation", "intervention", "care_team", "escalation"],
      pressure: "Requires reasoning to be first-class and attributable. HTC has no registry that stores why a decision was made — only that it was." },
    { kind: "intervention", name: "Interventions & Medications", spineStageId: "intervention", status: "contract", eventPrefix: "intervention.", description: "Ordered and administered actions, including medication with dose, route and time.", relatesTo: ["clinical_decision", "patient", "care_team", "outcome"],
      pressure: "Irreversible actions. Tests the Kernel claim that events are 'reversible where appropriate' — here they are explicitly not." },
    { kind: "care_team", name: "Care Teams", spineStageId: "encounter", status: "contract", eventPrefix: "care_team.", description: "Multiple professional stewards around one person, with rotating membership.", relatesTo: ["patient", "encounter", "handover"],
      pressure: "Multiple simultaneous stewards over one identity. C12 (Fractal Sovereignty) assumes one steward per domain — this is the counter-case." },
    { kind: "facility", name: "Facilities & Rooms", spineStageId: "encounter", status: "contract", eventPrefix: "facility.", description: "Physical place a patient occupies, with capacity and capability constraints.", relatesTo: ["encounter", "patient"],
      pressure: "Confirms Place as a primitive independent of Property. If Facility needs nothing HTC's Property lacks, Place is universal." },
    { kind: "escalation", name: "Escalations", spineStageId: "decision", status: "contract", eventPrefix: "escalation.", description: "Time-bound demand for higher authority attention, with expiry and fallback.", relatesTo: ["clinical_decision", "care_team", "patient"],
      pressure: "The strongest argument yet for Salience as a primitive: escalation is selection with a deadline and a consequence for non-selection." },
    { kind: "consent", name: "Consent & Access Authority", spineStageId: "patient", status: "contract", eventPrefix: "consent.", description: "Who may know what about whom, granted by the subject, revocable, time-bounded.", relatesTo: ["patient", "care_team", "clinical_record"],
      pressure: "Capability granted by the data subject rather than the operator. HTC's permission layer has no concept of the governed party granting the capability." },
    { kind: "handover", name: "Handover & Continuity", spineStageId: "continuity", status: "contract", eventPrefix: "handover.", description: "Explicit transfer of responsibility with acknowledgement and gap detection.", relatesTo: ["care_team", "encounter", "patient"],
      pressure: "Continuity as an owned responsibility. Directly tests C11 discontinuity semantics with a human failure mode." },
    { kind: "clinical_record", name: "Clinical Evidence & Audit", spineStageId: "continuity", status: "contract", eventPrefix: "clinical_record.", description: "Provenance-complete, legally durable record of who knew what, when.", relatesTo: ["patient", "clinical_observation", "clinical_decision"],
      pressure: "Provenance becomes legally binding rather than merely useful. Tests whether registry_provenance is sufficient as designed." },
  ],

  consoles: [
    { id: "healthcare.floor", hubId: "healthcare", domainId: "operations", name: "Floor", purpose: "Live state of every patient under this team's responsibility.", registryKinds: ["patient", "encounter", "clinical_observation", "facility"], subscribedEventPatterns: ["patient.*", "encounter.*", "observation.*"],
      answers: { happening: "Who is here, in what state, under whose care.", attention: "Deteriorating observations and unacknowledged escalations.", next: "Due interventions and rounds within the shift window." } },
    { id: "healthcare.decisions", hubId: "healthcare", domainId: "operations", name: "Decisions", purpose: "Proposed, authorised and reversed clinical judgements with their evidence.", registryKinds: ["clinical_decision", "intervention", "escalation"], subscribedEventPatterns: ["decision.*", "intervention.*", "escalation.*"],
      answers: { happening: "Which decisions are open and who owns them.", attention: "Decisions awaiting authority past their escalation window.", next: "Interventions ordered but not yet administered." } },
    { id: "healthcare.continuity", hubId: "healthcare", domainId: "communications", name: "Continuity", purpose: "Handover, shift boundaries and detected gaps in understanding.", registryKinds: ["handover", "care_team", "clinical_record"], subscribedEventPatterns: ["handover.*", "care_team.*", "continuity.*"],
      answers: { happening: "Which responsibilities have transferred and been accepted.", attention: "Gaps where responsibility was released but never accepted.", next: "Upcoming handovers and the summaries they require." } },
    { id: "healthcare.authority", hubId: "healthcare", domainId: "steward", name: "Authority", purpose: "Consent, confidentiality boundaries and access audit.", registryKinds: ["consent", "clinical_record"], subscribedEventPatterns: ["consent.*", "clinical_record.*", "permission.*"],
      answers: { happening: "Who currently holds access to whose record, and why.", attention: "Access exercised without a live consent basis.", next: "Consents expiring, and reviews owed." } },
    { id: "healthcare.evidence", hubId: "healthcare", domainId: "intelligence", name: "Evidence", purpose: "Observation quality, provenance completeness and outcome reconciliation.", registryKinds: ["clinical_observation", "clinical_record"], subscribedEventPatterns: ["observation.*", "outcome.*"],
      answers: { happening: "What the system currently believes and on what basis.", attention: "Disputed or unsourced observations informing live decisions.", next: "Outcomes awaiting reconciliation against the decision that caused them." } },
  ],

  lexicon: {
    Customer: "Patient",
    Job: "Encounter",
    Quote: "Care plan",
    Invoice: "Episode billing",
    Property: "Facility",
    Task: "Order",
    SOP: "Clinical protocol",
    Steward: "Governance & clinical safety",
    Note: "Clinical note",
    Attachment: "Clinical evidence",
  },

  governanceStressors: [
    "Access authority granted by the data subject, not the operator.",
    "Multiple concurrent professional stewards over a single identity.",
    "Break-glass access that must be permitted, logged and later justified.",
    "Irreversible interventions — no compensating event exists.",
    "Confidentiality that survives identity merge and record export.",
    "Escalation with a deadline where silence is itself a failure event.",
  ],
};
