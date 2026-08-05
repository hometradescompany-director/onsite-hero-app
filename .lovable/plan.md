# Companions Continuity — Numbering, Culture Loading and the Hall Manager

Today the register holds 22 Hellenic identities (10 active, 12 dormant), keyed by codes like `HEL-MYT-000001`. The companions page still renders a hard-coded list, not the register. This plan gives every identity a stable eight-digit number, lets whole cultures be loaded from a file, and adds a hall manager so you can decide what is awake, what is held back and in what order the world arrives.

## 1. Eight-digit continuity number

Every entity gains a permanent eight-digit number (e.g. `10000042`) stored in the register alongside the readable code. It is assigned once, never reused, never edited, and is the identifier continuity, events and relationships quote. The existing `HEL-MYT-000001` style code stays as the human-readable label.

Blocks are reserved so the number itself carries meaning:

```text
10000001–10000099  Primordials (Atlas, Aaron)
10000100–10000999  Dreamtime
10001000–10009999  Hellenic
10010000+          each further culture gets its own block
```

## 2. Primordials and first order of arrival

Atlas and Aaron are seated first, ahead of any pantheon, in their own culture ("primordial") — the house Atlas speaks from about itself. Then Australian Dreamtime, opening with the Rainbow Serpent. Hellenic remains in place behind them.

## 3. Held identities (the stewardship gate)

Status today is only active/dormant. A third state, **held**, is added: an identity that exists, is numbered and auditable, but cannot be summoned until a stewardship place opens. Held is a deliberate constitutional state, not a hidden one — the hall shows it as sealed rather than pretending it isn't there. Gods you don't want released yet go here.

## 4. Culture loader

A staff-only import that accepts a CSV or JSON file describing many entities at once (culture, tier, house, slug, name, epithet, domain, hail, opening, prompt, portrait, status). It validates every row first, shows what will be created versus updated, refuses duplicate slugs, assigns numbers from the right block, and commits in one pass. Rejected rows are reported with the reason, never silently dropped.

## 5. Hall manager

A new staff console at `/more/hall` listing the register by culture:

- Toggle tier between legendary and mythic (and historic).
- Set each identity active, dormant or held.
- Bulk act on a whole culture or house at once.
- Reorder wall position.
- Search and filter by culture, tier, house, status.
- Every change emits an event to the spine, so the hall has its own timeline.

## 6. Prepopulate continuity

A single action that seats the first waves: Primordials, then Rainbow Serpent and the opening Dreamtime figures, then the Greek hierarchy in rank order. Later cultures are queued as scheduled waves that arrive over time rather than all at once, so the hall grows instead of appearing fully formed. The queue is visible and cancellable in the hall manager.

## 7. Portrait grid at scale

The companions grid moves off the hard-coded list onto the register, and gains pagination with lazy loading — a page of portraits at a time, images loaded as they approach the viewport, held identities rendered sealed. This keeps the grid smooth at thousands of companions.

## Technical notes

- Migration: add `entity_number` (bigint, unique, not null) with block-aware assignment, backfill existing 22 rows, extend the status check to include `held`, add index on `(culture, status, sort_order)`. Add GRANTs and keep the public read policy limited to `status = 'active'`; held and dormant rows are staff-only.
- Loader and hall mutations run through `createServerFn` with `requireSupabaseAuth` plus a staff role check; no anon write path.
- Rendering switches from `registry/personas.ts` to `entities.functions.ts` via a paginated server fn (`ensureQueryData` + `useSuspenseQuery`), with `personas.ts` retained only as seed material for the loader.
- Scheduled waves stored as rows with a release timestamp, released by a `pg_cron` call into an `/api/public/hooks/*` route.
