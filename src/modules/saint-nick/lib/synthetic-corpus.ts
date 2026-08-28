// Saint Nick Protocol — three-business synthetic work-log ingestion seam.
//
// Owns: the ingestion interface and fixture schema that turn a synthesised
//       work day into provenance-preserving CANDIDATE knowledge.
// Knows: the wisdom facet shape. Nothing about storage or delivery.
// Emits: nothing. Nothing here promotes anything to accepted.
//
// SOURCE REGISTRATION: the three-business corpus was NOT located in this
// repository on 2026-08-28, and was recovered OUTSIDE it on 2026-08-29 as three
// 90-day synthetic fixture books. Its manifests are registered in
// ./source-registry (fixture ids, periods, deterministic seeds, verified row
// counts). The payloads are NOT mounted here, so the state is
// `recovered_external_not_mounted` — known source, absent payload. Nothing has
// been fabricated to stand in for the rows.

import { present, type Presence } from "@/witness/protocol/absence";
import type { HolonSectorId } from "@/modules/holons/taxonomy";
import type { WisdomFacet, WisdomPackage } from "./wisdom";
import { CAPABILITY_RECEIVE_KNOWLEDGE, sectorCapability } from "./wisdom";
import {
  THREE_BUSINESS_CORPUS_REGISTRATION,
  type UnmountedPayloadAbsence,
} from "./source-registry";

/** Either a mounted corpus or a typed statement of why the payload is absent. */
export type CorpusKnown<T> = Presence<T> | UnmountedPayloadAbsence;


// ---------------------------------------------------------------------------
// Fixture schema — stable, so the external corpus can be passed through later
// without an API change.
// ---------------------------------------------------------------------------

export type BusinessShape = "solo_operator" | "small_crew" | "multi_vehicle_crew";

export interface BusinessProfile {
  businessId: string;
  trade: string;
  shape: BusinessShape;
  /** Headcount by role. Declarative; no identities, no people. */
  headcount: Record<string, number>;
  vehicles?: number;
}

export interface WorkEventRecord {
  /** Stable event id supplied by the corpus, used as the provenance ref. */
  eventId: string;
  at: string;
  /** quote | job | invoice | site_note | callback | material_run | ... */
  kind: string;
  description: string;
  /** Role that produced the event, e.g. "estimator", "apprentice". */
  actorRole: string;
}

export interface WorkDayRecord {
  businessId: string;
  date: string;
  events: WorkEventRecord[];
}

export interface SyntheticCorpus {
  corpusId: string;
  /** "recovered_original" or "demonstration" — never conflated. */
  provenanceClass: "recovered_original" | "demonstration";
  businesses: BusinessProfile[];
  days: WorkDayRecord[];
}

/** Anything that can supply the corpus. Implementations may be external. */
export interface CorpusSource {
  id: string;
  load(): CorpusKnown<SyntheticCorpus>;
}

// ---------------------------------------------------------------------------
// The registered-but-unmounted payload
// ---------------------------------------------------------------------------

/**
 * The typed state of the three-business corpus. Superseded the earlier
 * NOT_LOCATED absence on 2026-08-29; the history of that earlier state is
 * preserved in `THREE_BUSINESS_CORPUS_REGISTRATION.history`.
 */
export const THREE_BUSINESS_CORPUS_PAYLOAD: UnmountedPayloadAbsence =
  THREE_BUSINESS_CORPUS_REGISTRATION.payload;

/** Default source: reports the unmounted payload until the books are attached. */
export const externalThreeBusinessCorpus: CorpusSource = {
  id: THREE_BUSINESS_CORPUS_REGISTRATION.sourceId,
  load: () => THREE_BUSINESS_CORPUS_PAYLOAD,
};


/** Wrap an attached corpus without changing any downstream call site. */
export function corpusSourceFrom(corpus: SyntheticCorpus): CorpusSource {
  return { id: corpus.corpusId, load: () => present(corpus) };
}

// ---------------------------------------------------------------------------
// Demonstration fixture — explicitly NOT the recovered corpus
// ---------------------------------------------------------------------------

/**
 * A three-day shape demonstration used only to exercise the ingestion seam.
 * `provenanceClass: "demonstration"` is load-bearing: it must never be read as
 * the original dump.
 */
