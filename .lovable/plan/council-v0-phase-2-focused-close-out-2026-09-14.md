# Council/v0 — Phase 2 (focused close-out)

Phase 1 built the Council module (seats, transcript, gateway adapter, server
functions) and the Council screen. Phase 2 finishes it honestly: fix the broken
prop, prove the one live path, and record the standing.

Bounded runtime is authorised: only the single already-evidenced Gemini path
through the Lovable AI Gateway. No new provider, credential or transport.

## What changes

1. **Build fix** — the Council page passes `description` to `PageHeader`, which
   takes `subtitle`. Rename that one prop.

2. **Live path, bounded** — the Gemini seat speaks through the existing Lovable
   AI Gateway path already used elsewhere in Atlas. Bounds enforced in the
   adapter: only seats resolved `connected` may speak; one call per seat per
   round; output ceiling and request timeout; no tools or function calling; a
   provider failure is recorded as a failed turn on that seat only, with the
   other seats' replies preserved. A failure is never summarised into agreement.

3. **Every other seat stays silent** — Codex, Copilot and Lovable keep their
   identity evidence and an absent transport. Astra, Luna, Terra and Victor stay
   named with unbound providers. The screen shows each seat's state and what is
   missing before a message is sent; nothing is ever rendered as a reply that a
   model did not produce.

4. **Second round** — optional round two lets connected seats respond to the
   round-one transcript. Ordering, parent turn, session id, timestamps and the
   binding recorded at the time of speaking are preserved on every turn.

5. **Seed record** — add a separately authorised entry for the Council with an
   explicit non-equivalence note: it is not the ethical review panel and not the
   mythic senate, both of which stay exactly as they are. Append a promotion
   receipt; nothing existing is edited or deleted.

6. **Receipt document** — `docs/integration/council-v0-implementation-receipt-2026-09-14.md`
   listing, seat by seat, what is live, what is declared and what is unavailable,
   plus the invariant that a seat at this table holds no authority.

## Verification

- Focused Council module tests: unbound seats cannot emit; no seat grants
  authority; a provider failure preserves partial results; transcript keeps
  provenance and turn order; the live Gemini adapter path exercised once.
- Typecheck, then the full suite.
- One real Council message sent through the running app to confirm the live path
  answers and the silent seats stay silent.

## Boundaries held

No GitHub write. No publication or deployment. No new credentials or secret
values in code or logs. No activation or reinterpretation of any deferred seed.
If any binding would have to be guessed, it stays a typed absence.
