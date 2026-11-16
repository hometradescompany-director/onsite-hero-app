# Gemini availability check (re-run 2026-11-16) — BLOCKED

## Check result (read-only, via "Jarrod's Google Cloud API")
- Project: smart-setting-514808-f8
- Identity: gdrive-link@clear-coyote-505919-h1.iam.gserviceaccount.com
- testIamPermissions ["aiplatform.endpoints.predict"] -> HTTP 200 `{}` (permission NOT held)
- serviceusage GET aiplatform.googleapis.com -> HTTP 403 PERMISSION_DENIED, reason AUTH_PERMISSION_DENIED, missing serviceusage.services.get (cannot confirm whether the Vertex AI API is on)

No Gemini call was made. No other model was used. No code, IAM, credentials, or daily plan/automation touched.

## Smallest corrective action (owner, in Google Cloud console)
1. In project smart-setting-514808-f8, enable "Vertex AI API".
2. Grant the identity above the role "Vertex AI User" (roles/aiplatform.user) on that project.
   Optional: "Service Usage Viewer" so Atlas can confirm the API state itself.

## After approval of this plan (once unblocked)
1. Re-run the same two read-only checks; continue only if predict is held.
2. Send the supplied review packet ONCE through the connector to Vertex
   `generateContent` (model gemini-2.5-flash, maxOutputTokens 700, 45 s timeout, no tools, no writes). If that model is not available, stop and report — no substitute provider.
3. Return Gemini's verbatim reply plus HTTP status, modelVersion, usageMetadata and measured latency. No default change, no storage.
