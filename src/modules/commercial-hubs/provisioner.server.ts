// Read-only onboarding projection of the founding Holon identities.
// Never creates tenants, grants permissions, promotes templates or dispatches work.
import { FIRST_COMMERCIAL_COHORT_KEYS } from "../holons/founding";
import { HOLON_TEMPLATES, type HolonTemplate, type HolonSectorId } from "../holons/taxonomy";

export const COMMERCIAL_SHARED_SERVICES = {
  intake: "/#request-access",
  operatorQueue: "/more/access-requests",
  leads: "/more/leads",
  communications: "/more/communications",
  serviceCatalogue: "/more/services",
  quotes: "/quotes",
  invoices: "/more/invoices",
  hubRegistry: "/more/hubs",
  witnessEvent: "atlas.access_requested",
} as const;

// Source routes are references, not evidence of tenant access or domain readiness.
const groups = [
  {
    sector: "construction-delivery",
    label: "Construction",
    substrate: "htc",
    offer: "Business intake, scope, quotes, coordination and invoicing.",
    gate: "Trade licence, safety and jurisdiction review",
    keys: [
      "builder-general-contractor",
      "construction-manager",
      "site-supervisor",
      "construction-project-manager",
      "contracts-administrator",
      "construction-scheduler-planner",
      "construction-estimator",
      "quantity-surveyor",
      "building-surveyor-certifier",
      "work-health-and-safety-advisor",
      "carpenter",
      "joiner",
      "cabinetmaker",
      "concreter",
      "bricklayer-blocklayer",
      "stonemason",
      "renderer-solid-plasterer",
      "roof-tiler",
      "wall-and-floor-tiler",
      "painter-and-decorator",
      "glazier",
      "floor-finisher",
      "earthmoving-plant-operator",
    ],
  },
  {
    sector: "building-services",
    label: "Building services",
    substrate: "htc",
    offer: "Service enquiries, customer coordination, quotes and invoicing.",
    gate: "Trade licence, safety and jurisdiction review",
    keys: [
      "plumber",
      "gasfitter",
      "drainer",
      "electrician",
      "refrigeration-and-air-conditioning-mechanic",
      "hvac-technician",
      "fire-protection-technician",
      "locksmith",
      "security-system-installer",
      "telecommunications-cabler",
      "solar-installer",
      "battery-storage-technician",
      "appliance-repair-technician",
      "pest-management-technician",
      "arborist",
      "landscaper",
      "fencing-installer",
      "roof-plumber-guttering-specialist",
      "cleaning-technician",
    ],
  },
  {
    sector: "design-engineering-property",
    label: "Design, engineering and property",
    substrate: "property-stewardship",
    offer: "Business enquiries, proposals, relationship tracking and coordination.",
    gate: "Professional registration, property authority and privacy review",
    keys: [
      "architect",
      "building-designer-draftsperson",
      "interior-designer",
      "landscape-architect",
      "structural-engineer",
      "civil-engineer",
      "building-services-engineer",
      "hydraulic-engineer",
      "mechanical-engineer",
      "sustainability-consultant",
      "property-manager",
      "facilities-manager",
    ],
  },
  {
    sector: "trade-business-operations",
    label: "Business operations",
    substrate: "htc",
    offer: "Commercial enquiries, service administration, proposals and follow-up.",
    gate: "Business authority, confidentiality and applicable professional review",
    keys: [
      "trade-business-owner",
      "operations-manager",
      "finance-manager",
      "accountant",
      "bookkeeper",
      "human-resources-manager",
      "recruiter",
      "apprenticeship-coordinator",
      "procurement-manager",
      "inventory-controller",
      "business-administration-officer",
      "reception-customer-service-coordinator",
    ],
  },
  {
    sector: "ai-software-data",
    label: "Software and data",
    substrate: "software",
    offer: "Project enquiries, scope, delivery coordination and service proposals.",
    gate: "Data ownership, security and integration contract review",
    keys: [
      "ai-product-manager",
      "machine-learning-engineer",
      "data-scientist",
      "data-engineer",
      "business-intelligence-analyst",
      "software-architect",
      "backend-software-engineer",
      "frontend-software-engineer",
      "mobile-application-engineer",
      "full-stack-software-engineer",
      "cloud-engineer",
      "integration-engineer",
    ],
  },
  {
    sector: "security-governance-evidence",
    label: "Security and governance",
    substrate: "software",
    offer: "Business enquiries, agreed service scope and evidence coordination.",
    gate: "Explicit customer mandate, confidentiality and security scope review",
    keys: [
      "cybersecurity-architect",
      "security-engineer",
      "identity-and-access-management-specialist",
      "privacy-engineer",
      "governance-risk-and-compliance-specialist",
    ],
  },
  {
    sector: "enterprise-delivery",
    label: "Enterprise delivery",
    substrate: "htc",
    offer: "Prospect enquiries, proposals, account handover and customer follow-up.",
    gate: "Organisation mandate, consent and commercial terms review",
    keys: [
      "enterprise-account-executive",
      "solutions-consultant",
      "partnerships-manager",
      "customer-success-manager",
      "implementation-consultant",
    ],
  },
  {
    sector: "logistics-field-operations",
    label: "Logistics and field operations",
    substrate: "htc",
    offer: "Supplier and customer enquiries, service quotes and delivery coordination.",
    gate: "Operational safety, supplier authority and data review",
    keys: [
      "warehouse-manager",
      "logistics-coordinator",
      "fleet-manager",
      "plant-and-equipment-hire-coordinator",
      "supplier-vendor-manager",
    ],
  },
  {
    sector: "ecology-land-stewardship",
    label: "Ecology and stewardship",
    substrate: "ecology",
    offer: "Project enquiries, service proposals and stakeholder coordination.",
    gate: "Environmental approvals, land authority and professional review",
    keys: [
      "ecologist",
      "environmental-scientist",
      "ecological-restoration-practitioner",
      "waste-and-resource-recovery-advisor",
    ],
  },
  {
    sector: "care-learning-workforce",
    label: "Education and workforce",
    substrate: "htc",
    offer: "Business and training-service enquiries only; no learner records.",
    gate: "Education authority, safeguarding and privacy review",
    keys: ["teacher", "vocational-education-and-trades-trainer"],
  },
  {
    sector: "care-learning-workforce",
    label: "Healthcare",
    substrate: "healthcare",
    offer: "Practice business onboarding only; no patient records or clinical services.",
    gate: "Clinical governance, registration and privacy review before clinical activation",
    keys: ["physiotherapist"],
  },
] as const satisfies readonly {
  sector: HolonSectorId;
  label: string;
  substrate: "htc" | "property-stewardship" | "software" | "ecology" | "healthcare";
  offer: string;
  gate: string;
  keys: readonly string[];
}[];

