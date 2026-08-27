# Atlas Architecture Reconciliation — Four-Pass Plan

No code changed in this pass. Everything below is grounded in repository reads; unverified items are marked UNRESOLVED.

---

## PASS 1 — ARCHAEOLOGY (as-built)

**Substrate that genuinely exists and is storage-backed**

| Layer | Owner | Real tables |
|---|---|---|
| Event spine | `src/modules/steward` | `system_events` |
| Identity/entity | `entity-core`, `relationships` | `entity_register`, `entity_notes`, `entity_attachments`, `entity_relationships`, `entity_attributes`, `tags` |
| Evidence/provenance | `registry/lib/provenance.functions.ts` | `registry_provenance`, `document_uploads` |
| Authority | `permissions` | `permissions`, `roles`, `role_permissions`, `user_roles`, `approval_requests`, `permission_checks` |
| Registry framework | `modules/registry` | `registry_definitions`, `registry_health`, `registry_subscriptions` |
| Interop gate | `modules/gateway` | `gateway_clients/capabilities/tokens/requests/capsules/proposals`, `external_entity_map` |
| Governed research | `steward-research` | 11 `research_*` tables |
| Security specialisation | `modules/diamond` | 11 `diamond_*` tables |
| Steward standing | `steward-induction` | `steward_oath_versions`, `steward_standing`, `steward_thresholds`, `steward_observations` |

**Pure, storage-free governance modules** (judgement only, no I/O): `incubation`, `epistemic-middleware`, `auditability`, `constitution`, `identity-coherence`, `saint-nick`, `cohesion`.

**HTC operating system: fully real** — customers, properties, property assets, quotes (+versions/snapshots/modules), jobs, invoices, suppliers, vendors, materials, assemblies, labour tasks, leads, communications, pricing, finance, document intake, supplier hub, customer portal. ~126 route files, 70 migrations.

**Bounded extractables (correctly isolated, must stay isolated)**: `src/cropzero`, `src/witness` — framework-free, portability-tested.

**Industry hubs**: `src/atlas/industries/{htc,ecology,healthcare,property-stewardship}.ts` — declarative only; `manifest.ts` + `types.ts` + `classification.ts` already encode the four-tier extraction discipline. No hub except HTC has tables.

**Registry manifest reality check** (`src/modules/registry/manifest.ts`): 69 kinds — ~44 `live`, 5 `contract`, ~23 `planned`. The `partial` status exists in the type but is used nowhere.

**Confirmed defects found during archaeology (report, do not fix in this pass)**
1. `device` registry is declared `live` with `tableNames: ["devices"]`, and `src/modules/devices/lib/*.functions.ts` queries `.from("devices")` — **there is no `devices` table in the database**. Live-but-unbacked.
2. `ip_item` is declared `live` with `tableNames: []`.
3. Two unrelated systems share the word "provenance": runtime `registry_provenance` vs documentation-only `src/modules/provenance-docs/supplements.ts`.
4. Event spine has writers outside `emitSystemEvent` (gateway pipeline/capsule/admin, `routes/api/public/v1/proposals.ts`).

**Named systems that DO NOT EXIST anywhere** (zero code, zero schema, zero mem doc): Eyes/Chippy, Traffic Hub, Maps Observatory, Atlas Brisbane/city projection, Ethical Review Panel, Diamond Academy, Provenance Generator, Personal Speech Infrastructure, Recall Graph, Policy Replay Lab, Projection Parity Lab, Reality Diff, Decision BOM, Appeal Passport, Shadowline, Causal Undo, Continuity Stress Map, World Weaver/MindForge, Reaction Canvas, Homeflow-as-product.

**Named-but-declared-only**: Skin OS and Expedition Control (explicitly "not started / not authorised" in `mem/changes/CHECKPOINT-2026-08-26-PRE-EXPEDITION-CONTROL.md`), Skill Garden (`mem/features/skill-garden.md`: SEED / NOT AUTHORIZED).

**Alice Chess**: no chess code exists. "Alice" in this repo is an **AI agent identity** (`src/modules/software/registry.ts:597`, `agent.alice`) and a research persona in `mem/changes/*` — unrelated to the sister chess project. External inspection of project `f25ea24a…` is required and is not possible from here. Plan the host boundary only.

**Homeflow**: exists only as a *gateway consumer contract*, not a product — `mem/features/atlas-homeflow-integration.md`, `gateway/__fixtures__/homeflow-roundtrip.v1.json`, `gateway/lib/event-ingest.ts`. `atlas-entity/v1` + `atlas-event/v1`, pseudonymous refs only, PII refused at the gate. This is the correct boundary and already built.

