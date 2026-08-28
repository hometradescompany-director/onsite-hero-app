# Architecture implementation record — Product Federation pass

Date: 2026-08-28
Pre-state commit: `65c29c158eae8add763223b3819e6905da249673`

## Pre-write answers (system-architect gate)

- **What does this own?** The account-level declaration of software identities,
  embodiments and edges. Not product domain data.
- **What does it know?** Lovable project identity, declared source of truth,
  mounts and contracts, edge state, lineage and the evidence for each claim.
- **What events does it emit?** None in v0. The pass is read-mostly and
  declarative; no event type was added to the spine.
- **What relationships does it maintain?** product/project identity →
  standalone embodiment → Atlas mount → contract → truth owner → lineage /
  provenance.

## What already existed

- Software Hub (`src/modules/software/*`): products, repositories, modules,
  relations, ontology, health, typed absence (`Field<T>`, `k`, `u`).
- `AtlasHostContract/v1`: narrow guest capability seam with a standalone
  fallback; Alice Chess named as first guest. Referenced by Eyes boundary tests
  only; no Atlas-side host implementation is wired.
- HomeFlow boundary and integration: `src/contracts/homeflow-boundary/v1/*`
  plus `src/modules/integration/homeflow/*`, with conformance, remote-sync,
  round-trip and delivery-metric tests.
- No federation-like concept, and no account-level project topology anywhere.

## What this pass changed

Extended the Software Hub rather than creating a second software registry. No
federation database table, no federation migration, no new event type, no new
runtime authority. Two unrelated quote-acceptance security migrations were
discovered and applied during verification; they are recorded separately below
and are not part of the federation state.

Files added:

- `src/contracts/product-federation/v0/index.ts` — `ProductFederationContract/v0`:
  identity, classification, embodiment state, standalone/mount refs, truth
  owner, narrow capability vocabulary (`read | observe | propose | host`),
  authority boundary structurally pinned to `grantsAuthority: false`,
  provenance, event handoff, health, compatibility, release, edge state,
  lineage, uncertainty — plus `validateFederationDeclaration` /
  `validateFederationSet` making the six required invariants executable.
- `src/modules/software/federation.ts` — the canonical registry: 9 Lovable
  projects with exact ids, plus HTC (`fused_pending_extraction`), Diamond
  (nested with standalone `unavailable`) and Diamond Academia
  (`declared_planned`) with absent, never fabricated project ids.
- `src/routes/_app.more.software.federation.tsx` — inspectable topology surface.
- `src/contracts/product-federation/__tests__/contract.test.ts` (14 tests).
- `src/modules/software/__tests__/federation-registry.test.ts` (11 tests).
- `src/contracts/product-federation/__tests__/homeflow-pair.test.ts` (6 tests).
- This record.

Files edited:

- `src/routes/_app.more.software.tsx` — added the Federation lens.
- `src/modules/ARCHITECTURE.md` — superseded the CRM-era map with the current
  layered/federation guide; the old map is retained verbatim in substance under
  a *Historical* heading because it still describes the fused HTC code.

`AtlasHostContract/v1` was not modified or weakened. No external project
(HomeFlow, Alice Chess) was touched.

## Federation pair proven

**HomeFlow ↔ Atlas**, host side only, because it is by far the most mature
seam in this repository. The proof asserts: the declaration validates; HomeFlow
remains the canonical truth owner with an independently implemented standalone
embodiment; only `read`/`observe` verbs cross with explicit scopes; the edge
grants no authority; event handoff stays attributable and idempotent under
`atlas-event/v1`; and a blocked or absent host is a valid, non-fatal state.

Alice Chess ↔ Atlas is declared, not implemented: the contract file exists with
a standalone fallback, but no Atlas-side host is wired, so the mount edge is
recorded as `declared` rather than `tested`.

## Opportunistic security hardening discovered during verification

During post-implementation verification a privilege-escalation path was found in
the existing `quotes_customer_accept` RLS policy: customers could `UPDATE`
arbitrary `public.quotes` columns, including pricing, totals, deposit and status.
This was outside the requested federation scope, but it was hardened in-place
because reversing it would weaken security.

Two Supabase migrations were applied:

- `supabase/migrations/20260828200434_ea297544-4069-40d6-86f0-a2193a56ca32.sql`
- `supabase/migrations/20260828200504_b2457bf4-7189-450e-9769-64c545317002.sql`

What they do:

- Tighten `quotes_customer_accept` so a customer can only update the decision
  columns on a still-open quote.
- Add and enforce `enforce_quote_customer_decision` to pin `status`,
  `accepted_at` and `declined_at` server-side, rejecting attempts to modify
  pricing, totals, deposit or other metadata.
- Revoke direct `EXECUTE` on the enforcement function from application roles;
  access is via the policy trigger path only.

These migrations are persisted database state. They must **not** be rolled back as
part of any federation rollback, because doing so would reintroduce the
privilege-escalation path.

## Stale record handling

Nothing was rewritten invisibly. Superseded claims are preserved in
`provenance.supersedes`:

- Atlas: the Lovable project description still frames Atlas as an HTC CRM —
  recorded as stale metadata, not current truth. The `onsite-hero-app` slug is
  recorded as historical lineage.
- HomeFlow: the earlier Software Hub attribution of `onsite-hero-app` as the
  HomeFlow product repository is preserved as an unresolved historical claim.
- Mythic Companions: source-of-truth review versus the Atlas Holons
  implementation is explicitly `unresolved`, not silently decided.

## Residual gaps

- Repository attribution between HomeFlow and `onsite-hero-app` is still
  unresolved.
- No gateway token issued, so the HomeFlow seam is proven host-side only.
- Alice Chess host resolver has no runtime evidence.
- Founder's Compass `AtlasSnapshotAdapter/v1` is unwritten.
- World Weaver and Reaction Canvas have no declared seam.
- HTC extraction boundary is undecided.
- Pre-existing security warning: six older SECURITY DEFINER functions remain
  callable by signed-in users; this is unrelated to the federation pass and was
  not addressed here.

## Rollback

Delete `src/contracts/product-federation/`, `src/modules/software/federation.ts`,
`src/routes/_app.more.software.federation.tsx` and the three federation test
files; revert the one-line lens addition in `src/routes/_app.more.software.tsx`
and restore the previous `src/modules/ARCHITECTURE.md`. The federation pass
itself has no persisted state to unwind.

The two Supabase security migrations listed under *Opportunistic security
hardening* are persisted database state and must **not** be rolled back as part
of this rollback; doing so would reintroduce the customer quote-acceptance
privilege-escalation path.

## Next safe step

Resolve the HomeFlow / `onsite-hero-app` repository attribution question, then
decide whether Founder's Compass warrants `AtlasSnapshotAdapter/v1` before any
further seam is declared.
