# Fix OpenAI key save via Google Cloud connector (WIF)

Scope: finish and verify this only. MTP route and Gemini selector stay deferred (recorded in roadmap.md).

## Steps
1. **Inspect the failed save.** Reproduce a save signed in as owner, capture the exact server error (status, Google `error.status`/reason), the target project, and the acting service account (read via connector configuration — names only, no tokens). Report verbatim.
2. **Enable Secret Manager API** on the target project if the error or a `serviceusage` GET shows it disabled (one confirmed mutation, `secretmanager.googleapis.com` only).
3. **Check IAM on the impersonated service account.** `testIamPermissions` for `secretmanager.secrets.create`, `secretmanager.versions.add`, `secretmanager.versions.access`. Grant only what is missing, preferring a binding scoped to the single secret `atlas-openai-api-key` (create needs project scope: smallest role covering it). Double-confirm before any IAM change, per Google Cloud connector safety rules.
4. **Remove the service-account-JSON requirement from this path.** The gateway transport already exists in `root.server.ts`; fix the remaining stale messages in `resolver.server.ts` (cloud_identity_missing text) and `openai-credential.server.ts` so they name the Google Cloud connector, and make sure status/resolve treat `connector_gateway` as a valid identity. Add a test: gateway-only env resolves and saves without the JSON.
5. **Verify save + retrieval** with a real key entered by the owner in the form (I never see it): save returns fingerprint; server-side `resolveSecret("OPENAI_API_KEY")` reports `ready / secret_manager` with matching fingerprint — no value printed or logged.
6. **Audit + display.** Each successful save writes one `system_events` row: owner user id, timestamp, secret reference (`atlas-openai-api-key`), fingerprint — nothing else. Cloud page card shows the latest saves (who, when, reference, fingerprint) via an owner/admin-only server function.
7. Run focused tests, full suite at 4 GB, typecheck; commit with receipt. No publish.

## Blocker to expect
Step 5 needs you to paste the real key into the form once steps 1–4 pass.
