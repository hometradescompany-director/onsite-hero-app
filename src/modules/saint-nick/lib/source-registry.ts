// Saint Nick Protocol — external source registration.
//
// Owns: the registration state of external knowledge sources that Atlas knows
//       about but has not mounted. Nothing here holds a payload.
// Knows: manifest facts supplied by the operator, recorded verbatim.
// Emits: nothing.
//
// PROVENANCE HISTORY (do not collapse):
//   2026-08-28 — a repository search did not locate the three-business
//                synthetic work-day corpus. It was recorded as NOT_LOCATED.
//   2026-08-29 — the corpus was recovered OUTSIDE this repository as three
//                90-day synthetic fixture books. Their manifests are recorded
//                below. The payloads are NOT mounted: the upload transport into
//                this session is unavailable. "Recovered source known" and
//                "payload mounted" are therefore distinct states, and the code,
//                UI and tests must be able to tell them apart.
//
// Nothing in the manifests below is inferred. Rows that were not supplied are
// not invented, and no substitute corpus is presented as the recovered one.

/** Typed registration states. Never collapse these into a generic "unknown". */
export type SourceRegistrationState =
  | "not_located" // searched for, not found anywhere known
  | "recovered_external_not_mounted" // known and identified, payload absent here
  | "mounted"; // payload present in this repository

/** A typed absence that states recovery explicitly. Structurally Witness-shaped. */
export interface UnmountedPayloadAbsence {
  readonly absent: true;
  readonly type: "RECOVERED_EXTERNAL_NOT_MOUNTED";
  readonly reason: string;
  readonly observedAt: string;
  readonly observedBy?: string;
}

export function unmountedPayload(
  reason: string,
  observedAt: string,
  observedBy?: string,
): UnmountedPayloadAbsence {
  return {
    absent: true,
    type: "RECOVERED_EXTERNAL_NOT_MOUNTED",
    reason,
    observedAt,
    ...(observedBy ? { observedBy } : {}),
  };
}

/** Verified row counts, as supplied by the operator. No derived or filled values. */
export interface FixtureBookCounts {
  customers: number;
  leads: number;
  jobs: number;
  quotes: number;
  invoices: number;
  paymentRecords: number;
  photoEvidenceRows: number;
  messageRows: number;
  timeEntries: number;
  personHours: number;
}

export interface FixtureBookManifest {
  fixtureId: string;
  business: string;
  periodStart: string;
  periodEnd: string;
  /** Deterministic generation seed, so a later mount can be checked against it. */
  deterministicSeed: number;
  counts: FixtureBookCounts;
  /** Trade scope, as described by the operator. */
  scope: string[];
  /** Operating doctrine the book was generated under. */
  doctrine: string[];
  /** Lifecycle event names present in the stream. */
  lifecycleEvents: string[];
  /** Named constraint/exception examples present in the book. */
  constraintExamples: string[];
}

