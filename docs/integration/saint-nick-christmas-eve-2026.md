# Saint Nick — Christmas Eve 2026 giving run (first manifest)

Status: **sealed proposal. Nothing delivered, nothing accepted, nothing activated.**
Initiation record: onsite-hero-app#30 (24 December 2026). Doctrine standing: **candidate, not ratified.**

Source: `src/modules/saint-nick/runs/christmas-eve-2026.ts`, checked by
`src/modules/saint-nick/__tests__/christmas-eve-2026.test.ts`. No new module, table, route, event or screen.

## The development

`dev.message-envelope-ledger` — Hero adopted the canonical Atlas message-envelope contract unchanged and bound it
to the Gateway and the event spine. Acceptance: Jarrod Cobb, 23 December 2026; provenance
`onsite-hero-app@23ddd5c7` and `docs/architecture/message-envelope-integration-2026-12-23.md`.

Eligibility (existing `assessEligibility`): crosses three organs (evidence, stewardship, communications), three
speeds, and alters continuity dimensions. No blockers.

## Manifest (distribution `sn.2026.12.24`)

| Recipient | State | Receives | Withheld, with reason |
| --- | --- | --- | --- |
| Canonical Atlas repository (upstream) | ready | conformance evidence; adopter gap report (both notes) | boundary marker, receipt rule (not the named recipient); live grants (lacks capability) |
| Swarm Home Hub (named recipient, owner decision 23 Dec) | deferred — opens on its own terms | receiving-boundary marker | both notes (not the contract owner); receipt rule (cannot accept a rule); live grants (lacks capability) |
| Home Flow | not applicable | nothing | all five — no consent or relationship to this development is recorded |

Granted 3 facets, withheld 12. No capability is granted to anyone. Receipts supplied by recipients: **0**.
Delivery ledger: both owed recipients outstanding.

Rollback: the gifts are notes and one marker; nothing is installed. Withdraw by closing the proposal.

## Gift drafts (not sent)

### For the canonical Atlas repository — one issue, to open only after ratification

> **Adopter report: message-envelope/v1 taken unchanged by Hero**
> Hero took the five contract files byte-identical from `846422f3` (blob ids `16fadda3`, `ceea72a2`, `9d47c3c8`,
> `ae5b4958`, `56b817dc`) and added no field, state or refusal reason. The contract tests pass there, with 11
> synthetic ledger scenarios on top.
> Offered for the README's "left to the owner" section, each from practice: (1) receipt rows on the spine are not
> immutable without a trigger; (2) liveness coalescing done read-then-write admits two simultaneous envelopes;
> (3) an (actor, id) pair ends up refused for good, not until expiry; (4) a unique partial index on the dedup key
> gave one winner among twelve simultaneous writers and the same refusal after restart, on disposable PostgreSQL.
> Nothing is requested. Decline or close freely.

### For Swarm Home Hub — one marker, to open only after ratification

> **Marker: a receiving boundary exists for you in Hero**
> Hero exposes a pull-only inbox (`/api/public/v1/messages`) and a receipt endpoint
> (`/api/public/v1/message-receipts`). Both refuse today: no grant has been issued, and nothing is sent to you.
> Receipts are four separate statements (accepted, delivered, observed, acted); none is inferred from another.
> No action is required. Accept, defer or decline with a reason.

## Third-party open-source candidates

**None verified.** The nine forks under the owner's account (inferssd, alchemy-logging, HeliBoard, keycloak,
codex-action, masa-oracle, Genesis, rkyv, .github) carry no change of their own on their main branch as of
24 December 2026, and this repository records no reproduced third-party defect. A candidate needs a reproduced
defect or a written fix first; an announcement is not a contribution.

## Gaps

Ratification
1. The doctrine is a candidate. The owner must ratify it, or record that this run proceeds under candidate standing.
2. Licence: `LICENSE` is Apache-2.0 and `LICENSE.md` is a proprietary notice in the same public repository. Which
   governs text sent to another repository is the owner's decision under C19.

Runtime
3. No receipt store is persisted; a recipient's reply has nowhere durable to land except this file.
4. No recipient implements the chimney (inspect, validate, accept, defer, reject, activate, report).
5. `thankYouLedger` labels an incomplete run "distributed" even when nothing was delivered, and its owed count
   leaves out recipients that opened without deciding. Not used by this run; not changed.
6. Swarm Home Hub holds none of the message grants and its receiving side is unproven.
