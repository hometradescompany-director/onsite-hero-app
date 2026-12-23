# Message envelope integration — prepared for review, 23 December 2026

Status: **built and tested locally, not published.** Recipient order as decided by Jarrod: Swarm Home Hub first (canonical), Hero's companion second (first human-facing demonstration).

## What was promoted, unchanged

Five files from canonical Atlas `hometradescompany-director/atlas@846422f37f46c790dd1e752ba7e2edd18dbec33e`, byte-identical (git blob ids match upstream):

| File | Blob |
| --- | --- |
| `src/contracts/message-envelope/README.md` | `16fadda3` |
| `src/contracts/message-envelope/v1/index.ts` | `ceea72a2` |
| `src/contracts/message-envelope/v1/receipts.ts` | `9d47c3c8` |
| `src/contracts/message-envelope/__tests__/envelope.test.ts` | `ae5b4958` |
| `src/contracts/message-envelope/__tests__/receipts.test.ts` | `56b817dc` |

No field, state or refusal reason was added. Hero supplies only the `verify` callbacks and the durable memory the contract's README asks its owner for.

## The four questions

- **Owns:** nothing new. The Gateway module gains the binding; the event spine stays the single store.
- **Knows:** the authenticated caller (session or Gateway token), Gateway capabilities, the companion register, stored conversation rows.
- **Emits:** `message.envelope.admitted`, `message.receipt.accepted|delivered|observed|acted` (pillar `communications`, cell kind `message_recipient`).
- **Relationships:** receipt rows point at their envelope's spine event; evidence references point at conversation rows. No copied content.

## Pieces

- `src/modules/gateway/lib/message-authority.ts` — pure. Code-fixed receiving authority (`gateway-client:swarm-home-hub`, `companion:<slug>`; every other address, including every external channel, has none). Sender binding: a signed-in person to an existing companion; admin/owner to Swarm; a Gateway client only with `propose:message` scoped to exact recipients and purposes. State-specific attestation: Swarm with `observe:message_receipt` scoped to exact states; the companion surface for accepted, delivered, observed — never acted.
- `src/modules/gateway/lib/message-ledger.ts` — durable admission and receipts over a store interface; `message-ledger.server.ts` is the spine-backed store.
- `src/routes/api/public/v1/messages.ts` (inbox, `read:message`) and `message-receipts.ts` (`observe:message_receipt`) — Swarm's receiving boundary. Pull only; no transport or dispatch.
- `src/modules/companions/chat/envelope.server.ts` + `src/routes/api/chat.ts` — each new turn is admitted before any model sees it.
- `src/components/htc/MessageReceiptsPanel.tsx` on System Events — four independent receipts per message.

## Spine verification (step 3)

The live spine has `system_events_dedup_key_uniq` (unique, partial on `dedup_key IS NOT NULL`). `message-spine-postgres.test.ts` reproduces that index on a disposable PostgreSQL: one winner among twelve simultaneous writers, and the same refusal after a database restart. It ran green on PostgreSQL 18.7; it skips where no complete local PostgreSQL exists (including the default sandbox), so CI coverage depends on the runner.

## Known gaps and stricter-than-contract behaviour

1. **Spine rows are not immutable.** Nothing in the database stops privileged code from changing or deleting a receipt row. Closing it needs a trigger (a schema change, deliberately not made here).
2. **Liveness coalescing is read-then-write**, so two simultaneous liveness envelopes can both be admitted.
3. **An (actor, id) pair is refused for good**, not just until expiry.
4. **Swarm holds none of the three grants** (`read:message`, `observe:message_receipt`, and no sender holds `propose:message`). Both new endpoints refuse until an owner grants them. Nothing in Hero sends to Swarm yet.
5. **Swarm's side is unproven.** Scenarios are synthetic and run only in this repository; Atlas and Swarm have not been validated together.
6. **Companion chat now fails closed**: if admission is refused or the spine cannot be written, the turn is not sent to a model.
7. **The companion path was not exercised against a live model** (no paid calls). Its receipts are covered by a test with a stand-in conversation table.
8. **External messaging stays off.** The SMS stub and inbound webhook are untouched; no consent record exists yet.
