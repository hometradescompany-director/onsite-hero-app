# Deep-scan blocking findings remediation — 2026-12-06

Targeted remediation for the four critical findings from the 2026-12-06 19:45 UTC `agent_security_v2` scan of `2b0d5bb17b2631735cb50ca18e7a903c66bd6601`.

## Summary of changes

1. **`lov_finding_425ece719da722a1` (quote portal OTP):**
   - Migration `drizzle/migrations/0007_harden_portal_otp_and_document_uploads.sql` replaces `portal_issue_otp` to generate 6-digit codes via `extensions.gen_random_bytes(4)` (removing `random()`), adds a 15-minute per-quote issue throttle (max 5), adds `failed_attempts` to `portal_otp_challenges`, and updates `portal_accept_quote` to lock out and consume a challenge after 5 failed attempts.
   - Preserves staff relay (`portal_pending_otp` revoked from `PUBLIC, anon`, granted to `authenticated, service_role`).
2. **`lov_finding_cf7e941fa89f8e64` (document extraction path):**
   - `src/modules/document-intake/lib/extract.functions.ts` now enforces `is_staff`, `in_active_org`, and `validateIntakeStoragePath(doc.storage_path, doc.uploaded_by)` before any `supabaseAdmin.storage` download.
   - Migration `0007` adds `trg_document_uploads_immutable_fields` (`BEFORE UPDATE ON public.document_uploads`) so non-service-role callers cannot alter `storage_path`, `uploaded_by`, or `organisation_id`.
3. **`lov_finding_8cc4bba5a5afeabf` (fixture import boundary):**
   - `src/modules/tenancy/ingestion/import.functions.ts` now validates and reconstructs every record in `validateAndSanitizeFixtureInput` using the shared per-table allowlist (`sanitizeRecordPayload` in `contract.ts`) and rejects unknown record types.
4. **`lov_finding_cfed47730217c26d` (device self-trust):**
   - `public.devices` does not exist in this database; migration `0006` already installs `guard_device_owner_heartbeat_update()` and attaches it whenever `public.devices` exists.
   - Historical unapplied file `supabase/migrations/20260708071213_devices_registry_live.sql` is immutable in the editor (platform migration-history protection), so it was not edited; a regression test verifies any future Drizzle migration creating `public.devices` must attach `trg_devices_guard_owner_heartbeat`.