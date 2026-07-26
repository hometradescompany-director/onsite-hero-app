// Property Stewardship Hub — sibling industry projection of Atlas.
//
// Pressure axis: slow, physical, multi-party, continuity-heavy.
// Where Healthcare stresses speed and confidentiality, this hub stresses
// depth of nesting, lifespan, and authority split across parties who do not
// share interests.
//
// Declarative only. No tables, no permissions, no events yet.

import type { IndustryHub } from "../types";

export const PROPERTY_STEWARDSHIP_HUB: IndustryHub = {
  id: "property-stewardship",
  name: "Property Stewardship Hub",
  shortName: "Stewardship",
  tagline: "Long-lived physical identity, held in trust across generations.",
  pressureAxis:
    "Nested physical identity, recurring obligation, degradation over decades, and authority divided between owners, occupants, contractors and regulators.",
  accent: "success",
  status: "declared",

  spine: [
    { id: "property", name: "Property", owns: "The long-lived physical identity and its complete timeline.", emits: ["property.registered", "property.ownership_changed", "property.retired"] },
    { id: "space", name: "Space", owns: "Buildings, levels, rooms — the subdivision of place.", emits: ["space.created", "space.reconfigured", "space.decommissioned"] },
    { id: "asset", name: "Asset", owns: "Components with their own identity, lifespan and warranty.", emits: ["asset.installed", "asset.replaced", "asset.removed"] },
    { id: "event", name: "Event", owns: "Anything that happened to the property or anything within it.", emits: ["property_event.recorded"] },
    { id: "condition", name: "Condition", owns: "Assessed state of a space or asset at a point in time.", emits: ["condition.assessed", "condition.degraded", "condition.restored"] },
    { id: "obligation", name: "Obligation", owns: "Recurring or triggered duties: statutory, contractual, warranty-preserving.", emits: ["obligation.raised", "obligation.due", "obligation.satisfied", "obligation.breached"] },
    { id: "intervention", name: "Intervention", owns: "Work done to satisfy an obligation or arrest degradation.", emits: ["intervention.scheduled", "intervention.completed", "intervention.failed"] },
    { id: "current_state", name: "Current State", owns: "The reconciled present understanding of the whole property.", emits: ["state.recomputed", "state.diverged"] },
  ],

  registries: [
    { kind: "property", name: "Properties", spineStageId: "property", status: "partial", eventPrefix: "property.", description: "First-class long-lived identity. Already live in HTC — reused, not forked.", relatesTo: ["building", "space", "party", "property_event"],
      pressure: "Confirms or refutes HTC's claim that Property is universal rather than trade-shaped. Here it outlives every party attached to it." },
    { kind: "building", name: "Buildings", spineStageId: "space", status: "contract", eventPrefix: "building.", description: "Structure within a property; may exceed or predate current ownership.", relatesTo: ["property", "space", "compliance_obligation"],
      pressure: "Introduces a layer HTC collapsed into Property. Tests whether Place composes recursively or needs explicit nesting depth." },
    { kind: "space", name: "Spaces & Rooms", spineStageId: "space", status: "contract", eventPrefix: "space.", description: "Addressable interior/exterior space with its own condition and obligations.", relatesTo: ["building", "asset", "condition_assessment"],
      pressure: "Thousands of subordinate identities under one root. Tests whether entity_relationships can carry deep hierarchy without a bespoke tree." },
    { kind: "property_asset", name: "Assets & Components", spineStageId: "asset", status: "partial", eventPrefix: "asset.", description: "Boiler, roof covering, wiring loom — each with lifespan, warranty and history.", relatesTo: ["space", "warranty", "maintenance_plan", "defect"],
      pressure: "Asset identity survives replacement of the thing it names. Forces a distinction between identity and instance that HTC never needed." },
    { kind: "party", name: "Owners, Occupants & Contractors", spineStageId: "property", status: "contract", eventPrefix: "party.", description: "Any interested party with a role, term and authority over the property.", relatesTo: ["property", "approval", "obligation"],
      pressure: "Refutes the Customer primitive. A party is a role in a relationship, not a kind of person. Strong candidate for an Atlas-level correction." },
    { kind: "inspection", name: "Inspections", spineStageId: "condition", status: "contract", eventPrefix: "inspection.", description: "Scheduled or triggered observation of condition, by an authorised assessor.", relatesTo: ["space", "property_asset", "condition_assessment", "defect"],
      pressure: "Same shape as a clinical Observation. If both reduce to one contract, Observation is a genuine Atlas primitive." },
    { kind: "defect", name: "Defects", spineStageId: "condition", status: "contract", eventPrefix: "defect.", description: "Identified divergence between expected and actual condition.", relatesTo: ["inspection", "property_asset", "intervention", "compliance_obligation"],
      pressure: "A defect persists whether or not anyone intends to fix it. Tests state that exists without an owning Intent." },
    { kind: "condition_assessment", name: "Condition & Degradation", spineStageId: "condition", status: "contract", eventPrefix: "condition.", description: "Graded state over time, producing degradation curves and forecasts.", relatesTo: ["property_asset", "space", "inspection"],
      pressure: "Requires Time as an interval and a trend, not just a timestamp. The sharpest test of the Time primitive." },
    { kind: "maintenance_plan", name: "Maintenance", spineStageId: "intervention", status: "contract", eventPrefix: "maintenance.", description: "Planned recurring interventions with drift tracking against plan.", relatesTo: ["property_asset", "obligation", "budget"],
      pressure: "Recurrence as a first-class concept. HTC schedules discrete jobs; nothing owns 'every 12 months, forever'." },
    { kind: "compliance_obligation", name: "Compliance Obligations", spineStageId: "obligation", status: "contract", eventPrefix: "obligation.", description: "Statutory and contractual duties with due dates, evidence and breach states.", relatesTo: ["property", "building", "party", "inspection"],
      pressure: "An obligation is imposed externally and cannot be deleted. Tests whether Intent covers duties nobody in the system wanted." },
    { kind: "warranty", name: "Warranties", spineStageId: "obligation", status: "contract", eventPrefix: "warranty.", description: "Conditional guarantee whose validity depends on obligations being met.", relatesTo: ["property_asset", "maintenance_plan", "party"],
      pressure: "Cross-registry conditional validity: a missed maintenance event silently invalidates a warranty. Requires derived state from event absence." },
    { kind: "budget", name: "Budgets & Approvals", spineStageId: "intervention", status: "contract", eventPrefix: "budget.", description: "Spend envelopes and multi-party authorisation thresholds.", relatesTo: ["party", "maintenance_plan", "intervention"],
      pressure: "Authority thresholds held by parties with opposed interests. Extends the approvals layer beyond single-operator assumptions." },
    { kind: "property_event", name: "Property Event History", spineStageId: "event", status: "partial", eventPrefix: "property_event.", description: "The property's complete lifetime timeline, independent of any party.", relatesTo: ["property", "space", "property_asset"],
      pressure: "History must outlive every actor, system and owner. The strongest case for Event as substrate rather than log." },
  ],

  consoles: [
    { id: "stewardship.portfolio", hubId: "property-stewardship", domainId: "operations", name: "Portfolio", purpose: "Every property held, with its reconciled current state.", registryKinds: ["property", "building", "condition_assessment"], subscribedEventPatterns: ["property.*", "condition.*", "state.*"],
      answers: { happening: "Which properties are stable, degrading or in works.", attention: "Properties with breached obligations or unassessed condition.", next: "Inspections and interventions falling due this cycle." } },
    { id: "stewardship.fabric", hubId: "property-stewardship", domainId: "operations", name: "Fabric", purpose: "Spaces, assets and components with lifespan and warranty position.", registryKinds: ["space", "property_asset", "warranty", "defect"], subscribedEventPatterns: ["space.*", "asset.*", "defect.*", "warranty.*"],
      answers: { happening: "What exists, where, and in what condition.", attention: "Assets past expected life or with warranty at risk.", next: "Replacements forecast within the planning horizon." } },
    { id: "stewardship.obligations", hubId: "property-stewardship", domainId: "steward", name: "Obligations", purpose: "Statutory, contractual and warranty-preserving duties.", registryKinds: ["compliance_obligation", "inspection", "maintenance_plan"], subscribedEventPatterns: ["obligation.*", "inspection.*", "maintenance.*"],
      answers: { happening: "Which duties are live and who holds them.", attention: "Overdue or breached obligations and their consequences.", next: "Recurring duties entering their notice window." } },
    { id: "stewardship.parties", hubId: "property-stewardship", domainId: "communications", name: "Parties", purpose: "Owners, occupants, contractors and regulators with their authority.", registryKinds: ["party", "budget"], subscribedEventPatterns: ["party.*", "budget.*", "approval.*"],
      answers: { happening: "Who currently holds which role over which property.", attention: "Approvals blocked or authority gaps on live work.", next: "Terms expiring and authorisations required." } },
    { id: "stewardship.continuity", hubId: "property-stewardship", domainId: "intelligence", name: "Continuity", purpose: "Lifetime timeline, degradation curves and long-horizon forecast.", registryKinds: ["property_event", "condition_assessment", "budget"], subscribedEventPatterns: ["property_event.*", "condition.*", "state.*"],
      answers: { happening: "The property's story to date, independent of owner.", attention: "Periods where history is missing or provenance is thin.", next: "Forecast spend and degradation over 5, 10 and 25 years." } },
  ],

  lexicon: {
    Customer: "Party",
    Job: "Intervention",
    Quote: "Proposed works",
    Invoice: "Certified spend",
    Property: "Property",
    Task: "Obligation",
    SOP: "Maintenance standard",
    Steward: "Stewardship & compliance",
    Note: "Record note",
    Attachment: "Property evidence",
  },

  governanceStressors: [
    "Authority split between parties with opposed interests.",
    "Obligations imposed by regulators who are not system users.",
    "Records that must outlive every current owner and operator.",
    "Warranty validity derived from the absence of an expected event.",
    "Occupant privacy inside an owner-governed identity.",
    "Approval thresholds that change with ownership, not with role.",
  ],
};
