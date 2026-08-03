# Atlas Steward — Inspection Report and First Slice Proposal

No files were changed, no migrations run, nothing installed. Everything below was read from the live project and database.

## 1. What exists today

**Routes / navigation.** 74 route files. Staff app under `_app.*` (dashboard, customers, jobs, quotes, ~40 `/more/*` consoles including `registry`, `relationships`, `system-events`, `knowledge-graph`, `system-map`, `intelligence`, `permissions`, `hubs/*`, `consoles/*`). Public customer portal under `portal.c.$token.*`. Auth routes (`login`, `signup`, `reset-password`). MCP surface: `mcp.ts`, `[.mcp]/list-tools`, `[.mcp]/invoke-tool/$tool`, OAuth consent + protected-resource routes. One public API route: `api/public/twilio-sms.ts`.

**Atlas layer (`src/atlas/`).** Declarative TypeScript only — no tables. `types.ts` (IndustryHub, HubRegistry, HubConsole, spine stages), `core.ts` + `genesis.ts` (Hub Core, projection engine), `nexus.ts`, `projection-tree.ts`, `projection-node-detail.ts`, `trace-graph.ts`, `derivation-schema.ts` (Zod), `derivation-share.ts`, `incubation.ts`, `classification.ts`, four industry hubs (htc, healthcare, property-stewardship, ecology).

**Registry framework (`src/modules/registry/`).** `manifest.ts` is the canonical list of registries with a four-rung status ladder (live/partial/contract/planned) and a seven-duty contract. Runtime mirror table `registry_definitions` exists but currently holds **0 rows** — the manifest has never been synced. Server fns for birth, health, manifest sync, provenance, status, subscriptions.

**Event spine (`src/modules/steward/`).** `system_events` (128 rows) with `name`, `pillar`, `actor_user_id`, `cell_kind`, `cell_id`, `payload` jsonb, `occurred_at`, `dedup_key`. Append-only in practice: SELECT policy for staff only; writes go through service-role `adminEmitEvents`. This is a working, reusable, deduplicated audit spine.

**Relationship / attribute engine (`src/modules/relationships/`).** `entity_relationships` (from_kind/from_id → to_kind/to_id, `relation`, `strength`, `metadata` jsonb), `entity_attributes` (key/value/unit/`source`/`confidence`/`effective_from`/`effective_to`), `cost_history`. Entity-core adds `entity_notes`, `entity_attachments`, `entity_tags`.

**Authority.** `permissions` (23 keys, e.g. `ai_agent.execute`, `ai_agent.suggest`, `quote.send`), `roles`, `role_permissions`, `user_roles` (separate table, `app_role` enum includes `ai_agent`), `approval_requests`, `permission_checks`, `has_role`/`has_permission`/`is_staff` security-definer functions, `PermissionGate`/`PermissionButton`/`usePermission`. A default-deny capability registry with human approval already exists.

**Security posture.** RLS enabled on every table inspected; policies gate on `is_staff(auth.uid())` or `has_role(...)`. No anon-readable staff data. Customer portal reads run through `portal_*` security-definer RPCs keyed on a token. Storage: 6 buckets — `job-photos` and `avatars` public, `job-documents`, `inspiration-uploads`, `document-intake`, `entity-attachments` private.

**Integrations.** Lovable Cloud (Supabase) only. AI calls go through the Lovable AI Gateway from server functions (`document-intake/lib/extract.functions.ts`, `trade-assistant/.../server.functions.ts`); `src/features/integrations/ai.ts` is a throwing stub. Stripe/Twilio are stubs. MCP server exposes 7 read tools.

**Visualisation.** `recharts` and a hand-rolled SVG `TraceGraphView` only. **No map library is installed** (no Leaflet, Mapbox or Google Maps), and no Maps connector is wired.

## 2. Conflicts between the specification and reality

1. **No live web retrieval exists.** The AI Gateway does not browse. Nothing in the app can search the internet. The only honest first capability is: a human supplies a URL, a server function fetches it directly, records status/headers/content hash, and stores a snapshot. "Source plan generated / sources collected" cannot mean autonomous search in slice 1.
2. **"Observatory Map" cannot ship in slice 1** — no map dependency, no tiles provider, no Maps credential. Deferred, declared as NOT CURRENTLY IMPLEMENTED rather than prohibited.
3. **Hubs and nexuses are declarative TypeScript in Atlas, not rows.** Research-derived hubs/nexuses must not be written into `src/atlas/` automatically. They live as research artefacts and promotion candidates only.
4. **Name collision.** "Steward" is already a pillar/domain (governance + event spine). The research agent must be named distinctly in code (`steward-research`) to avoid overloading the existing module.
5. **Project memory says registry overload is unresolved Stage Two research** and Salience is under ratification. This work must not silently ratify either; it is Implementation-layer, not doctrine.
6. **Spec target volumes** (20 identities, 30 relationships…) conflict with the anti-fabrication rule. Targets are reported as achieved-vs-target with gaps logged in Unknowns.

## 3. Data-integrity and security concerns found

- `registry_definitions` has 0 rows while the manifest declares dozens — the runtime registry console is reading an empty mirror. Sync before relying on it.
- Explicit table `GRANT`s could not be confirmed from the read role; every new table must ship `GRANT` statements alongside RLS in the same migration.
- `entity_relationships` has no effective-date or verification columns; research relationships need them. Adding nullable columns is additive and safe, but touches a production table used by live features — proposed as a separate, reversible migration step, not bundled with new tables.
- Fetching arbitrary user-supplied URLs server-side is an SSRF surface: needs scheme allowlist, private-IP blocking, size and timeout caps, and no redirect-following to internal hosts.

## 4. Reuse decisions (no Atlas 2)

