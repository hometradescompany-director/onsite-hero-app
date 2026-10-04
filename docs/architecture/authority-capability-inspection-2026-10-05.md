# Atlas authority, identity and capability — inspection and staged migration plan (2026-10-05)

Status: inspection and proposal only. No roles, tables, policies or behaviour were removed or rewritten.
Source: the "Atlas Authority, Identity & Capability Architecture" proposal (Jarrod Cobb, 2026-10-05).

## 1. What exists today (observed)

| Area | Current state | Evidence |
| --- | --- | --- |
| Authentication | Lovable Cloud auth (email + Google broker). One session = one human. | `src/features/auth/AuthProvider.tsx` |
| Role storage | Separate `user_roles` table, enum `app_role` = admin, tradie, customer, office, estimator, installer, apprentice, supplier, owner, ai_agent, researcher. Live rows: 2 (both `admin`). | DB query 2026-10-05 |
| Role check | `has_role(uid, role)` security-definer; 46 `admin` + 41 `owner` references in migrations; `is_staff` helper. | `supabase/migrations/*` |
| Frontend role checks | 8 `.tsx` files read `isStaff / isAdmin / isCustomer / isResearcher`; `isStaff` = admin OR tradie (HTC assumption). Frontend `AppRole` type knows only 4 roles; permissions module knows 10. | `AuthProvider.tsx`, `_app.tsx`, `atlas.tsx`, `modules/permissions/types.ts` |
| Backend checks | 36 server modules call `has_role` / `requireStaff` / `is_staff` directly — role logic is scattered, contrary to the permissions doctrine. | `rg` count |
| Permission catalog | `permissions`, `role_permissions` (role -> permission, approval override), `approval_requests`, `permission_checks` audit, `has_permission()`; doctrine already says "actor -> role -> permission -> action -> entity -> scope -> approval -> event". | `src/modules/permissions/*` |
| Scope | `user_roles` carries `scope_type / scope_id`; trade tenancy adds organisations, memberships and an active-organisation context with fail-closed polymorphic scope. | tenancy migrations |
| Agents | `ai_agent` is an enum value; external agents exist as Gateway clients + capability tokens + `external_entity_map` (opaque `agent_identity`). No principal type, owner, purpose or lifecycle for agents. | `modules/gateway`, `atlas-authority/v1` |
| Audit / events | `system_events` spine with pillar, cell, payload, dedup; `permission_checks` audit; registry provenance. | `modules/steward` |
| Commercial entitlement | None. No tiers, add-ons, limits or usage metering for customers (cloud budget tables track Atlas's own spend only). | schema |
| Organisational hierarchy | None for Endless Technologies. Organisations are trade businesses. No positions, executive domains, founder identity. | schema |

## 2. Legacy HTC / trades assumptions to retire gradually

- `isStaff = admin || tradie` drives every staff-area route gate.
- Enum values tradie, installer, apprentice, estimator, supplier, customer are trade-domain roles living in the core identity enum.
- Steward reference tables, imports and many admin actions are gated on bare `admin`/`owner` with no capability or scope.
- `owner` means "business owner" in HTC and is also used as the de-facto founder; the proposal requires these to separate.

## 3. Mapping onto the proposed model

| Proposed concept | Seed in today's system | Gap |
| --- | --- | --- |
| Principal (HUMAN / AGENT / ORGANISATION / SERVICE / SYSTEM) | auth users; gateway clients; `external_entity_map` | Needs one principal registry with type, provenance, lifecycle; humans link to auth users, agents to gateway clients. |
| Founder | none (implicit `owner`) | Distinct protected principal flag + provenance record, not a role; change only through a ratified, audited event. |
| Organisation | `organisations` (trade businesses) | Generalise with an organisation kind (internal / customer / partner / subsidiary); Endless Technologies becomes the first internal organisation. |
| Position (executive / staff / support), occupant 0..1, agent capacity 0..N | none | New positions + position occupancy (human or agent); positions may exist unoccupied. |
| Authority domain | `permissions.module` | Promote to a declared domain list (Finance, Technology, Developer Hub, Maps, Trades...). |
| Capability, resource, action | `permissions.key / action`, `risk_level`, `requires_approval` | Extend the existing catalog: add domain, resource type, scope, conditions. Do not create a parallel catalog. |
| Scope (own / assigned / team / department / organisation / platform, extensible) | `user_roles.scope_type/scope_id`, tenancy | Move to grant-level scope on capability grants. |
| Conditions / policy | `requires_approval` | Add structured conditions (e.g. amount threshold) evaluated by one decision function. |
| Entitlement (tier, per-domain level, add-ons, limits, usage) | none | New entitlement layer keyed to customer organisations, separate from authority. Tiers are bundles, never implicit unlocks. |
| Decision + audit event | `has_permission`, `permission_checks`, `system_events` | Every decision records who / what / resource / role / capability / policy / entitlement / result, with context retained for later Holanata-style representation. |

## 4. Migration risks

1. 87 policy references and 36 server modules depend on `has_role`; changing its semantics silently changes access everywhere.
2. Frontend and backend role vocabularies already disagree (4 vs 10 vs 11 roles).
3. Only two live role rows exist, so the founder/owner split must be done deliberately before more users arrive.
4. Agents acting through gateway tokens today carry capability scopes, not principal identity — joining them must not widen any existing token.
5. Entitlements touch billing; nothing paid should be wired until pricing is decided.

## 5. Staged plan (each stage needs approval before build)

1. **Principals and founder (additive).** Principal registry with type + provenance; backfill one principal per auth user and gateway client; mark the founder principal; events for every change. No existing check changes.
2. **Internal organisation and positions.** Organisation kind; Endless Technologies as internal org; executive domains and positions (unoccupied allowed); occupancy for humans and agents.
3. **Extend the permission catalog.** Domain, resource, scope and conditions on existing permissions; capability grants to principals or positions; one `decide()` function that returns allowed / approval / reason and writes the decision event.
4. **Compatibility layer.** Re-express `has_role('admin'|'owner')` and `isStaff` as grants inside `decide()` so old checks keep working, then migrate call sites module by module (permissions doctrine already requires this).
5. **Entitlements.** Tiers, per-domain levels, add-ons, limits; read-only display first, billing later.
6. **Trades as a capability domain.** Move trade roles into domain-scoped positions/grants; keep enum values (never deleted), mark deprecated.

Interim rule recorded: the steward reference tables were locked to admin/owner on 2026-10-05 as a legacy role rule; they move to capability grants in stage 3.