export const COMMON_ACTIVATION_GATES = [
  "Operator approval and organisation identity verification",
  "Existing tenant isolation and role checks",
  "Service scope, pricing and customer agreement",
  "Consent and configured provider checks",
  "Domain gate and live acceptance with persisted Witness receipt",
] as const;

export type CommercialHubOffer = {
  key: string;
  label: string;
  sectorLabel: string;
  offerSummary: string;
};

export function buildCommercialHubProfiles(templates: readonly HolonTemplate[] = HOLON_TEMPLATES) {
  const byKey = new Map(templates.map((template) => [template.identityKey, template]));
  if (byKey.size !== templates.length) throw new Error("Duplicate source identity");
  const ordered = groups.flatMap((group) =>
    group.keys.map((key) => {
      const source = byKey.get(key);
      if (!source || source.sector !== group.sector)
        throw new Error(`Invalid source identity: ${key}`);
      return {
        key,
        label: source.displayName,
        sectorLabel: group.label,
        offerSummary: group.offer,
        ancestry: {
          identityKey: source.identityKey,
          number: source.number,
          sector: source.sector,
          maturityState: source.maturityState,
        },
        substrate: group.substrate,
        sourceRoutes: COMMERCIAL_SHARED_SERVICES,
        readiness: "configured-for-access-request" as const,
        activation: "pending-owner-review" as const,
        grantsAuthority: false as const,
        gates: [...COMMON_ACTIVATION_GATES, group.gate],
      };
    }),
  );
  const profiles = new Map(ordered.map((profile) => [profile.key, profile]));
  if (profiles.size !== 100 || ordered.length !== 100)
    throw new Error("Commercial cohort must contain exactly 100 unique source identities");
  const first = FIRST_COMMERCIAL_COHORT_KEYS.map((key) => {
    const profile = profiles.get(key);
    if (!profile) throw new Error(`Founding commercial identity missing: ${key}`);
    return profile;
  });
  const priority = new Set<string>(FIRST_COMMERCIAL_COHORT_KEYS);
  return [...first, ...ordered.filter((profile) => !priority.has(profile.key))];
}

// Only this narrow, explicit offer projection may reach public clients.
// Do not spread profiles: they carry internal registry ancestry and gates.
export function listCommercialHubOffers(): CommercialHubOffer[] {
  return buildCommercialHubProfiles().map(({ key, label, sectorLabel, offerSummary }) => ({
    key,
    label,
    sectorLabel,
    offerSummary,
  }));
}

export function findCommercialHubOffer(key: string): CommercialHubOffer | undefined {
  return listCommercialHubOffers().find((offer) => offer.key === key);
}