export const DEMONSTRATION_CORPUS: SyntheticCorpus = {
  corpusId: "demonstration-three-business-shape",
  provenanceClass: "demonstration",
  businesses: [
    { businessId: "demo-painter", trade: "Painter and Decorator", shape: "solo_operator", headcount: { owner: 1 } },
    { businessId: "demo-fencer", trade: "Fencing Installer", shape: "small_crew", headcount: { owner: 1, employee: 2 } },
    {
      businessId: "demo-plumber",
      trade: "Plumber",
      shape: "multi_vehicle_crew",
      headcount: { tradesperson: 3, apprentice: 3 },
      vehicles: 3,
    },
  ],
  days: [
    {
      businessId: "demo-painter",
      date: "2026-05-04",
      events: [
        { eventId: "demo-painter-1", at: "2026-05-04T07:10:00Z", kind: "quote", description: "Interior repaint measured and quoted on site.", actorRole: "estimator" },
        { eventId: "demo-painter-2", at: "2026-05-04T15:40:00Z", kind: "invoice", description: "Progress invoice issued for prep stage.", actorRole: "bookkeeper" },
      ],
    },
    {
      businessId: "demo-fencer",
      date: "2026-05-05",
      events: [
        { eventId: "demo-fencer-1", at: "2026-05-05T06:50:00Z", kind: "site_note", description: "Boundary set-out disputed by neighbour; work paused.", actorRole: "site_lead" },
        { eventId: "demo-fencer-2", at: "2026-05-05T11:05:00Z", kind: "callback", description: "Customer rescheduled second crew day.", actorRole: "customer_service" },
      ],
    },
    {
      businessId: "demo-plumber",
      date: "2026-05-06",
      events: [
        { eventId: "demo-plumber-1", at: "2026-05-06T06:30:00Z", kind: "material_run", description: "Two utes rerouted through supplier before first call.", actorRole: "scheduler" },
        { eventId: "demo-plumber-2", at: "2026-05-06T13:20:00Z", kind: "job", description: "Apprentice supervision split across two sites.", actorRole: "scheduler" },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Ingestion — day/event -> candidate knowledge. Never accepted.
// ---------------------------------------------------------------------------

/** Which Holon sector a producing role routes to. Relationship, not authority. */
const ROLE_SECTOR: Record<string, HolonSectorId> = {
  estimator: "construction-delivery",
  scheduler: "construction-delivery",
  site_lead: "construction-delivery",
  bookkeeper: "trade-business-operations",
  customer_service: "trade-business-operations",
};

function sectorsForRole(role: string): HolonSectorId[] {
  const sector = ROLE_SECTOR[role];
  return sector ? [sector] : [];
}

/** One work event becomes one provenance-preserving candidate facet. */
export function facetFromEvent(
  business: BusinessProfile,
  day: WorkDayRecord,
  event: WorkEventRecord,
  corpus: SyntheticCorpus,
): WisdomFacet {
  const sectors = sectorsForRole(event.actorRole);
  return {
    facet: `${business.businessId}:${event.eventId}`,
    form: "summary",
    // Sector-scoped when the role is mapped, otherwise open to any recipient.
    requiresCapability: sectors[0] ? sectorCapability(sectors[0]) : CAPABILITY_RECEIVE_KNOWLEDGE,
    ...(sectors.length ? { sectors } : {}),
    body: `${business.trade} (${business.shape}) on ${day.date}: ${event.description}`,
    // Synthetic logs are testimony about a simulated day — never fact.
    standing: "testimony",
    sources: [
      { id: event.eventId, kind: `${corpus.provenanceClass}:${event.kind}`, observedAt: event.at, note: corpus.corpusId },
    ],
    uncertainties: [
      corpus.provenanceClass === "demonstration"
        ? "Demonstration fixture, not the recovered three-business corpus."
        : "Synthesised work day; outcomes are not field-verified.",
      sectors.length ? "Role-to-sector routing is a provisional relationship map." : "Producing role is unmapped; routed to all recipients.",
    ],
    contradictions: [],
    organ: "operations",
    speed: "operational",
  };
}

/**
 * Build a CANDIDATE package from a corpus. Stage is always "candidate": nothing
 * here may be promoted automatically, and `planWisdomDistribution` will refuse
 * it until a human acceptance moves it to "accepted".
 */
export function candidateKnowledgeFrom(corpus: SyntheticCorpus): WisdomPackage {
  const byId = new Map(corpus.businesses.map((b) => [b.businessId, b]));
  const facets: WisdomFacet[] = [];
  for (const day of corpus.days) {
    const business = byId.get(day.businessId);
    if (!business) continue;
    for (const event of day.events) facets.push(facetFromEvent(business, day, event, corpus));
  }
  return {
    id: `candidate:${corpus.corpusId}`,
    title: `Candidate knowledge from ${corpus.corpusId}`,
    origin: `Ingested from ${corpus.provenanceClass} corpus ${corpus.corpusId}. No acceptance performed.`,
    acceptedAt: "",
    stage: "candidate",
    facets,
  };
}

/** Ingest through a source; the unmounted state flows through untouched. */
export function ingestCorpus(source: CorpusSource): CorpusKnown<WisdomPackage> {

  const loaded = source.load();
  return loaded.absent ? loaded : present(candidateKnowledgeFrom(loaded.value));
}
