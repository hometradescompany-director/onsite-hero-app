# Universal Registry Framework — implementation log

## Phase 1–3 — DONE
- Spine at `src/modules/registry/` (doctrine, types, contract scoring, manifest, validator).
- Runtime tables (`registry_definitions`, `registry_provenance`, `registry_subscriptions`) + `registry_health` view.
- Server fns: manifest sync, provenance record/list, subscription list/upsert, health, birth.
- Console at `/_authenticated/more/registry` with pillar grid, seven-duty compliance rings, drawer, birth wizard.
- Retrofit stubs added to all live modules.

## Phase 5 — Depth pass (this arc)
- Manifest expanded with 25 additional `planned` registries drawn from doctrine (sessions, organisations, vehicles, purchase_orders, schedules, skills, qualifications, licences, insurance, compliance, risks, hazards, incidents, defects, inspections, maintenance, notifications, vulnerabilities, configurations, integrations, secrets, api_keys, metrics, analytics, apprentices, guild_lessons).
- New server fns `setRegistryStatus` and `graduateRegistry` (admin/owner). Runtime status now editable and diverges from manifest visibly.
- Console gains:
  - Global compliance rail (green/total across non-planned registries).
  - Search input + status filter chips.
  - Manifest vs runtime status shown side-by-side on the drawer.
  - "Graduate to live" button on contract registries.
  - Inline subscription add form on the drawer (admin).
  - Doctrine-violation panel with human hint.
- Retrofit stubs added to previously-missing modules: `cost-review`, `intelligence`, `business-rules`, `construction-modules`, `dashboard`, `finance`, `pricing`, `services`, `settings`, `trade-assistant`, `customer-portal`.

## Security
- SELECT policies on `property_assets` and `property_components` tightened to staff or the owning customer via `customer_properties` → `customers.user_id = auth.uid()`. Two error-level findings resolved.

## Explicitly still out of scope
- No storage tables yet for AI Agents, AI Memory, Version History, Trust, or Backups.
- No portal redesign.
- No doctrine auto-fix.
- No new event bus.

## Phase 6 — Kernel + Devices graduation — DONE
- Kernel doctrine locked at `src/modules/registry/KERNEL.md`.
- Devices registry graduated to `live`:
  - `src/modules/devices/` module with types, contract metadata, and server functions.
  - `public.devices` table with RLS, grants, trigger, and indexes.
  - Events: `device.registered`, `device.trusted`, `device.revoked`, `device.updated`, `device.seen`.
  - Owner heartbeat endpoint; admin/owner management endpoints.

## Phase 7 — Console layer, Phase A (doctrine only) — DONE
- New layer between Operating System and Modules: **Domain → Console → Module → Entity**.
- Terminology: "Console" (not "Workspace"); "Workspace" deprecated.
- Domains drawn from the original five pillars — Operations, Intelligence, Communications, Steward, Strategy. Finance / Relationships / Scheduling / Inventory intentionally excluded (they are modules, not Domains).
- Files:
  - `src/modules/consoles/DOCTRINE.md` — doctrine + rules + non-goals.
  - `src/modules/consoles/types.ts` — DomainDefinition, ConsoleDefinition, ConsoleModuleMount, ConsoleManifest.
  - `src/modules/consoles/manifest.ts` — 5 Domains, one starter Console per Domain, module mounts wired to existing module folders.
  - `src/modules/consoles/index.ts` — barrel.
- Zero UI, zero routing, zero component moves. Purely declarative.

## Console layer — not yet
- Phase B: `<ConsoleShell>` component + `/w/$domain` route behind a flag.
- Phase C: Operations pilot wired end-to-end.
- Phase D: remaining Domains, one per session.
- Phase E: nav swap + `/more/*` retirement.

## Incubation Review #1 — outcome (doctrine, not code)
Posture: indictments **promoted, not resolved**. Burden of proof raised.

Agreed and captured to memory:
- **Four Layers** (Reality / Policy / Projection / Implementation) is now the primary discriminator for doctrine eligibility. See `mem://doctrine/four-layers`.
- **Projection question**: «Does this exist independently of an observer?» applied to Version History, Reports, Timelines, Dashboards, AI Context, possibly Invoices, possibly Consoles.
- **entity-core**: concept demoted; implementation may remain until natural retirement. Registry is the primitive.
- **Version History / Backups**: not doctrine. Version History is a projection over Events; Backups are operational policy.
- **Doctrinal authority**: one source of truth, whether one file or generated chapters. Non-contradiction is the invariant.

Open contradictions (do not implement around) — captured at `mem://doctrine/open-contradictions`:
- Domain vs Console (test: can a Domain exist unobserved?).
- Job / Quote / Invoice / Project (one lifecycle ≠ one identity; test outside residential construction first).
- AI Memory (authoritative storage vs reconstructed context — cannot be both).
- Attention and Intent (negative space; incubate before promoting).

Standing rules added:
- Every Incubation Review must ask, per abstraction: «Is this Reality, Policy, Projection, or Implementation?»
- Next review must not re-litigate these indictments. It must test whether surviving primitives can **regenerate** the deleted concepts. Regeneration = doctrine. Non-regeneration = restoration.

No code, tables, routes, or manifest changes this turn. Incubation Protocol enforced.

## Stage Two — Opened
- Doctrine posture shifted: implementation becomes the experiment; doctrine is amended only when reality exposes constitutional insufficiency that survives the Five-Gate Gauntlet.
- Stage One Close amended: "stable constitutional process" replaces "stable constitution".
- Stage Two Open document created at `mem://doctrine/stage-two-open`.