export const THREE_BUSINESS_FIXTURE_BOOKS: readonly FixtureBookManifest[] = [
  {
    fixtureId: "TBM-90D-2026-05-01",
    business: "TestBuilt Property Maintenance",
    periodStart: "2026-05-01",
    periodEnd: "2026-07-31",
    deterministicSeed: 260503,
    counts: {
      customers: 48,
      leads: 73,
      jobs: 51,
      quotes: 73,
      invoices: 50,
      paymentRecords: 70,
      photoEvidenceRows: 182,
      messageRows: 164,
      timeEntries: 97,
      personHours: 465.5,
    },
    scope: [
      "carpentry",
      "guttering",
      "minor roof repairs",
      "rental / property task bundles",
    ],
    doctrine: [
      "Lost, cancelled and blocked records are never deleted.",
      "Unknown or unsafe scope is explicitly constrained or referred.",
    ],
    lifecycleEvents: [
      "lead.created",
      "quote.accepted",
      "payment.received",
      "constraint.or_exception",
      "invoice.issued",
      "job.completed",
      "job.scheduled",
      "job.started",
    ],
    constraintExamples: [
      "electrical work referral",
      "suspected asbestos pause",
      "rain delay",
      "change-order acceptance",
      "wrong-material quarantine",
    ],
  },
  {
    fixtureId: "TFP-90D-2026-05-01",
    business: "TestFlow Plumbing & Gas",
    periodStart: "2026-05-01",
    periodEnd: "2026-07-31",
    deterministicSeed: 260502,
    counts: {
      customers: 59,
      leads: 91,
      jobs: 72,
      quotes: 91,
      invoices: 71,
      paymentRecords: 77,
      photoEvidenceRows: 256,
      messageRows: 235,
      timeEntries: 103,
      personHours: 439.5,
    },
    scope: [
      "emergency attendance",
      "property-manager work",
      "hot-water replacement",
      "small renovation stream",
    ],
    doctrine: [
      "Lost, cancelled and blocked records are never deleted.",
      "Unknown or unsafe scope is explicitly constrained or referred.",
    ],
    lifecycleEvents: [
      "lead.created",
      "quote.accepted",
      "payment.received",
      "constraint.or_exception",
      "invoice.issued",
      "job.completed",
      "job.scheduled",
      "job.started",
    ],
    constraintExamples: [],
  },
  {
    fixtureId: "TBP-90D-2026-05-01",
    business: "TestBrush Painting & Decorating",
    periodStart: "2026-05-01",
    periodEnd: "2026-07-31",
    deterministicSeed: 260501,
    counts: {
      customers: 42,
      leads: 58,
      jobs: 34,
      quotes: 58,
      invoices: 34,
      paymentRecords: 49,
      photoEvidenceRows: 117,
      messageRows: 122,
      timeEntries: 214,
      personHours: 1287.5,
    },
    scope: [
      "three-painter operation plus office/admin",
      "multi-day jobs",
      "colour and scope changes",
      "weather exposure",
      "deposits and staged work",
      "rental-turnover urgency",
      "repeat-client work",
    ],
    doctrine: [
      "Lost, cancelled and blocked records are never deleted.",
      "Unknown or unsafe scope is explicitly constrained or referred.",
    ],
    lifecycleEvents: [
      "lead.created",
      "quote.accepted",
      "payment.received",
      "constraint.or_exception",
      "invoice.issued",
      "job.completed",
      "job.scheduled",
      "job.started",
    ],
    constraintExamples: [
      "change order before extra paint",
      "rain / high humidity pause",
      "duplicate-customer merge flag",
      "warranty callback linked to original evidence",
    ],
  },
];

export interface SourceRegistrationHistoryEntry {
  at: string;
  state: SourceRegistrationState;
  note: string;
}

export interface SourceRegistration {
  sourceId: string;
  title: string;
  state: SourceRegistrationState;
  /** Why the payload is not here, stated in full. */
  statement: string;
  books: readonly FixtureBookManifest[];
  history: readonly SourceRegistrationHistoryEntry[];
  /** The typed absence a loader returns while unmounted. */
  payload: UnmountedPayloadAbsence;
}

export const THREE_BUSINESS_CORPUS_REGISTRATION: SourceRegistration = {
  sourceId: "three-business-synthetic-work-log",
  title: "Three-business 90-day synthetic fixture books",
  state: "recovered_external_not_mounted",
  statement:
    "The three fixture books are known and identified by fixture id, period, deterministic seed and verified row counts. Their payloads are held outside this repository and have not been mounted, because the upload transport into this session is unavailable. Manifest facts are registered; rows are not. No substitute corpus has been fabricated.",
  books: THREE_BUSINESS_FIXTURE_BOOKS,
  history: [
    {
      at: "2026-08-28T00:00:00.000Z",
      state: "not_located",
      note: "A repository search for the three-business corpus found only taxonomy and seed references. Recorded as NOT_LOCATED at that time.",
    },
    {
      at: "2026-08-29T00:00:00.000Z",
      state: "recovered_external_not_mounted",
      note: "The corpus was recovered outside the repository as three 90-day fixture books. Manifests registered; payloads still not mounted.",
    },
  ],
  payload: unmountedPayload(
    "Recovered externally on 2026-08-29 as three 90-day fixture books (TBM-90D-2026-05-01, TFP-90D-2026-05-01, TBP-90D-2026-05-01). Payload rows are not present in this repository.",
    "2026-08-29T00:00:00.000Z",
    "atlas-reconciliation-pass",
  ),
};

/** Source ids whose payloads may never be treated as accepted evidence. */
export function unmountedSourceIds(): string[] {
  return THREE_BUSINESS_FIXTURE_BOOKS.map((b) => b.fixtureId).concat(
    THREE_BUSINESS_CORPUS_REGISTRATION.sourceId,
  );
}

/** True when a source ref points at a registered-but-unmounted fixture book. */
export function isUnmountedSourceRef(ref: { id: string; kind: string; note?: string }): boolean {
  const ids = new Set(unmountedSourceIds());
  return (
    ids.has(ref.id) ||
    ids.has(ref.note ?? "") ||
    ref.kind.startsWith("recovered_external_not_mounted:")
  );
}
