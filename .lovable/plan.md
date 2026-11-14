# Connect the owner's OpenAI account to Atlas chat

## Current state (verified this turn)
- Chat endpoint: `src/routes/api/chat.ts` (POST `/api/chat`), server-side only.
- Model: `google/gemini-3-flash-preview` via the built-in AI gateway (`createLovableAiGatewayProvider`, `LOVABLE_API_KEY`).
- `OPENAI_API_KEY`: **not configured** (12 secrets present, none named OPENAI_API_KEY).
- Memory fact extraction (`recordFactsFromExchange`) also uses `LOVABLE_API_KEY`.

## Owner step (no code)
Add `OPENAI_API_KEY` in Project Settings → Secrets. Never paste it in chat. I have no tool to open the secure form directly in this mode.

## Smallest wiring change (after approval)
1. `bun add @ai-sdk/openai`.
2. In `src/routes/api/chat.ts` only: read `process.env.OPENAI_API_KEY` inside the handler; if set, use `createOpenAI({ apiKey }).responses("<model the owner picks>")` with `store: false`; if unset, keep today's gateway path unchanged (fallback, not removal).
3. Leave fact extraction on `LOVABLE_API_KEY` unless the owner says otherwise.
4. One test: key absent → gateway path chosen; key present → OpenAI path chosen.

## Behaviour to preserve
- Persona lookup (register first, bundled cast fallback) and 400 on unknown persona.
- Signed-in memory, thread creation, saveMessages on finish; signed-out notice.
- Atlas context block; streaming `toUIMessageStreamResponse`.
- Key never in client, logs, repo; no deploy.

## Note
The same OpenAI models are already available through the built-in route billed at provider list price on monthly plan credits, with usage logs and limits. Owner chooses; plan proceeds on own key.

## Open question
Which OpenAI model (e.g. a specific GPT id)?
