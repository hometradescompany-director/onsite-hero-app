# Architecture / security pass — 2026-08-28 (continuation)

Scope: continuation of the federation pass. No new Lovable projects, no new
database migrations, no publication, no deployment, no secret minted or rotated.

## 1. Repository attribution corrected

`repo.onsite-hero` (`Endless-Technologies/onsite-hero-app`) was attributed to
Home Flow AI on inference alone. It is in fact the historical Lovable slug of
**this** Atlas/HTC repository.

- `repo.onsite-hero` now sits under `product.atlas`, purpose typed `known`.
- `product.homeflow.repositoryIds` no longer contains it; HomeFlow's own
  repository URL stays typed **unknown** rather than guessed.
- The `contains` relation is now `product.atlas -> repo.onsite-hero`, confidence
  `observed`.
- History preserved: `obs.repo-ambiguity` is retained verbatim and marked
  `explained`; `obs.repo-attribution` records the correction and its evidence.

## 2. AtlasSnapshotAdapter/v1 (Founder's Compass)

New contract, host side only.

| File | Role |
| --- | --- |
| `src/contracts/atlas-snapshot-adapter/v1/index.ts` | Contract, scope vocabulary, canonicalisation, FNV-1a hash, expiry, tamper check |
| `src/contracts/atlas-snapshot-adapter/v1/host.ts` | `generateAtlasSnapshot()` producer over `FEDERATION_REGISTRY` |
| `src/contracts/atlas-snapshot-adapter/__tests__/conformance.test.ts` | 9 conformance tests |

Owns nothing. It is a **derivative projection**; Atlas remains canonical truth.

- Scopes: `federation.topology`, `federation.edge_health`,
  `federation.open_uncertainty`. Any other scope **fails closed**; an empty
  scope set is rejected rather than defaulting to everything.
- No route, no transport, no mutation path — how a snapshot reaches project
  `2429f7fa` is undeclared and stays typed unknown.
- Deterministic content hash over contract + scopes + sections (excludes
  timestamps) so a consumer detects drift without trusting the sender.
- `grantsAuthority: false` on the envelope and on every topology entry.
- Asserted to carry no credential material and no endpoints.

Edge state recorded as `implemented` (host side), **not** `tested`: no consumer
has been observed reading a snapshot.

## 3. Mythic Companions lineage review — closed

Resolved to `canonicalTruthOwner: "atlas"` on in-repo evidence
(`MYTHIC_INTEGRATION_MANIFEST`): the framework was transplanted into Atlas,
which owns the register, memory schema, adapter, portraits and route tree.

- Ownership covers the **transplanted implementation only**. Anything still
  living solely in project `3bf0067a` is out of scope and typed unknown.
- Recorded as lineage (`predecessor`/`successor`), never a mount: no federation
  contract, no runtime dependency.

## 4. HomeFlow seam proven end to end — with ephemeral credentials only

`src/contracts/product-federation/__tests__/homeflow-seam-e2e.test.ts` (9 tests)
mints per-run `crypto.randomUUID` secrets in-process and proves:

- capability gate fails closed with no capability, and again on contract drift;
- signed inbound envelope -> tenant/capability authorisation -> canonical
  record -> signed outbound acknowledgement, verified with a real signature;
- attribution (`tenant_ref`, `causation_id`) survives the round trip and no
  secret crosses the boundary;
- a foreign-signed event, a tenant without the capability, and an unregistered
  tenant are all refused;
- replaying the same event yields exactly one canonical record.

HomeFlow's edge stays `tested`. **No production gateway token exists** — that
absence is asserted by the test itself so the record cannot drift.

## 5. Protected-migration rollback guard

`scripts/protected-migrations.mjs` + `.github/workflows/protected-migrations.yml`
(`bun run check:protected-migrations`).

Pinned by SHA-256:

| Migration | Why protected |
| --- | --- |
| `20260828200434_ea297544-…sql` | Customer may only accept/decline their own open quote; all other columns pinned |
| `20260828200504_b2457bf4-…sql` | Decision timestamps set server-side; direct execute revoked |

**Rolling back this pass must not touch these two files.** Reverting them
reintroduces quote-acceptance privilege escalation. The guard fails CI on
deletion or edit; superseding one requires a NEW migration plus a hash update
with a stated reason in the same commit.

Live database verified 2026-08-28: both triggers present on `public.quotes`
(`enforce_quote_customer_decision`, `quotes_customer_column_scope`); execute
revoked from `authenticated` on both guard functions and on
`portal_accept_quote` / `portal_decline_quote`.

Static regressions: `src/modules/quotes/__tests__/quote-decision-security.test.ts`
(6 tests) — runnable in CI without a database.

## 6. Rollback plan

Revert only: the two new contract directories, the two new test files,
`scripts/protected-migrations.mjs`, `.github/workflows/protected-migrations.yml`,
and the registry/federation edits above. **Explicitly excluded from rollback:**
the two protected quote-security migrations and their guard.

## 7. Residual typed unknowns

- HomeFlow production gateway token: not issued.
- HomeFlow's own repository URL: undeclared.
- Founder's Compass consumer and snapshot transport: unobserved/undeclared.
- Unmigrated residue in Mythic prototype project `3bf0067a`: uninspected.
- Six older `SECURITY DEFINER` linter warnings predate this pass and remain.
