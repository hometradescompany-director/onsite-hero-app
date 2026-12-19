# Bounded Diamond/HALO preview regression

## Boundary and ownership

This is a test-only extension of the existing security suites, not a runtime module, connector, target registry, or permission grant.

- Owns: disposable experiment evidence only; it owns no business records.
- Knows: current quote server wrappers, their acceptance parser, Diamond role policy, and HALO's seeded generator and authority barrier.
- Emits: redacted local test receipts, never production spine events.
- Relationships: seed and source revision link scenarios to evidence; no customer relationships or new tables.

Diamond's doctrine, tier ceiling and runtime expansion status are unchanged. No publication, external target, real customer mutation, secret, account creation, schedule, or continuing service is needed.

## Reproduce

```sh
DIAMOND_EXPERIMENT_OUTPUT=/tmp/diamond-halo-regression \
  bun run test --maxWorkers=2 \
  src/modules/security/__tests__/diamond-halo-lifecycle.test.ts
```

The harness uses Start's real server input validators and handler bodies. Vitest lacks Start's AST transform, so a test-only adapter supplies the original handler in both compiled handler slots. Database responses and audit delivery are explicitly mocked. Positive handler results are asserted, preventing an always-refused or never-executed handler from passing the experiment.

## Virtual experiment

Each run has 170 checkpoints: start, an exact fifteen-minute checkpoint, then hourly checkpoints through seven simulated days. Each checkpoint uses a fresh disposable quote lifecycle. This is repeated lifecycle sampling across a virtual week, **not one continuously aging production quote**.

Seventeen scenarios cover missing-token denial, owner approval, non-owner refusal, HALO capacity without eligibility, usable synthetic quote, foreign capability, same-tenant selection, foreign-tenant selection, repeat reads, atomic modeled failure, recovery, acceptance replay, immediately before expiry, exact expiry, supersession, usable replacement and revocation.

Each run produces 2,890 receipts. Seeds 41 and 42 produce distinct virtual expiry schedules. Seed 41 is repeated and compared after excluding real timestamps, measured latency and retention expiration. The tests additionally exercise seeds 20261210 and 7: five runs, 14,450 scenario evaluations. Three runs (8,670 receipts) are retained on explicit output opt-in.

Receipts include source revision, seed, scenario, virtual and actual timestamps, expected and actual result, actual handler latency, refusal classification, cumulative counters, evidence gaps and retention metadata. Tokens, fixture identifiers, email, verification codes, snapshot identifiers and response bodies are not included. Handler latency is not network/database latency.

Retention is bounded to 10,000 receipts per run. In-memory fixtures and receipts are released when the process exits; optional disk evidence is temporary and marked with a 24-hour expiry. There is no retention daemon. Delete the entire disposable output directory at expiry; never selectively thin an audit trail. Copies retained by an operator are archival evidence and are outside this automatic process lifetime.

## Actual preview checks

A fresh anonymous browser is constrained to `http://localhost:8080` and checks Diamond, Native CRUD, Atlas, anonymous chat refusal, an unknown well-formed quote capability and the public invitation-only portal. It does not create or modify a customer. A successful unknown-token refusal is not positive proof that valid quote links work.

A separate finite observation process makes sixteen HEAD requests, one minute apart, only to the owned preview's Diamond path. It refuses redirects, reads no response body and ends after the final sample. Its reachability receipts cannot establish authorization, tenant isolation or valid quote usability. The actual duration must be reported from completion evidence, never inferred from the intended schedule.

## Evidence boundaries

- Synthetic expiry, supersession, tenant ownership, revocation and transaction behavior are modeled database policy, not verification of live SQL or RLS.
- Mocked audit delivery does not establish durable event delivery.
- Sequential replay does not establish concurrent race safety.
- The existing disposable PostgreSQL OTP suite is the stronger transaction/concurrency path when its local database can start. In this sandbox, startup failed resolving `$libdir/dict_snowball`; nine database cases remain skipped. No Cloud fallback or customer fixture was used.
- Valid synthetic quote usability is checked in-process through current handlers, not through a database-backed browser fixture. That browser proof remains unavailable without an isolated disposable database.
- No statement here certifies production security or claims seven real days of observation.

## Finite actual observation command

```sh
python3 scripts/security/observe-owned-preview.py
```

This command writes only under `/tmp/browser/diamond-observation`, makes at most sixteen requests with a ten-second per-request timeout, uses one active request at a time, and has no auto-restart. It has no target argument and no credential input. Run it only in the owned preview sandbox; it is not an application service. Whole-run retention is temporary and follows the 24-hour deletion instruction above.

## Verified results

Source revision tested: `3cfbf1254a333e23e6c04c545fa47cf7cb6afaaa`.

- Final offline focused run: 24 files passed; 455 tests passed, 9 PostgreSQL fixture tests skipped.
- Actual browser checks: 6 passed; no page errors. No valid database-backed synthetic quote was inserted.
- Lifecycle: 17 scenarios per checkpoint, 170 checkpoints per run; 5 runs / 14,450 scenario evaluations; 0 expected-result mismatches. Stored receipts: 8,670 across seeds 41, 41 and 42. Same-seed normalized receipts match; distinct seed schedules differ.
- Production build: first attempt failed at the existing 3 GiB JavaScript heap ceiling. Retry using `NODE_OPTIONS=--max-old-space-size=6144 bun run build` succeeded. No build configuration was changed and nothing was deployed.
- Demonstrated security regressions: none in the exercised checks. This is not a blanket security clearance.
- Test-only friction fixed: the new harness needed a compiled-handler adapter because Vitest does not run Start's AST transform. Production code was unchanged.
- Fixture gap confirmed: PostgreSQL initialization failed loading `$libdir/dict_snowball`; local disposable database cases cannot execute here. No customer data or Cloud mutations were substituted.
- The finite actual observation completed with exit code 0: 16 minute-spaced HEAD requests, 900.022 actual elapsed seconds, 0 failures, all responses HTTP 200. First observation: `2026-12-10T23:20:38.806207Z`; last: `2026-12-10T23:35:38.806376Z`. The process exited; no ongoing service remains.
- Observation receipts record the starting source revision above. The test/documentation commit `f0367363c9cb8b51d3c6b4d54ebae447f024343c` landed during the observation without changing production code. These HEAD responses do not attest a deployed binary revision, session authorization, tenant boundaries, or positive quote usability.
