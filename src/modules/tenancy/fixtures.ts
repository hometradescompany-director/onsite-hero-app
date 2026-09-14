// Registered synthetic fixture manifests (Campaign 1 operating proof).
//
// These manifests are *registrations*, not data. The detailed parsed rows are
// external to this pass and are NOT loaded. Counts here exist so that, when the
// payloads arrive, the harness can validate them against what was declared
// instead of trusting whatever turns up.
//
// PROVENANCE NOTE — these three books are NOT the older, unrecovered
// solo-painter / fencer / three-ute-plumber corpus. That corpus remains
// unrecovered and is not identified with these fixtures.

export interface FixtureCounts {
  customers: number;
  leads: number;
  jobs: number;
  quotes: number;
  invoices: number;
  payments: number;
  photo_evidence: number;
  messages: number;
  time_entries: number;
}

export interface FixtureManifest {
  fixture_id: string;
  source_seed: string;
  business_name: string;
  slug: string;
  source_id_prefix: string;
  period_start: string;
  period_end: string;
  timezone: "Australia/Brisbane";
  currency: "AUD";
  gst_rate: 0.1;
  synthetic: true;
  counts: FixtureCounts;
}

export const FIXTURE_MANIFESTS: readonly FixtureManifest[] = [
  {
    fixture_id: "TBP-90D-2026-05-01",
    source_seed: "260501",
    business_name: "TestBrush Painting & Decorating",
    slug: "testbrush-painting",
    source_id_prefix: "TBP-",
    period_start: "2026-05-01",
    period_end: "2026-07-31",
    timezone: "Australia/Brisbane",
    currency: "AUD",
    gst_rate: 0.1,
    synthetic: true,
    counts: {
      customers: 42, leads: 58, jobs: 34, quotes: 58, invoices: 34,
      payments: 49, photo_evidence: 117, messages: 122, time_entries: 214,
    },
  },
  {
    fixture_id: "TFP-90D-2026-05-01",
    source_seed: "260502",
    business_name: "TestFlow Plumbing & Gas",
    slug: "testflow-plumbing",
    source_id_prefix: "TFP-",
    period_start: "2026-05-01",
    period_end: "2026-07-31",
    timezone: "Australia/Brisbane",
    currency: "AUD",
    gst_rate: 0.1,
    synthetic: true,
    counts: {
      customers: 59, leads: 91, jobs: 72, quotes: 91, invoices: 71,
      payments: 77, photo_evidence: 256, messages: 235, time_entries: 103,
    },
  },
  {
    fixture_id: "TBM-90D-2026-05-01",
    source_seed: "260503",
    business_name: "TestBuilt Property Maintenance",
    slug: "testbuilt-maintenance",
    source_id_prefix: "TBM-",
    period_start: "2026-05-01",
    period_end: "2026-07-31",
    timezone: "Australia/Brisbane",
    currency: "AUD",
    gst_rate: 0.1,
    synthetic: true,
    counts: {
      customers: 48, leads: 73, jobs: 51, quotes: 73, invoices: 50,
      payments: 70, photo_evidence: 182, messages: 164, time_entries: 97,
    },
  },
] as const;

export function findManifest(fixtureId: string): FixtureManifest | undefined {
  return FIXTURE_MANIFESTS.find((m) => m.fixture_id === fixtureId);
}

/** Typed absence: the manifests are registered; the rows are not here yet. */
export const FIXTURE_ROWS_LOADED = false;
export const FIXTURE_ROWS_ABSENCE =
  "not-yet-supplied: the parsed fixture rows are external to this pass and will be injected through the authorised import path.";
