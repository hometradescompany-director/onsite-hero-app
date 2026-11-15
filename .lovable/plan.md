# Gemini without a key, live OpenAI chat, publish and history check

Seven asks, grouped into four steps. Your actions are marked **(you)**. Everything else I do and record in the receipt.

## 1. Gemini with no key to paste (plan first, then build after your approval)

**Route.** Atlas reaches Gemini through Google's Vertex AI, using the Google connection you already linked ("Jarrod's Google Cloud API", the `smart-setting-514808-f8` project). Google lets that connection in by its identity. There is no key to paste, store or leak.

**What Google needs (you):** in that project,
- turn on the "Vertex AI API" (billing is already on), and
- give the connection's account (`gdrive-link@clear-coyote-505919-h1…`) the "Vertex AI User" role.

I won't change Google access settings myself. Before building, I'll run a read-only check that the permission is there and show you the exact result.

**Wiring into chat:**
- Add Gemini as a choice in Atlas chat, next to OpenAI. Its replies stream into the same chat window.
- Gemini only answers when you pick it. If it fails, chat shows Google's reason. It never quietly switches to another model.
- Each Gemini reply writes a history entry showing which provider answered and that no stored key was used.
- The Gemini choice has been on hold until now. This plan is the go-ahead to turn it on.

## 2. Codex refusal check

- Signed in as you, I submit one real Codex document with `grants_authority: true` to your active organisation.
- I confirm it shows under Documents as **refused**, with the reason "grants_authority must be exactly false".
- Codex documents can't be deleted. This one stays as a permanent refused record, which is the point of the check.

## 3. OpenAI live in chat, plus a second key

- **Your saved key isn't used by chat yet.** Publishing alone won't change that: chat still reads the old single-key setting, not the key list. As part of this plan I'll point chat at your saved key list. If the key list doesn't answer, chat shows the reason instead of falling back to the old setting.
- I send one real test message in the preview and confirm a real OpenAI reply comes back before publishing.
- **Second key (you):** paste a second real key on the Cloud page, for example a second-purpose OpenAI key or a Gemini key from AI Studio. I can't create or invent one. Then I confirm the save history shows your email, the time and the key's reference name, never the key itself.

## 4. Publish, then check the history log

- **Before publishing:** run the security scan, run the full test suite, and confirm the preview builds. Any critical findings come back to you first.
- **Publish once** with everything: the map, homepage and Codex fixes, the Cloud page, OpenAI in chat, and Gemini (if step 1 is approved and passes).
- **The Codex rule is already live.** The preview and the real site share one database, so that change applied when I made it.
- **History log audit:**
  - List every feature that writes history: about 40 automatic database recorders plus the app-side writers (gateway, steward, Codex, key saves, Swarm hand-off, and others).
  - For each one, check its newest live entry for who did it and when.
  - Check that key saves also carry the key's reference name and fingerprint, and never the key.
  - Features with no entries yet are marked "no entries yet", not "passing".
  - Results go into a table in the receipt.

## Order and stopping points

```text
[you] Google: Vertex AI API + role  ->  read-only check  ->  build Gemini + key-list chat
-> tests + preview chat test  ->  Codex refusal check  ->  [you] second key  ->  confirm history
-> security scan  ->  publish  ->  history audit on the real site
```

If Google's check fails, Gemini stops there. OpenAI, the fixes and the audit still go ahead.

## Technical notes
- Vertex calls go through the connector gateway at `/aiplatform/v1/projects/{GOOGLE_CLOUD_PROJECT}/locations/{region}/publishers/google/models/{model}:streamGenerateContent`.
- New server module under `src/modules/secrets/provider-credentials/`. `provider-select.server.ts` gets a `gemini-vertex` road. The key list's `runtimeConsumers` gets chat added.
- No new tables or registries. Events reuse `system_events` (`chat.provider.answered`).
- Tests come first: provider selection, fail-closed errors, no fallback, and events with no secrets in them.
- The audit is a read-only query over the trigger list (`pg_trigger` → functions inserting into `system_events`) and the code writers, joined to each writer's newest event.
