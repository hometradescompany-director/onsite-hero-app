# Connect the owner's OpenAI account to Atlas chat — via Atlas's existing secret system

## Verified this turn (names/presence only)
- Chat endpoint: `src/routes/api/chat.ts` (POST `/api/chat`), server-side. Uses `google/gemini-3-flash-preview` through the built-in gateway (`LOVABLE_API_KEY`), read directly from `process.env` — it does not go through Atlas's secret system today.
- `OPENAI_API_KEY`: not configured anywhere. Not registered in Atlas's secret registry either.
- Atlas secret system (`src/modules/secrets/`): `registry.ts` lists every credential with a class; outside-service keys use class `provider_external` (e.g. RESEND_API_KEY, LOVABLE_API_KEY). `resolver.server.ts` returns the value in-process only plus a value-free receipt; `secretPosture` reports state without values. Provider-issued keys are never manufactured.
- Root Secret Manager (`root.server.ts`) currently holds only the Atlas root secret, and needs a Google Cloud identity. That identity is absent (no GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON, no K_SERVICE), so Secret Manager cannot hold an OpenAI key today.

## Smallest change that reuses the existing system (after approval)
1. Register `OPENAI_API_KEY` in `registry.ts` as `provider_external`, consumer `src/routes/api/chat.ts`, not rotatable by Atlas.
2. In the chat handler, obtain the key with `resolveSecret("OPENAI_API_KEY")` (receipt only in any log). If present, stream through `@ai-sdk/openai` Responses with `store: false`; if absent, keep today's gateway path unchanged.
3. `bun add @ai-sdk/openai` (only package change).
4. Tests: descriptor exists with correct class; receipt never contains the value (`containsSecretValue`); absent key -> gateway path; present key -> OpenAI path.

## Where the key value lives
- Today: the platform's encrypted secret store (owner enters it in a secure form; I can open it after approval). The resolver reads it from there.
- Later, Secret Manager: needs a Google Cloud identity first; extending `resolveSecret` to read provider keys from Secret Manager is a separate step.

## Chat behaviour to keep
Persona lookup + 400 on unknown persona; signed-in memory, threads, saved messages; signed-out notice; Atlas context block; streaming; fact extraction stays on the built-in gateway. No deploy.

## Open question
Which OpenAI model should chat use?
