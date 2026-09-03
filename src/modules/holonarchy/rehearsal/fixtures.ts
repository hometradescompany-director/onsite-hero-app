// Representative fixture coverage for the migration rehearsal.
//
// Reads the EXISTING Saint Nick source registry. It does not copy the books,
// re-register them, or invent substitutes. Fixture identities are referenced by
// opaque fixture ids; no personal information enters this module.

import {
  THREE_BUSINESS_CORPUS_REGISTRATION,
  THREE_BUSINESS_FIXTURE_BOOKS,
} from "@/modules/saint-nick";

import type { FixtureCoverage, FixtureCoverageEntry, FixtureExpectation } from "./types";

/** Locations searched for each expected fixture identity. Recorded verbatim. */
export const SEARCHED_LOCATIONS = [
  "src/modules/saint-nick/lib/source-registry.ts",
  "src/modules/saint-nick/lib/synthetic-corpus.ts",
  "src/modules/gateway/__fixtures__/",
  "src/modules/holons/founding.ts",
  "src/cropzero/conformance/fixtures.ts",
] as const;

/**
 * The four fixture identities Part Three was asked to use. They are NOT merged
 * or renamed to make the list tidy: the fencing business has no registered book
 * and stays a typed absence.
 */
export const EXPECTED_FIXTURES: FixtureExpectation[] = [
  {
    fixtureRef: "TBP-90D-2026-05-01",
    expectedIdentity: "TestBrush painters",
    shape: "Requested as a solo painter.",
  },
  {
    fixtureRef: "fixture.fencing.unregistered",
    expectedIdentity: "Fencing business",
    shape: "Owner plus two employees.",
  },
  {
    fixtureRef: "TFP-90D-2026-05-01",
    expectedIdentity: "TestFlow plumbers",
    shape: "Three utes, three tradespeople, three apprentices.",
  },
  {
    fixtureRef: "TBM-90D-2026-05-01",
    expectedIdentity: "TestBuilt Property Maintenance",
    shape: "Retained canonical maintenance fixture identity.",
  },
];

const VALID_WITHOUT_PAYLOAD = [
  "Structural rehearsal of migration classification, dependency order and hard-stop evaluation.",
  "Ownership before/after projection, which is derived from the graph rather than from rows.",
  "Orphan and collision detection across capabilities, services and relationships.",
];

const REQUIRES_PAYLOAD = [
  "Any claim about record-level behaviour under a migration.",
  "Any measured benefit expressed in rows, hours or currency.",
];

export function buildFixtureCoverage(): FixtureCoverage {
  const bookById = new Map(THREE_BUSINESS_FIXTURE_BOOKS.map((b) => [b.fixtureId, b]));

  const entries: FixtureCoverageEntry[] = EXPECTED_FIXTURES.map((exp) => {
    const book = bookById.get(exp.fixtureRef);

    if (!book) {
      return {
        ...exp,
        located: false,
        payloadMounted: false,
        registrationState: "not_located",
        searchedLocations: [...SEARCHED_LOCATIONS],
        typedAbsence: {
          subject: exp.fixtureRef,
          absence: "cannot-locate",
          statement:
            `No registered fixture book matches "${exp.expectedIdentity}" (${exp.shape}). ` +
            "It has not been merged into another fixture and no substitute business history has been generated.",
        },
        validWithoutPayload: VALID_WITHOUT_PAYLOAD,
        discrepancies: [
          "Requested by Part Three; absent from the Saint Nick source registry.",
        ],
      };
    }

    const discrepancies: string[] = [];
    if (
      exp.expectedIdentity === "TestBrush painters" &&
      book.scope.some((s) => s.includes("three-painter"))
    ) {
      discrepancies.push(
        "Requested shape is a solo painter; the registered book describes a three-painter operation plus office/admin. Recorded, not reconciled.",
      );
    }

    return {
      ...exp,
      located: true,
      payloadMounted: THREE_BUSINESS_CORPUS_REGISTRATION.state === "mounted",
      registrationState: THREE_BUSINESS_CORPUS_REGISTRATION.state,
      searchedLocations: [...SEARCHED_LOCATIONS],
      typedAbsence:
        THREE_BUSINESS_CORPUS_REGISTRATION.state === "mounted"
          ? null
          : {
              subject: book.fixtureId,
              absence: "cannot-locate",
              statement:
                `Manifest known (period ${book.periodStart}–${book.periodEnd}, seed ${book.deterministicSeed}); ` +
                "payload rows are recovered externally and not mounted in this repository. " +
                REQUIRES_PAYLOAD.join(" "),
            },
      validWithoutPayload: VALID_WITHOUT_PAYLOAD,
      discrepancies,
    };
  });

  const locatedCount = entries.filter((e) => e.located).length;
  const mountedCount = entries.filter((e) => e.payloadMounted).length;

  return {
    entries,
    locatedCount,
    mountedCount,
    expectedCount: entries.length,
    statement:
      `${locatedCount} of ${entries.length} expected fixture identities are registered; ` +
      `${mountedCount} payloads are mounted. The rehearsal is therefore structural: it reasons over the ` +
      "reconciliation graph, not over fixture rows. No substitute business history was generated.",
  };
}
