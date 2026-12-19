# Two-blocker security remediation — 7 December 2026

## Scope and source

Starting editor commit: `e5cb99ee` (Native CRUD owner-scoped history).
This is editor-local remediation, not canonical Atlas reconciliation or deployment authority.

### Document extraction — `lov_finding_cf7e941fa89f8e64`

Changed `src/modules/document-intake/lib/extract.functions.ts`:

- Validate `documentId` as a UUID before the handler.
- Retain authenticated middleware, staff check, non-null organisation and active-organisation verification.
- Require `uploaded_by` to equal the verified caller, not merely the path prefix named in a caller-insertable row.
- Validate the canonical file path against that caller.
- Download with the caller's storage client; remove privileged storage client use entirely. Storage denial has no privileged fallback.
- Refuse ownership/path failures before status updates, download or model work.

Staff document listing and read policies were not changed. Extraction of another uploader's document is now explicitly denied, including within the same organisation.

### Device approval — `lov_finding_cfed47730217c26d`

Read-only deployed inspection confirmed `to_regclass('public.devices')` is null. The cited historical device table therefore does not exist in this deployment. No device table was created, no historical migration was edited, and no device database policy was removed.

Existing forward migration 0006 defines a conditional owner-heartbeat guard blocking changes to status, capabilities and other privileged fields if the device table exists when that migration runs. Its function is present in the deployed database; there is no table to attach its trigger to here. This observation does not certify a future device installation or canonical Atlas database.

Changed `src/modules/devices/lib/helpers.ts`: admin/owner approval requires an explicit boolean true with no role-query error. Malformed values, nulls and errors deny access. Registration, trust, revocation and capability updates continue to call this guard before privileged access. Existing verified admin and owner-role approvals remain allowed; owning a device is not an owner role.

## Verification

- Full unit suite: **3,857 passed, 49 skipped**, 272 files passed and one skipped.
- New extraction handler suite: 14 passing cases, including foreign uploader/path, missing scope, staff/org lookup errors, traversal, authorised extraction and caller-storage denial without fallback. Provider calls are mocked; no paid model request was made.
- New device approval suite: 13 passing cases, including all four write paths denied to an ordinary device owner, malformed/error role denials and verified admin/owner allowance.
- Existing extraction path suite: four passing cases; existing device migration guard suite: two passing cases.
- OTP security suite: four passing cases; OTP response/lockout suite: two passed, nine PostgreSQL-dependent cases skipped. This turn did not execute the isolated transactional OTP regression suite.
- Full-suite skips comprise 40 opt-in authenticated live security cases and nine PostgreSQL-dependent OTP cases.
- Protected migration checks: **2/2 intact**; no migration files changed. Migration 0008 and adjacent OTP code remain untouched.
- Platform build/typecheck entries after code changes: **build OK**.
- Basic database security scan: no issues found by its completed checks. This is not a fresh deep code scan.
- Read-only deployed inspection: document-upload RLS enabled, anonymous SELECT denied, immutable upload-fields trigger enabled, and device table absent.
- Both exact blocking finding IDs were successfully marked fixed through security finding management; none were ignored. The tool reported 51 other active findings, outside this request.

## Release boundary

No deployed schema/data writes, credential changes, provider calls, sync/rebind, merge, publication or deployment. No live authenticated extraction or device-write round trip and no fresh deep scan were run. Exact-HEAD reconciliation was not repeated; the existing canonical publication gate remains held. These editor fixes are not represented as production-deployed fixes.