---

## PASS 2 — CLASSIFICATION

**CORE PRIMITIVE** — Event spine (`steward`), Identity/Entity (`entity-core`), Relationships, Evidence/Provenance (`registry_provenance`), Authority (`permissions`), Registry framework, Typed absence / epistemic standing (`epistemic-middleware`, `auditability`), Incubation protocol, Constitution/restraint.

**SHARED SERVICE** — Gateway (interop + capability tokens), Document intake, Devices/Heartbeat (currently unbacked — see defect 1), Consoles/projection layer, Companions adapter, AI gateway (`src/lib/ai-gateway.server.ts`), Cohesion, Software registry (self-observation).

**DOMAIN HUB** — HTC (live); Ecology, Healthcare, Property Stewardship (declared); Traffic Hub (**absent — planned**).

**DOMAIN MODULE** — customers, properties, jobs, quotes, invoices, suppliers, vendors, materials, assemblies, labour tasks, leads, pricing, finance, communications, supplier-hub, customer-portal, quote-modules, construction-modules, cost-review.

**PARTNER HOLON** — Homeflow (separate repo, gateway consumer, keep separate); Alice Chess (separate Lovable project, host-contract only); World Weaver/MindForge, Reaction Canvas, Mythic Companions-as-external — contract-only, not absorbed.

**COMPOSITE PROJECTION** — Atlas Home spatial/`src/atlas/home`, Cosmos console, Atlas Brisbane (**absent — planned; never a source of truth**), Software Map, Projection tree.

**OBSERVATION/ADOPTION BUILDING** — Eyes/Chippy (**absent — the one genuinely new near-term build**), Maps Observatory (absent, later).

**LAB / TEST HARNESS** — Policy Replay Lab, Projection Parity Lab, Reality Diff, Continuity Stress Map, Causal Undo, Shadowline, Decision BOM, Appeal Passport, Recall Graph — all absent. These are *instruments*, not hubs; none earns a top-level nav entry.

**STANDALONE PRODUCT** — CropZero, Witness (both already extraction-clean), Diamond (active security specialisation).

**DEFERRED SEED** — Threshold Guardian (generic form), Ethical Review Panel, Diamond Academy, Skill Garden, Skin OS, Expedition Control, Personal Speech Infrastructure, Provenance Generator.

**DUPLICATION CANDIDATE** — `provenance-docs` vs `registry_provenance` (naming collision); `incubation` vs `epistemic-middleware/maturity` (two "is it ready?" state machines); direct `system_events` writers vs `emitSystemEvent`.

**UNCERTAIN** — `cellular-dbms`, `assemblies` vs `construction-modules` vs `quote-modules` overlap, `identity-coherence` promotion status, `ip-archive`.

---

## PASS 3 — ADVERSARIAL REVIEW

1. **Threshold Guardian is already implemented — as Diamond.** `src/modules/diamond/DOCTRINE.md` opens "Diamond is the security specialisation of the Threshold Guardian" and `lib/guardian.ts` is a working tier/approval/refusal evaluator. Promoting a *generic* Guardian now would create a second, competing decision ontology over the same substrate. **Do not extract, do not couple.** Record Diamond's guardian as the only ratified instance; the generic form stays deferred.
2. **Eyes is the largest duplication hazard in the brief.** Eyes needs identity, events, provenance, standing, permissions, incubation and typed absence — Atlas already has all seven. If Eyes ships its own observation store, its own provenance table, or its own maturity clock, Atlas gains a fourth provenance system. Eyes must be an **adapter + lens layer over existing tables**, with at most one new observation table.
3. **Multiple event-spine writers.** Consolidating gateway/proposals onto `emitSystemEvent` should precede adding Eyes, or Eyes will copy the wrong pattern.
4. **Live-but-unbacked registries** (`device`, `ip_item`) mean `registry_health` reports a coherence that does not exist. Any new registration must not repeat this: register Eyes as `contract` until its table exists.
5. **Authority leakage risk in Eyes.** An overlay that can read a customer's third-party CRM sees PII the gateway currently refuses. Eyes must inherit the gateway's pseudonymisation posture at the adapter boundary, not at the UI.
6. **Route-collision risk.** `/more/*` is already 90+ routes. Eyes, Traffic, Maps and Brisbane must not each claim a top-level tab. Eyes is a *floating projection*, not a page.
7. **Atlas Brisbane is a truth-laundering risk.** Google/TMR/council data rendered next to HTC job data on one map will be read as one authority. It must carry per-layer source badges and refuse to render an inferred layer without an `inferred` standing marker.
8. **Should stay outside this repo**: Homeflow, Alice Chess, World Weaver/MindForge, Reaction Canvas, Home Flow AI. CropZero and Witness stay *inside but unentangled*.
9. **Migration/data-loss risk in this pass: zero**, because the recommended pass is registration + contracts only.