| Requirement | Reused existing structure |
|---|---|
| Research run audit history | `system_events` + `adminEmitEvents` with a `research.*` prefix and `dedup_key` for retry-safety |
| Relationships | `entity_relationships` with new `relation` types (`DEPENDS_ON`, `SUPPLIES`, …) and evidence in `metadata` |
| Aliases / attributes | `entity_attributes` (`alias` keys, existing `source`/`confidence`/effective dates) |
| Provenance | `registry_provenance` |
| Authority envelope | `permissions` + `role_permissions` + `approval_requests` + `has_permission` |
| Registry ladder for the 25 SEQ domains | `registry_definitions` + `REGISTRY_MANIFEST` (status `contract`/`planned`) |
| Attachments / snapshots | private storage bucket pattern already used by `document-intake` |
| UI shell, glassmorphism, node panel, trace graph | `AppShell`, `src/components/htc/*`, `NodeDetailPanel`, `TraceGraphView` |

Genuinely new (cannot be carried safely by existing structures, because they need their own lifecycle, versioning and review state): research missions, boundaries, sources, claims, unknowns, model runs, promotion candidates.

## 5. Proposed first vertical slice

One authenticated staff user completes, end to end, on a single console route: create mission → Steward proposes boundary → human approves → register one real public URL that is actually fetched and hashed → extract one stored claim with an epistemic class and confidence dimensions → reconcile two identities via aliases → propose one evidence-backed relationship → record one unknown → generate one conditional trajectory plus one counter-model → submit a promotion candidate → accept/reject/return it → pause and resume the run → reload the browser and recover everything.

No map, no graph, no timeline, no adapters beyond the single direct-fetch adapter, no autonomous search, no doctrine promotion.

### Files to modify
- `src/modules/registry/manifest.ts` — declare the 25 SEQ domain registries at `planned`/`contract` and the research registries.
- `src/modules/steward/lib/registry.ts` — add `research.*` event names.
- `src/routes/_app.more.index.tsx` — one nav entry for the console.
- `src/modules/permissions/lib/permissions.functions.ts` — only if the capability catalog needs a lister for the authority panel (read-only change).

### Files to create
- `src/modules/steward-research/DOCTRINE.md`, `types.ts`, `index.ts`, `registry.ts`
- `lib/missions.functions.ts`, `lib/sources.functions.ts`, `lib/claims.functions.ts`, `lib/identities.functions.ts`, `lib/models.functions.ts`, `lib/promotion.functions.ts`, `lib/run.functions.ts`
- `lib/fetch-adapter.server.ts` (SSRF-guarded direct fetch + hash + snapshot)
- `lib/epistemics.ts` (pure confidence-dimension scoring), `lib/counter-model.ts`
- `components/` — `StewardVoice`, `MissionCard`, `BoundaryApproval`, `ResearchLoopRail`, `EvidenceLibrary`, `ClaimCard`, `UnknownsPanel`, `TrajectoryPanel`, `PromotionBoard`, `AuthorityEnvelopePanel`
- `src/routes/_app.more.steward.tsx`

### Database objects to create (additive only, each with GRANT + RLS + staff policies)
`research_missions`, `research_boundaries`, `research_runs`, `research_sources`, `research_claims`, `research_claim_versions`, `research_evidence_links`, `research_unknowns`, `research_model_runs`, `research_promotion_candidates`, `research_capabilities`; enums for provenance mode, epistemic class, run stage, review status; one private storage bucket `research-snapshots`. No existing table is renamed, dropped or repurposed. The nullable-column addition to `entity_relationships` is proposed separately and only if the slice proves it necessary.

### Migration and rollback
Every migration is additive and guarded (`if not exists`). A matching `-- ROLLBACK` block is recorded in the module DOCTRINE for each migration (drop new tables/enums/bucket in reverse order). No data in existing tables is touched, so rollback restores the exact prior state. After migration, existing features are re-checked: dashboard, quotes, jobs, registry console, system events, customer portal.

### Acceptance tests for the slice
1. Mission created, visible after full page reload.
2. Boundary proposal cannot advance the run until a human approves it; approval is recorded as an event.
3. A registered source records HTTP status, content hash, retrieval timestamp and `inspected = true` only after a successful fetch; a bad URL and a blocked private-IP URL both fail visibly without creating a source row.
4. A claim stores its epistemic class and per-dimension confidence, and the displayed aggregate is reproducible from the dimensions.
5. Editing a claim creates a new version linked by `SUPERSEDES`; the original row still exists.
6. Two aliases resolve to one identity without creating a duplicate.
7. A relationship without at least one evidence link cannot be submitted.
8. A trajectory renders with a counter-model beside it and is labelled conditional, never as a warning.
9. Promotion candidate can be accepted, rejected or returned with reviewer notes; doctrine-type candidates are blocked outright in this slice.
10. Pause stops new retrievals, records a checkpoint event, blocks promotion; resume continues without duplicate source rows.
11. Prohibited capability request returns CONSTITUTIONALLY PROHIBITED; the map returns NOT CURRENTLY IMPLEMENTED — the two are visually distinct.
12. Signed-out user gets no research data (RLS verified by direct query as anon).

### Not in the slice
Observatory map, system graph, timeline, model laboratory, multiple adapters, scheduled jobs, the SEQ demonstration ingestion itself, and the demonstration-area candidate comparison — which comes back to you for approval as its own step after the slice is verified.

### Standing constraint (added at your instruction)
Every existing Atlas route, component, visual pattern and working behaviour is preserved unless a change is explicitly listed above. If implementation reveals a conflict that this inspection did not identify, work stops and the conflict is returned to you for a decision — it is never resolved by replacing existing architecture.

