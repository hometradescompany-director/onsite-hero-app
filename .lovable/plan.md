# Richer refusal details for the BigQuery read-only guard

Today a refused write produces a deliberately vague error: code `permission_denied`, stage `policy`, service `bigquery`, and one fixed sentence. It does not say **which** forbidden pattern was detected, and it carries **no actor attribution**, so a refusal in a log or an event tells you that something was blocked but not what or for whom.

Verified current state: `assertReadOnly(sql)` in `src/modules/cloud/providers/google/bigquery.server.ts` takes only the SQL, matches one regex, and throws with a constant `providerMessage`. It runs before `enforceWarehouseQuery`, so the caller's `attribution` (which carries `actorUserId`, `purpose`, `missionId`) is never consulted on the refusal path. The `detailFor` helper in `adapter-suite.test.ts` therefore can only assert `code` and `stage` today — the fields the request wants asserted do not yet exist.

## What changes

### 1. The guard reports what it detected

`assertReadOnly` gains an optional second argument carrying the call's attribution. The thrown `CloudError` keeps `permission_denied` / `policy` / `bigquery` unchanged, and adds structured refusal facts:

- `detectedPattern` — the exact forbidden token as matched, e.g. `DELETE`, preserving the casing found in the statement.
- `matchIndex` — character offset of the match, so a reviewer can locate it without the guard echoing the statement.
- `actorUserId`, `purpose`, `missionId` — copied from the caller's attribution when present, `null` when the caller supplied none.

The SQL itself is never attached. Only the matched token and offset travel, and the token is passed through the existing redaction helper before it lands in `providerMessage`, so a statement containing a credential cannot leak through a refusal.

The `providerMessage` becomes readable and specific: the refused verb plus the actor, still one short line.

### 2. The adapter passes attribution into the guard

`bigQueryProvider.query` already receives `attribution`; it forwards it to `assertReadOnly`. Ordering is unchanged — the guard still short-circuits before governance, credential minting and network I/O.

### 3. Tests assert the full payload

Promote `detailFor` out of its current inline scope in `adapter-suite.test.ts` into a shared test helper so all three suites use one probe, then assert, per forbidden verb:

- exact `detectedPattern`, including for lowercase and mixed-case occurrences;
- `matchIndex` pointing at the real offset;
- `actorUserId` / `purpose` / `missionId` echoed from the attribution the caller passed, and explicit `null` when it did not;
- the unchanged `permission_denied` / `policy` / `bigquery` / `retryable: false` core;
- redaction: a statement containing a token-shaped secret produces a detail that contains neither the secret nor the statement.

The normalization suite gets one added class asserting that `detectedPattern` is stable under formatting variants (the pattern text follows the casing in the statement; the refusal fields otherwise do not move).

## Technical notes

- New optional field group on `CloudErrorDetail` in `src/modules/cloud/errors.ts`: a `refusal?: { detectedPattern: string; matchIndex: number; actorUserId: string | null; purpose: string | null; missionId: string | null }`. Optional, so every other `cloudError` call site is untouched and no existing assertion breaks.
- `assertReadOnly(sql, attribution?)` — second parameter optional, so current callers (including the health check and the fuzz suite) keep compiling unchanged.
- Shared probe lives in a new `src/modules/cloud/providers/__test-helpers__/refusal.ts` (test-only, excluded from coverage by the existing `*.test.ts` pattern — the file is added to the coverage `exclude` list in `vitest.cloud.config.ts` since it is not a `.test.ts`).
- No new emission: a read-only refusal still writes nothing to the event spine and still costs nothing. Enriching the error is the whole change.
- Verification: full cloud suite (`bunx vitest run --config vitest.cloud.config.ts`) plus a typecheck. The coverage ratchet floor stays where it is.