---

## PASS 4 — TARGET ARCHITECTURE

### 1. Topology

```text
ATLAS FACTORY (this repo)
  Primitives: Event · Identity · Relationship · Evidence · Authority · Time · Place · Intent
  Shared services: Gateway · Registry · Consoles · Heartbeat · Document Intake · AI Gateway
  Governance (pure): Constitution · Incubation · Epistemic Middleware · Auditability
      |
      +-- DOMAIN HUBS ......... HTC(live) Ecology Healthcare PropertyStewardship Traffic(planned)
      +-- OBSERVATION BUILDING  Eyes/Chippy  -> read-only adapters over foreign systems
      +-- COMPOSITE PROJECTION  Atlas Home · Cosmos · Brisbane(planned, never truth)
      +-- SPECIALISATIONS ..... Diamond(active) | ThresholdGuardian(deferred seed)
      +-- EXTRACTABLES ........ CropZero · Witness
      |
      == GATEWAY BOUNDARY ==
      +-- PARTNER HOLONS ...... Homeflow · Alice Chess · World Weaver · Reaction Canvas
```

### 2. Systems to register / reclassify (manifest data only)

- Add `eyes_observation`, `eyes_adapter`, `eyes_lens_result`, `eyes_recommendation` as **`contract`** kinds, pillar `intelligence`, ownerModule `eyes`.
- Add `traffic_*`, `maps_observation`, `brisbane_projection` as **`planned`**.
- Add `threshold_guardian`, `ethical_review_panel`, `diamond_academy` as **`planned`** with an explicit `deferred: seed` note in the description; no owner module.
- Reclassify `device` and `ip_item` from `live` to `contract` until backed (truthfulness fix, no schema change).
- Add `chess_host_contract` as **`planned`**, describing gateway capabilities only.

### 3. Files likely to change (when authorised)

`src/modules/registry/manifest.ts` · `src/atlas/classification.ts` · `src/atlas/manifest.ts` + new `src/atlas/industries/traffic.ts` (declarative) · `src/modules/consoles/manifest.ts` + `routing.ts` · new `src/modules/eyes/**` · new `mem/features/eyes-observation-layer.md`, `mem/features/threshold-guardian-seed.md`, `mem/features/atlas-chess-host-contract.md` · one new route `src/routes/_app.more.eyes.tsx` plus a Chippy overlay component mounted in `AppShell`.

### 4. Schema impact

**Preferred: none, except one Eyes migration.** Eyes needs exactly one new table family, and only when slice 3 is authorised:
`eyes_adapters`, `eyes_observations` (source-linked, standing-typed, append-only), `eyes_lens_results`, `eyes_recommendations` (locked until gate). Each with RLS + explicit GRANTs in the same migration. Everything else (identity, events, provenance, permissions, incubation) reuses existing tables. No changes to HTC, no normalisation, no merges.

### 5. Contracts / adapters to add

- **`ObservationAdapter/v1`** — provider-neutral: `describe()`, `capabilities()`, `observe(window)`, `standing()`, `absence()`. Read-only by type. Kinds: official-api, webhook, export, dom/a11y, desktop-a11y, user-supplied file, manual annotation. Refuses auth bypass and access-controlled scraping by contract.
- **`LensResult/v1`** — `{ lensId, observations[], standing: observed|derived|asserted|inferred|unknown, contradictions[], coverageGaps[], confidence }`. No write verbs.
- **`AtlasHostContract/v1`** (for Chess and other standalone products) — identity, durable-learning store, provenance write, model-gateway call, all through the existing gateway capability model. Standalone mode = contract unimplemented, product still runs.
- **`SourceBoundedLayer/v1`** (for Brisbane/Maps, later) — every rendered layer declares source, licence, standing, freshness.

### 6. Migration manifest

| Item | Current | Target | Risk | Validation | Rollback |
|---|---|---|---|---|---|
| Guardian generic | Implicit in Diamond | Named deferred seed doc | low | doc exists, no import from Diamond | delete doc |
| `device`/`ip_item` status | `live` | `contract` | low | registry health reports no false live | revert one line each |
| Eyes registration | absent | `contract` kinds | low | manifest validator passes | revert manifest |
| Eyes tables | absent | new migration | med | tests prove no source mutation | drop table; adapters are read-only so no foreign data lost |
| Traffic/Maps/Brisbane | absent | `planned` kinds | none | manifest only | revert |
| Chess | external | host contract doc + gateway capability | low | chess still runs standalone | disable gateway client |

