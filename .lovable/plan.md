# Universal Registry Framework — Phases 1–3 (single arc)

Approved. Migration for Phase 2 is already applied. Remaining work is TypeScript-only + one route + retrofit stubs. Switch to build mode to proceed.

## Already done in this turn
- Migration: `registry_definitions`, `registry_provenance`, `registry_subscriptions`, plus `registry_health` view (SECURITY INVOKER). GRANTs + RLS + policies match project conventions. Types regenerated.

## Phase 1 — Registry Spine (TypeScript only)
Create `src/modules/registry/`:
- `DOCTRINE.md` — verbatim doctrine (seven duties, design rules, status ladder, birth pattern).
- `types.ts` — `RegistryStatus`, `RegistryContract`, `RegistryDefinition`, `RegistryHealthRow`.
- `contract.ts` — seven-duty scoring helpers (`scoreDuty`, `scoreContract`, `complianceRatio`).
- `manifest.ts` — the single canonical list. Seeded with:
  - **live**: Customers, Properties, Property Assets, Quotes, Quote Modules, Jobs, Invoices, Suppliers, Materials, Assemblies, Labour Tasks, Equipment, SOPs, Safety Notes, Warranty Tiers, Leads, Communications, Documents, Photos, Notes, Attachments, Relationships, Attributes, Cost History, System Events, Approvals, Permissions, Roles, User Roles, Profiles, IP Archive.
  - **contract** (promoted, no storage yet): AI Agents, AI Memory, Devices, Version History, Trust, Backups.
  - **planned**: Sensors, Weather, Threats, Certificates, Reputation.
- `validate.ts` — dev-time validator: every `live`/`partial` entry must map to a real table in `Database["public"]["Tables"]`; every `emits` prefix must appear in `steward/lib/registry.ts`. Warns, does not throw.
- `index.ts` — barrel.

Refactor:
- `src/modules/cellular-dbms/registry.ts` derives `CELL_REGISTRY` from the manifest (thin adapter).
- `src/modules/steward/lib/registry.ts` adds: `registry.defined`, `registry.promoted`, `registry.provenance_recorded`, `registry.subscription_changed`, `registry.doctrine_violation_detected`.

## Phase 2 — Runtime server functions
`src/modules/registry/lib/`:
- `manifest.functions.ts` — `listRegistries`, `getRegistry`, `syncRegistryManifest` (admin/owner only; idempotent upsert; never deletes; emits `registry.defined`/`registry.promoted`).
- `provenance.functions.ts` — `recordProvenance`, `listProvenance`. Emits `registry.provenance_recorded`.
- `subscriptions.functions.ts` — `listSubscriptions`, `upsertSubscription` (admin/owner). Emits `registry.subscription_changed`.
- `health.functions.ts` — `getRegistryHealth` (reads view), `listTablesMissingEventTriggers` (queries `pg_trigger` + `information_schema.tables` via `supabaseAdmin`; admin only; emits `registry.doctrine_violation_detected` when gaps found).
- `birth.functions.ts` — `birthRegistry` (admin): inserts a `contract`-status row into `registry_definitions` from a manifest stub; emits `registry.defined`. Does NOT create tables.

All admin fns verify caller via `has_role(userId, 'admin'|'owner')` inside handler. `.server.ts` files hold `supabaseAdmin` usage where privileged.

## Phase 3 — Registry Console
Route: `src/routes/_app.more.registry.tsx`.
- Top strip: counts by status, doctrine-violation count, event throughput (reuse `MetricCard`, `LivePulse`).
- Grid grouped by pillar (`HtcCard`), each card shows: name, status pill, row count (from health view), last event, seven-duty compliance ring (SVG, 7 segments coloured by `scoreContract`).
- Drawer on click (lazy `useQuery`): duties panel with per-duty green/amber/red + reason, recent events (`listRecentSystemEvents` filtered by `cellKind`), relationships (from `entity_relationships`), provenance (`listProvenance`), subscriptions (`listSubscriptions`), permission keys.
- Doctrine-violation panel: results of `listTablesMissingEventTriggers` + registries with duty gaps.
- "Birth a new registry" wizard: form (kind, pillar, description) → calls `birthRegistry`.

Add tile to `src/routes/_app.more.index.tsx` under Steward pillar: "Registry Console" → `/more/registry`.

## Phase 4 — Retrofit pass
Create `registry.ts` in each live module folder (customers, properties, jobs, quotes, quote-modules, materials, assemblies, entity-core, relationships, permissions, steward, communications, cost-review, intelligence, ip-archive, supplier-hub, construction-modules) that imports and re-exports its manifest entry — symbolic tie so the module folder declares its own contract.

## Explicitly out of scope
- No tables for AI Agents, AI Memory, Devices, Version History, Trust, Backups.
- No portal changes.
- No auto-fix for doctrine violations.
- No new event bus (uses existing `system_events`).

**Ready to implement in build mode.**
