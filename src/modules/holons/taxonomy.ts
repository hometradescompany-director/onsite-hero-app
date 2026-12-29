// Holons — founding occupational identity taxonomy (seed v0.1, 2026-08-29).
//
// Source of truth: docs/seed/atlas-holons-occupational-identity-registry-seed-v0.1-2026-08-29.md
//
// Owns: the 187 founding TEMPLATE identities and their 12 sectors.
// Knows: the stage vocabulary in ./stages, and the historical Companions
//        roster addresses (by slug only — the register keeps the numbers).
// Emits: nothing. This is inspectable template data, not runtime agents.
// Relationships: sector -> branch -> template; template -> historical alias.
//
// Nothing here is an activated agent. Every entry defaults to `template`
// standing and carries no advisory or delegated authority.

import { identityKeyFor, type HolonSectorId, type HolonTemplate } from "./sectors";

export { HOLON_SECTORS, identityKeyFor } from "./sectors";
export type { HolonSector, HolonSectorId, HolonTemplate } from "./sectors";

type Raw = [name: string, branch?: string, aliases?: string[]];

const SECTOR_ROSTERS: Array<[HolonSectorId, Raw[]]> = [
  [
    "construction-delivery",
    [
      ["Builder / General Contractor"], ["Construction Manager"], ["Site Supervisor"],
      ["Construction Project Manager"], ["Contracts Administrator"], ["Construction Scheduler / Planner"],
      ["Construction Estimator"], ["Quantity Surveyor"], ["Building Surveyor / Certifier"],
      ["Work Health and Safety Advisor"], ["Site Administrator"], ["Leading Hand"],
      ["Carpenter"], ["Joiner"], ["Cabinetmaker"], ["Formworker"], ["Concreter"],
      ["Bricklayer / Blocklayer"], ["Stonemason"], ["Renderer / Solid Plasterer"],
      ["Roof Tiler"], ["Wall and Floor Tiler"], ["Painter and Decorator"], ["Glazier"],
      ["Floor Finisher"], ["Scaffolder"], ["Rigger"], ["Crane Operator"],
      ["Earthmoving Plant Operator"], ["Demolition Worker"], ["Building Labourer"],
      ["Engineering / Construction Surveyor"],
    ],
  ],
  [
    "building-services",
    [
      ["Plumber"], ["Gasfitter"], ["Drainer"], ["Electrician"],
      ["Refrigeration and Air-conditioning Mechanic"], ["HVAC Technician"],
      ["Fire Protection Technician"], ["Fire Sprinkler Fitter"], ["Locksmith"],
      ["Security System Installer"], ["Telecommunications Cabler"], ["Solar Installer"],
      ["Battery Storage Technician"], ["Lift Mechanic"], ["Appliance Repair Technician"],
      ["Pool and Spa Technician"], ["Pest Management Technician"], ["Arborist"],
      ["Gardener / Groundskeeper"], ["Landscaper"], ["Fencing Installer"],
      ["Roof Plumber / Guttering Specialist"], ["Cleaning Technician"],
      ["Water / Fire / Mould Restoration Technician"],
    ],
  ],
  [
    "design-engineering-property",
    [
      ["Architect"], ["Building Designer / Draftsperson"], ["Interior Designer"],
      ["Landscape Architect"], ["Urban and Regional Planner"], ["Structural Engineer"],
      ["Civil Engineer"], ["Building Services Engineer"], ["Hydraulic Engineer"],
      ["Mechanical Engineer"], ["Electrical Engineer"], ["Geotechnical Engineer"],
      ["Sustainability Consultant"], ["Residential Energy Assessor"], ["Property Manager"],
      ["Facilities Manager"],
    ],
  ],
  [
    "trade-business-operations",
    [
      ["Trade Business Owner"], ["Operations Manager"], ["Finance Manager"], ["Accountant"],
      ["Bookkeeper"], ["Payroll Officer"], ["Human Resources Manager"], ["Recruiter"],
      ["Apprenticeship Coordinator"], ["Procurement Manager"], ["Buyer"],
      ["Inventory Controller"], ["Business Administration Officer"],
      ["Reception / Customer Service Coordinator"], ["Marketing Manager"],
      ["Legal and Compliance Advisor"],
    ],
  ],
  [
    "ai-software-data",
    [
      ["AI Product Manager"], ["Machine Learning Engineer"], ["AI Research Scientist"],
      ["Data Scientist"], ["Data Engineer"], ["Analytics Engineer"],
      ["Business Intelligence Analyst"], ["Software Architect"], ["Backend Software Engineer"],
      ["Frontend Software Engineer"], ["Mobile Application Engineer"],
      ["Full-stack Software Engineer"], ["Platform Engineer"], ["DevOps Engineer"],
      ["Site Reliability Engineer"], ["Cloud Engineer"], ["Integration Engineer"],
      ["API Engineer"], ["Quality Engineer / Test Automation Engineer"], ["User Researcher"],
      ["Product Designer"], ["Technical Writer"], ["Knowledge Engineer / Ontologist"],
      ["Agent Systems Engineer"],
    ],
  ],
  [
    "security-governance-evidence",
    [
      ["Cybersecurity Architect"], ["Security Engineer"],
      ["Identity and Access Management Specialist"], ["Application Security Engineer"],
      ["Security Operations Analyst"], ["Incident Responder"], ["Privacy Engineer"],
      ["Governance, Risk and Compliance Specialist"], ["Internal / Systems Auditor"],
      ["Safety Assurance Specialist"], ["Provenance and Evidence Steward"],
      ["AI Governance Officer"],
    ],
  ],
  [
    "enterprise-delivery",
    [
      ["Founder / Chief Executive"], ["Chief Technology Officer"], ["Chief Operating Officer"],
      ["Enterprise Architect"], ["Enterprise Account Executive"], ["Solutions Consultant"],
      ["Partnerships Manager"], ["Customer Success Manager"], ["Implementation Consultant"],
      ["Technical Support Lead"],
    ],
  ],
  [
    "public-administration",
    [
      ["Policy Officer"], ["Program Officer"], ["Regulatory Officer"], ["Licensing Officer"],
      ["Building Approvals Officer"], ["Records Manager"], ["Archivist"],
      ["Public Procurement Officer"], ["Grants Officer"],
      ["Ombudsman / Integrity Investigator"],
    ],
  ],
  [
    "logistics-field-operations",
    [
      ["Warehouse Manager"], ["Storeperson"], ["Logistics Coordinator"], ["Fleet Manager"],
      ["Dispatcher"], ["Delivery Driver"], ["Plant and Equipment Hire Coordinator"],
      ["Supplier / Vendor Manager"],
    ],
  ],
  [
    "ecology-land-stewardship",
    [
      ["Ecologist"], ["Environmental Scientist"], ["Water Resources Specialist"],
      ["Hydrologist"], ["Soil Scientist"], ["Ecological Restoration Practitioner"],
      ["Conservation Land Manager"], ["Waste and Resource Recovery Advisor"],
    ],
  ],
  [
    "care-learning-workforce",
    [
      ["Teacher"], ["Vocational Education and Trades Trainer"], ["Instructional Designer"],
      ["Mentor / Coach"], ["Occupational Therapist"], ["Physiotherapist"],
      ["Workplace Psychologist"], ["Community Engagement Officer"],
    ],
  ],
  [
    "civilisational-memory",
    [
      ["Socrates", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Plato", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Diogenes", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Aristotle", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Chrysippus", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Seneca", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Hypatia", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Vitruvius", "A — Founding Wisdom Cohort", ["Companion"]],
      ["The Oracle", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Mnemosyne", "A — Founding Wisdom Cohort", ["Companion"]],
      ["Experimental Scientist", "B — Scientific Method"],
      ["Mathematician / Formal Reasoner", "C — Mathematics and Formal Reasoning"],
      ["Systems Thinker / Causal Modeller", "D — Systems, Causality and Complexity"],
      ["Ethicist", "E — Ethics and Responsibility"],
      ["Historian", "F — Historical Memory"],
      ["Jurist / Legal Philosopher", "G — Law and Civic Reasoning"],
      ["Artist / Cultural Critic", "H — Art, Story and Interpretation"],
      ["Community-governed Place-based Knowledge Steward", "I — Place-based and Indigenous Knowledge"],
      ["Futurist / Foresight Practitioner", "J — Futures and Foresight"],
    ],
  ],
];

function buildTemplates(): HolonTemplate[] {
  const out: HolonTemplate[] = [];
  let n = 0;
  for (const [sector, roster] of SECTOR_ROSTERS) {
    for (const [displayName, branch, aliases] of roster) {
      n += 1;
      out.push({
        number: n,
        identityKey: identityKeyFor(displayName),
        displayName,
        sector,
        ...(branch ? { branch } : {}),
        ...(aliases ? { historicalAliases: aliases } : {}),
        maturityState: "template",
      });
    }
  }
  return out;
}

/** The 187 founding template identities, in seed order. */
export const HOLON_TEMPLATES: HolonTemplate[] = buildTemplates();

export const HOLON_TEMPLATE_BY_KEY: Record<string, HolonTemplate> = Object.fromEntries(
  HOLON_TEMPLATES.map((t) => [t.identityKey, t]),
);

export function templatesForSector(sector: HolonSectorId): HolonTemplate[] {
  return HOLON_TEMPLATES.filter((t) => t.sector === sector);
}

export function searchTemplates(query: string): HolonTemplate[] {
  const q = query.trim().toLowerCase();
  if (!q) return HOLON_TEMPLATES;
  return HOLON_TEMPLATES.filter(
    (t) =>
      t.displayName.toLowerCase().includes(q) ||
      t.identityKey.includes(q) ||
      (t.branch ?? "").toLowerCase().includes(q),
  );
}