### 7. Implementation sequence (bounded, reversible)

1. **Truth pass** — reclassify `device`/`ip_item`; record the missing `devices` table as a typed absence. No behaviour change.
2. **Declaration pass** — register Eyes (contract), Traffic/Maps/Brisbane/Guardian/Panel/Academy (planned); write the three mem docs; add Eyes + Guardian to `src/atlas/classification.ts`. Pure data.
3. **Eyes contracts** — `ObservationAdapter/v1` + `LensResult/v1` as pure TypeScript with tests, plus a synthetic demo adapter. No storage, no UI.
4. **Eyes storage + lenses** — the one migration; 3 deterministic lenses (data-quality/staleness, handoff/continuity, provenance-gap); incubation clock reusing `epistemic-middleware`.
5. **Chippy projection** — floating/dockable overlay; "What I know / What I do not know yet"; evidence viewer; locked recommendation queue with the double-down gate visible.
6. **Event-spine consolidation** — route remaining direct `system_events` writers through `emitSystemEvent`.

Slices 1–3 are cheap and safe. Slice 4 is the first that costs real credits. Slices 5–6 follow only after 4 survives use.

### 8. Test strategy

- Manifest validator: every `live` kind has at least one existing table (this test would currently fail on `device`/`ip_item` — that is the point).
- Eyes: property test proving no adapter exposes a write verb; a test that fails the build if any `eyes_*` code path calls `.insert`/`.update` against a non-`eyes_` table.
- Double-down gate: given evidence sufficiency at T, unsolicited recommendations are refused before 2T and refusal is recorded as evidence.
- Standing test: every lens output carries a standing value; `unknown` is never coerced to `inferred`.
- Portability tests for CropZero/Witness must keep passing untouched.

### 9. Security / authority boundaries

Eyes V0 = **read-only against source systems, permanently, by type**. Any write/click/automation is a separate authority transition requiring a new capability, a new permission row and a recorded human approval. Eyes lenses have no write authority and cannot promote their own standing. PII crossing the gateway stays pseudonymous. Chippy renders nothing the actor lacks permission to read. No covert capture: every adapter is user-authorised and visible in an adapter list with its last-observed time.

### 10. Performance

Adapter polling must be windowed and heartbeat-driven, reusing device liveness semantics rather than a new scheduler. Lens evaluation is deterministic and runs server-side on demand, not per render. Chippy subscribes to the existing observation bus (`src/atlas/home/observation.ts`) — no second polling loop. Registry manifest growth is compile-time data with no runtime cost.

### 11. UNRESOLVED

- **Alice Chess internals.** Cannot inspect project `f25ea24a-abe5-4aa1-8f38-e6e9718dbda6` from here. Competing interpretations: (a) Chess already has its own persistence and only needs identity + model gateway; (b) Chess expects Atlas to own durable learning. Safest reversible default: publish `AtlasHostContract/v1` as an *optional* gateway consumer contract so Chess stays fully standalone. Resolving evidence: read that project's storage layer and auth assumptions.
- **`devices` table.** Was it dropped, never created, or is it in an unapplied migration? Absence must be typed before it is fixed. Resolving evidence: migration history search.
- **`incubation` vs `epistemic-middleware` maturity.** Two "is it ready" machines. Unclear whether Eyes maturity should reuse one, both, or a third. Default: reuse `epistemic-middleware/assessMaturity` and add no new clock. Resolving evidence: attempt the mapping in slice 3 and see whether it fits without new fields.
- **Traffic Hub owner.** Whether Traffic is a hub or a branch of a future civic-infrastructure hub. Default: declare it as a hub in data only; no code.

### 12. What NOT to build in this pass

No Threshold Guardian runtime. No Ethical Review Panel. No Diamond Academy. No Traffic Hub code. No Maps Observatory. No Atlas Brisbane rendering. No Homeflow absorption. No Chess migration. No registry redesign. No schema normalisation. No new event spine. No new provenance engine. No top-level nav entries for labs.

### 13. Realistically implementable now

Slices 1–3: the truth pass, the declaration pass, and the Eyes pure contracts with a synthetic adapter and tests. These are small, reversible, mostly data, and they make every later decision cheaper. Slice 4 (Eyes storage + first lenses) is credible immediately after, and is the first thing worth spending real credits on.
