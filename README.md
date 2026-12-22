# Atlas

Atlas is a **lightweight orchestration layer**, not a CRM and not HomeFlow. Its
responsibilities are identity, navigation, permissions, events, evidence and
interoperability, exposed as services that a product layer (HomeFlow) can call
through documented, versioned interfaces.

Atlas and HomeFlow are **separate repositories and are not merged**. Atlas does
not consume HomeFlow; HomeFlow calls into Atlas across a governed boundary.

Built on **React 19 + TanStack Start + Vite 7 + Tailwind v4 + Supabase** (via
Lovable Cloud).

> **Release boundary.** [Release 1](mem/doctrine/compilation-release-1.md)
> records the 2026-08-09 doctrinal compilation and its historical "Hello, World"
> milestone. Compilation is not current proof of runtime operation, deployment,
> token configuration, approved claims, federation connectivity or federation
> authority. At that release boundary, Atlas↔HomeFlow synchronisation was
> **disabled**: receiver contracts, a gateway client and tests existed, while
> the release record declared no active `homeflow` token and zero approved
> knowledge claims. Current runtime, deployment, token, claim and federation
> state must be verified separately before asserting readiness.
> See the [current-facing documentation reconciliation](docs/integration/atlas-current-state-reconciliation-2026-10-12.md).
> The immediate milestone remains repository truthfulness and a verified receiver.

## What is actually implemented

| Area | State |
| --- | --- |
| Gateway (`/api/public/v1/*`) with capability-scoped clients | implemented, no active consumer token |
| `atlas-entity/v1` — resolve-or-create external entity map | implemented, disabled by absence of a token |
| `atlas-event/v1` — idempotent event ingestion | implemented, same |
| `atlas-knowledge/v1` — read + evidence feedback (`feng_shui`) | implemented; **zero approved claims** |
| Auditability (event + relationship timelines, absence kinds) | implemented (projection-time) |
| Cosmos / Atlas map lenses, consoles, registry manifest | implemented UI over live data |
| Read-only warehouse guard (BigQuery) | implemented + CI-gated |
| Staff CRM screens (`_app.*`), customer portal | implemented (product-layer legacy, still in this repo) |

Not implemented here, and not to be described as if they were: Saint Nick
distribution, proposition-scoring expansion, specialist societal hubs, and the
Mythic Senate. These are recorded seeds only — see
`mem/features/deferred-atlas-scope.md`.

## Diamond Security Suite boundary

Diamond is no longer a single deferred seed. It is split in two:
`seed.diamond-bounded-interface` is **established** — the bounded defensive
security specialisation implemented under `src/modules/diamond/`, ceilinged at
`simulated_exploit`, with its own progress receipt at `/more/diamond/receipt`.
`seed.diamond-runtime-expansion` remains **deferred** with `no_runtime`:
authenticated testing, third-party targets, any tier above `simulated_exploit`
and autonomous scheduling are withheld. See
`docs/integration/diamond-state-reconciliation-2026-09-10.md`.

