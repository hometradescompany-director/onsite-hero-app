// Ecology Stewardship Hub — sibling industry projection of Atlas.
//
// Pressure axis: systems that evolve without human ownership.
//
// Healthcare stresses speed and confidentiality. Property Stewardship stresses
// nesting and lifespan. Ecology stresses something neither can reach: an
// identity nobody owns, nobody authored, and nobody fully understands, over
// horizons longer than the institutions observing it.
//
// The spine deliberately places Intervention second-to-last. Atlas does not
// assume humans improve nature. It assumes every intervention creates
// uncertainty, and that uncertainty is a first-class record.
//
// Declarative only. No tables, no permissions, no events yet.

import type { IndustryHub } from "../types";

export const ECOLOGY_HUB: IndustryHub = {
  id: "ecology",
  name: "Ecology Stewardship Hub",
  shortName: "Ecology",
  tagline: "Understand the system well enough that improvement does not become destruction.",
  pressureAxis:
    "Unowned, self-evolving systems observed over decades with incomplete knowledge, competing hypotheses, irreversible consequences, and no assumption that intervention is beneficial.",
  accent: "success",
  status: "declared",

  spine: [
    { id: "biome", name: "Biome", owns: "The broadest ecological identity — climate, soil and community regime.", emits: ["biome.declared", "biome.reclassified"] },
    { id: "landscape", name: "Landscape", owns: "A bounded tract with its own topography, tenure and disturbance history.", emits: ["landscape.declared", "landscape.boundary_revised"] },
    { id: "watershed", name: "Watershed", owns: "Water's path: catchment, flow, recharge and discharge.", emits: ["watershed.declared", "watershed.flow_recorded", "watershed.recharge_estimated"] },
    { id: "habitat", name: "Habitat", owns: "Structural conditions that permit particular life to persist.", emits: ["habitat.mapped", "habitat.degraded", "habitat.recovered"] },
    { id: "species", name: "Species", owns: "Taxonomic identity independent of any place it is found.", emits: ["species.registered", "species.status_changed"] },
    { id: "population", name: "Population", owns: "A species instance in a place, with abundance and trajectory.", emits: ["population.counted", "population.declined", "population.recovered"] },
    { id: "observation", name: "Observation", owns: "A witnessed fact: author, instrument, method, confidence. Never mutable.", emits: ["observation.recorded", "observation.superseded", "observation.disputed"] },
    { id: "trend", name: "Trend", owns: "Derived direction over interval — never a fact, always a reading.", emits: ["trend.computed", "trend.reversed", "trend.invalidated"] },
    { id: "intervention", name: "Intervention", owns: "A proposed or enacted change, born inside incubation.", emits: ["intervention.proposed", "intervention.incubating", "intervention.trialled", "intervention.graduated", "intervention.halted", "intervention.reversed"] },
    { id: "outcome", name: "Outcome", owns: "What actually happened, including the effects nobody predicted.", emits: ["outcome.observed", "outcome.contradicts_hypothesis", "outcome.unattributable"] },
  ],

  registries: [
    { kind: "biome", name: "Biomes", spineStageId: "biome", status: "contract", eventPrefix: "biome.", description: "Regime-level ecological identity that no party owns or created.", relatesTo: ["landscape", "species", "climate_signal"],
      pressure: "An identity with no author, no owner and no operator. Tests whether Registry requires a responsible party or merely a responsible steward." },
    { kind: "landscape", name: "Landscapes", spineStageId: "landscape", status: "contract", eventPrefix: "landscape.", description: "Bounded tract with tenure, disturbance history and management regime.", relatesTo: ["biome", "watershed", "habitat", "party"],
      pressure: "Boundaries are analytic, contested and revisable. Tests whether Place tolerates identity whose extent is itself a hypothesis." },
    { kind: "watershed", name: "Watersheds", spineStageId: "watershed", status: "contract", eventPrefix: "watershed.", description: "Catchment, surface flow, infiltration and aquifer recharge relationships.", relatesTo: ["landscape", "aquifer", "observation", "intervention"],
      pressure: "Cause and effect separated by decades to millennia. The sharpest possible test of Time as interval, lag and trend rather than timestamp." },
    { kind: "aquifer", name: "Aquifers & Groundwater", spineStageId: "watershed", status: "contract", eventPrefix: "aquifer.", description: "Subsurface water bodies, recharge zones and extraction pressure (e.g. Great Artesian Basin).", relatesTo: ["watershed", "unknown", "intervention", "observation"],
      pressure: "A system whose internal structure is largely inferred. Forces Provenance to carry inference method, not just author." },
    { kind: "habitat", name: "Habitats", spineStageId: "habitat", status: "contract", eventPrefix: "habitat.", description: "Structural condition classes that permit particular assemblages to persist.", relatesTo: ["landscape", "species", "population", "condition"],
      pressure: "Condition without an owner and without an obligation. Tests state that exists with no Intent attached to it." },
    { kind: "species", name: "Species", spineStageId: "species", status: "contract", eventPrefix: "species.", description: "Taxonomic identity, conservation status, functional role.", relatesTo: ["population", "habitat", "interaction"],
      pressure: "Identity defined by consensus that periodically re-splits and re-merges. Direct pressure on the Thing-vs-Catalog registry overload question." },
    { kind: "population", name: "Populations", spineStageId: "population", status: "contract", eventPrefix: "population.", description: "Species-in-place with abundance, trajectory and genetic isolation.", relatesTo: ["species", "habitat", "observation", "trend"],
      pressure: "Identity that can go extinct and later be reintroduced. Tests continuity across a genuine gap in existence." },
    { kind: "interaction", name: "Ecological Interactions", spineStageId: "habitat", status: "contract", eventPrefix: "interaction.", description: "Predation, pollination, competition, mycorrhizal exchange — the edges that are the system.", relatesTo: ["species", "population", "habitat"],
      pressure: "Here the relationships ARE the entity. Strongest available evidence that Relationship is substrate, not a join." },
    { kind: "observation", name: "Observations", spineStageId: "observation", status: "contract", eventPrefix: "observation.", description: "Witnessed fact with author, instrument, method, confidence and supersession chain.", relatesTo: ["population", "habitat", "watershed", "trend"],
      pressure: "Confirms the third sibling case for Observation as an Atlas primitive distinct from Event: an Event happened; an Observation was claimed." },
    { kind: "climate_signal", name: "Climate & Disturbance Signals", spineStageId: "trend", status: "contract", eventPrefix: "climate.", description: "Rainfall, temperature, fire, flood and drought series feeding every trend.", relatesTo: ["biome", "watershed", "trend"],
      pressure: "Exogenous events nobody in the system caused or can prevent. Tests events with no actor and no attributable intent." },
    { kind: "trend", name: "Trends", spineStageId: "trend", status: "contract", eventPrefix: "trend.", description: "Derived directional readings with method, window and confidence attached.", relatesTo: ["observation", "population", "climate_signal"],
      pressure: "A derived value that must never be mistaken for a fact. Tests whether Projection is enforceable at the data layer, not just conceptually." },
    { kind: "hypothesis", name: "Hypotheses", spineStageId: "intervention", status: "contract", eventPrefix: "hypothesis.", description: "Competing explanations and competing proposed interventions, held simultaneously.", relatesTo: ["intervention", "evidence", "unknown", "leverage"],
      pressure: "Superposition: several mutually exclusive futures kept alive on purpose. Nothing in HTC can hold contradiction as a valid state." },
    { kind: "evidence", name: "Evidence", spineStageId: "outcome", status: "contract", eventPrefix: "evidence.", description: "Graded support for or against a hypothesis, with source, strength and transferability.", relatesTo: ["hypothesis", "observation", "outcome"],
      pressure: "Evidence gathered elsewhere may not transfer here. Forces Provenance to carry locality and applicability, not only origin." },
    { kind: "unknown", name: "Unknowns", spineStageId: "intervention", status: "contract", eventPrefix: "unknown.", description: "Named gaps: critical assumptions, unknown interactions, missing monitoring, halt conditions.", relatesTo: ["hypothesis", "intervention", "aquifer", "leverage"],
      pressure: "A registry of what is NOT known, with identity and history. Nothing in Atlas currently gives absence of knowledge an identity." },
    { kind: "leverage", name: "Leverage", spineStageId: "intervention", status: "contract", eventPrefix: "leverage.", description: "Multi-dimensional scoring of an intervention: gains, costs, reversibility, confidence, evidence quality.", relatesTo: ["hypothesis", "intervention", "unknown", "outcome"],
      pressure: "Ranking under acknowledged ignorance. Salience with consequence — and the first case where a high score must be able to LOWER priority." },
    { kind: "intervention", name: "Interventions", spineStageId: "intervention", status: "contract", eventPrefix: "intervention.", description: "Proposed or enacted change. Begins life incubating; graduates only on evidence and reversibility.", relatesTo: ["hypothesis", "leverage", "unknown", "outcome", "landscape"],
      pressure: "Some interventions are irreversible. Confirms the Kernel needs an explicit irreversibility class with no compensating event." },
    { kind: "monitoring", name: "Monitoring Commitments", spineStageId: "outcome", status: "contract", eventPrefix: "monitoring.", description: "Obligations to keep watching after an intervention, with halt thresholds.", relatesTo: ["intervention", "observation", "unknown"],
      pressure: "A duty owed to a system that cannot enforce it. Obligation without a counterparty who can complain." },
    { kind: "outcome", name: "Outcomes", spineStageId: "outcome", status: "contract", eventPrefix: "outcome.", description: "Observed effects, including unpredicted and unattributable ones, fed back to hypotheses.", relatesTo: ["intervention", "evidence", "hypothesis", "trend"],
      pressure: "Effects that cannot be attributed to any cause still matter. Tests whether the event spine tolerates consequence without causation." },
  ],

  consoles: [
    { id: "ecology.state", hubId: "ecology", domainId: "intelligence", name: "System State", purpose: "The reconciled present reading of biome, landscape, watershed and habitat.", registryKinds: ["biome", "landscape", "watershed", "habitat", "trend"], subscribedEventPatterns: ["observation.*", "trend.*", "climate.*"],
      answers: { happening: "Condition and direction of each landscape and catchment.", attention: "Where trends reversed, or where readings rest on thin evidence.", next: "Observation gaps that must be filled before anything is decided." } },
    { id: "ecology.life", hubId: "ecology", domainId: "operations", name: "Life", purpose: "Species, populations and the interactions that hold them together.", registryKinds: ["species", "population", "interaction", "habitat"], subscribedEventPatterns: ["population.*", "species.*", "interaction.*"],
      answers: { happening: "Which populations are stable, declining or recovering.", attention: "Declines with no observed cause, and interactions at risk of collapse.", next: "Surveys due, and populations approaching thresholds." } },
    { id: "ecology.superposition", hubId: "ecology", domainId: "strategy", name: "Superposition", purpose: "Competing futures held open until evidence justifies collapse.", registryKinds: ["hypothesis", "evidence", "unknown", "leverage"], subscribedEventPatterns: ["hypothesis.*", "evidence.*", "unknown.*", "leverage.*"],
      answers: { happening: "Which futures are currently alive for this landscape.", attention: "Hypotheses whose critical assumptions remain untested.", next: "The cheapest observation that would most reduce uncertainty." } },
    { id: "ecology.leverage", hubId: "ecology", domainId: "strategy", name: "Leverage", purpose: "Where intervention could increase long-term ecological coherence.", registryKinds: ["leverage", "intervention", "unknown"], subscribedEventPatterns: ["leverage.*", "intervention.*"],
      answers: { happening: "Scored candidate interventions across every benefit dimension.", attention: "High-gain candidates carrying irreversible or unknown risk.", next: "Reversible trials that would raise confidence without committing." } },
    { id: "ecology.incubation", hubId: "ecology", domainId: "steward", name: "Incubation", purpose: "Every intervention's passage from proposal to protocol, or to rejection.", registryKinds: ["intervention", "monitoring", "unknown", "evidence"], subscribedEventPatterns: ["intervention.*", "monitoring.*", "evidence.*"],
      answers: { happening: "What is incubating, trialling, halted or graduated.", attention: "Trials past a halt threshold, or monitoring commitments in arrears.", next: "Which questions must be answered before anything graduates." } },
    { id: "ecology.outcomes", hubId: "ecology", domainId: "intelligence", name: "Outcomes", purpose: "What actually happened, fed back against what was predicted.", registryKinds: ["outcome", "evidence", "hypothesis", "trend"], subscribedEventPatterns: ["outcome.*", "trend.*"],
      answers: { happening: "Observed effects of every enacted intervention.", attention: "Outcomes that contradict the hypothesis that justified the work.", next: "Hypotheses due for revision, and interventions due for reversal." } },
  ],

  lexicon: {
    Customer: "Party (custodian, landholder, regulator, community)",
    Job: "Intervention",
    Quote: "Proposed intervention",
    Invoice: "Cost of stewardship",
    Property: "Landscape",
    Task: "Monitoring commitment",
    SOP: "Graduated protocol",
    Steward: "Ecological steward",
    Note: "Field note",
    Attachment: "Survey evidence",
  },

  governanceStressors: [
    "The governed system cannot consent, complain, or grant capability.",
    "Consequences arrive decades after the act that caused them.",
    "Some interventions have no compensating event — irreversibility must be a class, not a warning.",
    "Evidence gathered in one landscape may be invalid in the next.",
    "Competing hypotheses must be held simultaneously without the system pretending to know.",
    "Absence of knowledge must be recorded with the same rigour as knowledge.",
    "A steward's authority is delegated by institutions that outlive neither the system nor the effects.",
    "High leverage must raise the evidentiary bar, not lower it.",
  ],
};
