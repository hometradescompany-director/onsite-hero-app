# Fix the four blocking deep-scan findings

Scope: only the four critical findings from the 2026-12-06 19:45 UTC deep scan of `2b0d5bb1`. No publish, no suppressions, no record edits, nothing marked fixed by assertion — the next deep scan decides.

## What was confirmed (read-only, this turn)

| Finding | Confirmed cause |
|---|---|
| `lov_finding_425ece719da722a1` quote link can accept as customer | Live `portal_issue_otp` makes the 6-digit code with `random()` (not cryptographic) and stores `code_plain`; `portal_pending_otp` hands plaintext to staff. |
| `lov_finding_cf7e941fa89f8e64` extraction downloads an editable path | `extractDocument` reads `storage_path` from a row staff can update (policy `document_uploads_org_staff_all` does not pin the path), then downloads with the privileged client. Upload paths are always `<uploader id>/<uuid>.<ext>`. |
| `lov_finding_8cc4bba5a5afeabf` admin import with unapproved fields | The importer already filters through `sanitizeRecordPayload`, but the server-function input validator passes the raw payload through untouched, so the boundary the scanner checks is open. |
| `lov_finding_cfed47730217c26d` device self-trust | `public.devices` does not exist here. The scanner reads the unapplied historical file `supabase/migrations/20260708071213_devices_registry_live.sql`, whose owner UPDATE policy has no field restriction. Migration 0006's guard only attaches if the table appears. |

## Changes

1. **Quote acceptance code (database change, additive)**
   - Replace `portal_issue_otp` to generate the code from `gen_random_bytes` (pgcrypto), keep hashing, add a per-quote issue rate limit and a failed-attempt counter on the challenge; `portal_accept_quote` rejects after 5 wrong tries and consumes the challenge.
   - Keep the staff-relay flow working (staff still read the pending code through the staff-only path) until email delivery exists — this is intended access and is preserved.
   - Re-assert grants: anon may only call the portal functions it already uses.

2. **Document extraction**
   - In `extractDocument`: require staff + the document's `organisation_id` in the caller's active organisation; validate `storage_path` matches `^<uploaded_by>/<uuid>\.<ext>$` and the `uploaded_by` on the row; refuse otherwise before any privileged download.
   - Database guard (additive trigger): `storage_path`, `uploaded_by` and `organisation_id` on `document_uploads` cannot change after insert, except by service role. Existing rows untouched.

3. **Fixture import boundary**
   - Input validator rebuilds the payload: only known record fields, and each `record.payload` passed through the same per-table allowlist (unknown table → refused). Importer keeps its own filter as a second layer. Dry-run unchanged in behaviour.

4. **Device trust (no table created)**
   - Amend the historical, unapplied device file in place: header stating it is not applied in this database, replace the unrestricted owner UPDATE policy with the same owner-field guard trigger as 0006, so any future install is safe from the start. Keeps the file for provenance.
   - Add a lightweight check (test) that any future migration creating `public.devices` also attaches the guard.

## Regression tests (beside existing tests)

- OTP: issue function uses no `random()`; wrong code 5 times locks the challenge; correct code still accepts; staff relay still returns a code; anon cannot call the staff read.
- Extraction: mismatched path, other-organisation document, and non-staff caller are all refused before download; a normal upload still extracts.
- Import: an extra column in a record is dropped at the validator; unknown target table refused; a valid synthetic fixture still dry-runs identically.
- Devices: the historical file has no unguarded owner UPDATE policy; owner can heartbeat but cannot change status/capabilities; admin still can.

## Verification and receipt

Focused tests, build, quick security scan, then a fresh deep scan; report each of the four IDs as the scanner reports them. One commit, receipt in `docs/integration/`.

## Technical details

- New Drizzle migration `0007_…` for the OTP functions, challenge attempt column (nullable, default 0) and the `document_uploads` immutable-field trigger. Additive only.
- Files: `src/modules/customer-portal/lib/quote-portal.functions.ts` (error mapping for lockout), `src/modules/document-intake/lib/extract.functions.ts`, `src/modules/tenancy/ingestion/import.functions.ts`, `supabase/migrations/20260708071213_devices_registry_live.sql`, tests under each module's `__tests__/`.