[Diamond Security Suite](https://github.com/hometradescompany-director/diamond-security-suite)
also exists as a separate repository descended from Atlas's bounded Diamond
interface. The split is an embodiment and provenance event, not permission for
silent capability expansion.

- **Atlas owns** identity, authorisation references, governed scope, canonical
  events, relationships, evidence and stewardship decisions.
- **Diamond owns** execution of its closed defensive operation catalogue,
  append-only invocation records, findings, receipts and remediation
  verification.
- Diamond may know only the target and capability references explicitly supplied
  under an accepted, unexpired authorisation. It must fail closed when authority
  or scope is absent, expired or revoked.
- Diamond emits attributable findings and replayable receipts back across the
  boundary. It does not rewrite Atlas history or promote its own standing.
- The standalone repository does not change either seed's standing.

The repositories remain independently versioned. Their future integration must
use a documented, versioned federation contract rather than shared storage,
copied registries or an implicit trust path.

## The event / knowledge layer

Atlas models reality as **identity → event → transformation → evidence →
outcome**, not as rows that only hold their latest state.

- **Events** are append-only and idempotent. The consumer owns the event
  identity: a stable UUID becomes `system_events.dedup_key`, scoped per client.
  `occurred_at` is the consumer's clock; arrival order is never occurrence
  order, and `source_sequence` is recorded when offered but never used for
  ordering.
- **Entity mapping** is resolve-or-create keyed by
  `(client_id, external_type, external_id)`. The same external identity always
  returns the same `atlas_entity_id`; re-pointing an identity to a different
  Atlas kind is refused (409) for human reconciliation.
- **Knowledge** is served with evidence grading; outcomes flow back as
  feedback, never as authority. Atlas records what it does *not* know with an
  explicit absence kind (`never_existed`, `not_locatable`, `deleted`,
  `superseded`, `corrupted`, `rejected`, `provenance_lost`, `unknown`) instead
  of an empty field.
- **Rollback is disabling, never dropping.** `external_entity_map` rows carry
  `enabled`; a knowledge domain is withdrawn with
  `knowledge_domains.enabled = false`.

## HomeFlow boundary (`heartbeat4`)

HomeFlow is untouched by Atlas work, and its `heartbeat4` naming stands —
Atlas does not rename, wrap or reinterpret it. HomeFlow is the local-first
side of the boundary: it owns its own device-local writes and an **outbox**
that replays them to Atlas when connectivity allows. That outbox lives in
HomeFlow, **not in this repository**; Atlas's obligation is to make replay
safe, which is why ingestion is idempotent and arrival order is not trusted.

Only an **opaque pseudonymous subject reference** may cross the boundary.
`external_id` and `subject_ref` must match `^[a-z0-9_:-]{8,128}$`. Address,
coordinates, photos, property id, owner, email, phone and name are **refused**
with a `privacy` refusal stage (422) — including when hidden inside `metadata`
or `payload`. They are never silently stripped.

## Security posture

- **Least privilege at the gate.** Verbs are `read` / `observe` / `propose`.
  The `homeflow` client holds exactly four capabilities and no `propose`
  capability. No gateway endpoint mutates a registry.
- **Privileged RPCs are service-role only.** Migration `20260807160800`
  revoked `EXECUTE` on the portal RPCs from `PUBLIC`, `anon` and
  `authenticated`. The invariant is: authentication and role verification run
  first on the **request-scoped** client (`context.supabase`, RLS as the
  caller); the privileged RPC is then reached only through the trusted server
  layer; and the recorded actor always derives from the verified session,
  never from caller input. Pinned by
  `src/modules/security/__tests__/portal-authenticated-isolation.test.ts`.
- **Portal tokens are credentials.** Anon callers never touch tables directly;
  a `SECURITY DEFINER` RPC behind the trusted server layer is the boundary.
- **Every public table is RLS-protected and explicitly granted.**
- **Regression is gated in CI** — see `.github/workflows/security-regression.yml`.
  Offline manifest invariants always run; the live suite exercises the deployed
  Data API and fails on silent skips via `scripts/assert-security-suite.mjs`.

## Cloud & warehouse safety

Atlas reads analytics warehouses through a defensive SQL guard.

- **Full guide:** [`src/modules/cloud/providers/READ-ONLY-GUARD.md`](src/modules/cloud/providers/READ-ONLY-GUARD.md)
- **Guard:** `assertReadOnly()` in `src/modules/cloud/providers/google/bigquery.server.ts`

Call `assertReadOnly(sql)` as the **first** step in any path that sends SQL to a
read-only adapter — before governance, budget checks, credential resolution or
any network call. It refuses `DROP`, `DELETE`, `TRUNCATE`, `ALTER`, `CREATE`,
`INSERT`, `UPDATE`, `MERGE`, `GRANT` and `REVOKE`, including variants hidden by
Unicode, comments or unusual whitespace, and audits every refusal with the
matched pattern, request id and actor.

## Folder structure

```
src/
  atlas/                 # Atlas core: manifest, projections, trace graph, shell
  contracts/             # versioned external interfaces (atlas-knowledge/v1, ...)
  modules/               # domain modules (gateway, knowledge, auditability,
                         #   cosmos, security, cloud, customer-portal, ...)
  routes/                # file-based routes, incl. api/public/v1/* server routes
  integrations/supabase/ # generated client + types (do not edit)
  components/, lib/      # shared UI and utilities
mem/                     # doctrine, protocols and feature memory (governance)
supabase/migrations/     # versioned SQL schema (managed by Lovable Cloud)
```

Governance lives in `mem/`. Read `mem/index.md` before changing architecture —
it carries the ratified constitution, open contradictions and deferred scope.

## Local setup

```bash
bun install
cp .env.example .env   # fill from your Supabase project
bun run dev
```

## Tests

```bash
bun run test                    # full suite
bun run test:security           # security module (live suites self-skip w/o creds)
bun run test:security:manifest  # offline manifest invariants (no secrets needed)
bun run test:normalization      # SQL guard normalization gate
bun run test:cloud              # cloud adapters
bun run test:e2e                # Playwright
```

## Roles

| Role     | Access                                                                 |
|----------|------------------------------------------------------------------------|
| admin    | Everything + user role management                                      |
| tradie   | Customers, leads, quotes, invoices, jobs, photos, messages             |
| customer | Their own portal: jobs, quotes (accept), invoices, photos, docs, chat  |

New signups default to `customer`. Roles live in `public.user_roles` (never on a
profile row) and are checked through the `has_role` / `is_staff` security-definer
functions.

Bootstrap the first admin after signing up:

```sql
insert into public.user_roles (user_id, role)
values ('<your-auth-uid>', 'admin');
```

Link a customer to a portal account:

```sql
update public.customers set user_id = '<auth-uid>' where id = '<customer-id>';
```

## The System Architect skill

`system-architect` is an active skill that acts as the architecture gatekeeper.
It forbids duplicate storage and parallel systems, and requires four ownership
questions to be answered before code is written: what does it **own**, what does
it **know**, what **events** does it emit, what **relationships** does it
maintain.

It loads automatically when a request touches architecture (adding or renaming a
module/registry/domain, creating or altering tables, new features or
integrations, refactoring how modules relate) and stays silent for pure UI,
copy, bug-fix or test-only work. Invoke it manually by typing `/` in the chat
composer, or by asking for the architecture gate in plain language; manage
activation under **Settings → Skills**.

The **Skill Diagnostics** console at `/more/skill-diagnostics` shows which skills
fire for a pasted request, the trigger phrases matched, the invariants flagged
and the ownership questions to answer. The matcher lives in
`src/modules/skill-diagnostics/`; the skill body is pinned by
`src/skills/__tests__/system-architect-skill.test.ts`.

## Deployment

- **Lovable hosting** (recommended): click Publish — frontend and backend both live.
- **Vercel** (frontend only): connect the repo, set the env vars from
  `.env.example`, framework preset = Vite. Backend stays on Supabase.

Stable URLs for external callers and cron: `project--{project-id}.lovable.app`
(production) and `project--{project-id}-dev.lovable.app` (preview). These are
immutable across renames.

## Ownership and licence

Copyright © 2026 Home Trades Company Pty Ltd. Atlas is proprietary and is not
open source. Access, payment, hosting, feedback and contribution do not create
an implied right to copy, modify, integrate, redistribute, commercialise or use
Atlas Materials for AI training or evaluation.

See the [Atlas Proprietary Source and Knowledge Notice](LICENSE.md) and
[C19 — Stewarded Contribution and Retained
Livelihood](mem/doctrine/stewarded-contribution.md): **Contribute the learning.
Retain the livelihood.**

The [AI Collaboration and Stewarded Contribution
Rider](docs/legal/AI-COLLABORATION-RIDER.md) is a negotiation template only and
has no effect until signed by authorised representatives. Repository text does
not retroactively replace an enforceable platform agreement already accepted
by Home Trades Company Pty Ltd.

## Architectural provenance

For the dated public record of intended architectural developments, provenance, and rights reservation, see [Public Intellectual Property Reservation & Notice of Intended Architectural Developments](docs/legal/ARCHITECTURAL-DEVELOPMENTS-NOTICE-2026-10-05.md).

## Engineering doctrine

For the shared **POS Systems / “Welcome to the Shit Show”** engineering posture and its application in this repository, see [README.POS.md](README.POS.md).

## Additive developmental doctrine (proposed)

The [Developmental Dignity and Self-Image Patch v0.1](docs/doctrines/developmental-dignity-self-image-patch-v0.1.md) records a proposed, review-gated doctrine for agent populations, revisable self-image, non-punitive development and evidence-based audit. It is **not a root seed**, runtime capability, proof of agent experience or authority expansion. Atlas remains the identity/evidence/authority spine; each experimental environment must adopt and test its own implementation.
