# Token Calculator + Input Fingerprint on the Cloud page

Add a client-side estimator to `/more/cloud` that turns pasted text into a token estimate, a pessimistic AUD cost, a budget verdict, and a deterministic visual fingerprint of the exact input that was priced.

## What you get

A new "Token calculator" card on the existing Cloud page:

- A text area for prompt/input text, plus a max-output-tokens field and a model picker.
- Live results: estimated input tokens, output tokens, and estimated AUD cost per call, with a small "x N calls" multiplier so you can price a batch.
- A budget verdict badge — allow / needs approval / denied — with the reason text, using the same rules that already govern spend today.
- A fingerprint strip: a short hex digest of the canonical estimate input rendered as a deterministic colour glyph grid, plus the digest text and a copy button. Identical inputs always produce the same glyph, so two estimates can be compared at a glance.

Nothing calls a model, spends credits, or writes to the database. It is pure local arithmetic over existing rules.

## Reuse, not new truth

- Token estimate: existing `estimateTokens` (`src/modules/cloud/budgets.ts`).
- Cost: existing `estimateVertexCostAud` with existing `DEFAULT_MODEL_RATES`.
- Verdict: existing `assessSpend` against the budget settings the Cloud page already loads (ceilings, daily/monthly remaining, approval threshold, emergency disable).
- Digest: existing `stableDigest` / `canonicalJson` (`src/cropzero/protocol/hash.ts`) — deterministic, non-cryptographic, already used for plan identity.

No new module, registry, table, migration, server function, or route. No duplicated rate table or duplicated budget logic.

## Technical detail

1. `src/modules/cloud/token-estimate.ts` — thin pure composer:
   - `buildTokenEstimate(input)` where input is `{ model, text, maxOutputTokens, calls, spentTodayAud, spentThisMonthAud, settings }`.
   - Returns `{ inputTokens, outputTokens, perCallAud, totalAud, verdict, reason, digest, fingerprintCells }`.
   - `digest = stableDigest({ model, text, maxOutputTokens, calls })` so the fingerprint identifies the exact priced input.
   - `fingerprintCells` derives a fixed 4x4 grid from the digest hex: each cell gets an index into a small semantic-token palette. Pure function, no DOM.
2. `src/components/cloud/TokenCalculatorCard.tsx` — presentational card using existing `HtcCard`, `Textarea`, `Input`, `Button`, badge styling and semantic tokens only (no hardcoded colour utilities). Renders the fingerprint as CSS grid divs, not an image.
3. `src/routes/_app.more.cloud.tsx` — mount the card in the existing layout, passing the already-fetched budget settings and current spend. No other change to that route.
4. `src/modules/cloud/__tests__/token-estimate.test.ts` — determinism (same input → same digest and cells), digest changes when model/text/max-output/calls change, verdict boundaries (allow, approval threshold, over daily remaining, Vertex per-request ceiling, emergency disable), and unknown-model fallback rate.

Verification: focused vitest run, unfiltered `bunx tsgo --noEmit -p tsconfig.json`, and `/more/cloud` returning 200.

## Out of scope

No live model calls, no persistence of estimates, no changes to budget defaults or existing spend logic, no publishing or deployment.
