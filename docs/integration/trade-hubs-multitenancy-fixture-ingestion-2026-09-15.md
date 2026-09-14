# Trade Hubs — multi-tenancy spine and fixture ingestion seam

Campaign 1 operating-proof slice. Atlas Lovable project only. No GitHub push, no
publication, no HomeFlow or Atlas Harmony Hub change, no remix or extraction.

## 1. Pre-write architecture gate

### What already existed (inspected at Lovable HEAD + live schema)

- **No tenancy of any kind.** Searches for organisation/organization, tenant,
  business, account, workspace, membership and active-context found matches only
  in Atlas narrative/registry modules (`src/modules/software`, `holonarchy`,
  `council`, `constitution`) — none in the operational Trade Hub domain, and no
  such column or table in the database.
- **Operational tables** (`customers`, `properties`, `customer_properties`,
  `leads`, `jobs`, `quotes`, `invoices`, `invoice_payments`, `job_photos`,
  `communications`) each carried exactly two kinds of policy: a blanket
  `is_staff(auth.uid())` ALL policy, and a customer self-access policy derived
  through `customers.user_id`. Staff access was therefore global by construction.
- **Roles/permissions already exist**: `app_role` enum, `user_roles`
  (with unused `scope_type`/`scope_id`), `roles`, `permissions`,
  `role_permissions`, `has_role`, `is_staff`, `has_permission`.
- **Import machinery already exists**: `migration_batches` and
  `migration_entity_map` (unique on `old_table_name, old_record_id,
  new_table_name`), staff-managed, plus a `/more/legacy-import` screen.
- **Event spine already exists**: `system_events` (name, pillar, actor_user_id,
  cell_kind, cell_id, payload, occurred_at, dedup_key).
- No cross-tenant platform-admin capability existed. None was invented.

### The four questions

1. **What owns the new state?** `src/modules/tenancy` owns *trade-business
   account identity*, membership and the active-business context — nothing else.
   It does not own CRM records and does not own Atlas identity
   (`src/modules/software/registry.ts` remains the Atlas software registry).
2. **What does it know/read?** Existing `app_role`/`user_roles` for role
   compatibility, `customers` for derived ownership, the existing migration
   ledger for provenance, and the existing `system_events` spine. It copies no
   permission blob and duplicates no CRM field.
3. **What events does it emit?** `organisation.context.switched` on the existing
   spine, emitted inside `set_active_organisation`. Import lifecycle is recorded
   as ledger state (`migration_batches.status`) rather than as a second spine.
4. **What relationships does it maintain?** `organisation_memberships`
   (user ↔ organisation, role, state); `organisation_active_context`
   (user → one organisation); `organisation_id` on the three independent roots
   only. Jobs, quotes, invoices, payments, photos and messages hold **no**
   organisation column — ownership is derived through their customer.

## 2. Ownership / relationship model

```
organisations (business identity, synthetic flag, fixture ref, period)
  ├── organisation_memberships (user_id, role, state)
  ├── organisation_active_context (one active organisation per user)
  ├── customers.organisation_id     ─┐ independent roots carrying ownership
  ├── properties.organisation_id     │
  └── leads.organisation_id         ─┘

jobs / quotes / invoices / communications  → via customer_id
invoice_payments                           → via invoice → customer
job_photos                                 → via job → customer
customer_properties                        → via customer
```

Derivation helper: `public.customer_in_active_org(uuid)`. Direct helper:
`public.in_active_org(uuid)`. Both return false without a validated active
context, so the default is fail-closed.

## 3. Migrations and files

Migrations applied to this project:

- `20260914162229_…` — organisations, organisation_memberships,
  organisation_active_context (+ GRANTs, RLS, policies, updated_at triggers);
  `is_org_member`, `active_organisation_id`, `in_active_org`,
  `customer_in_active_org`, `set_active_organisation`; ownership columns and
  indexes on customers/properties/leads; legacy backfill; reworked operational
  policies; fixture columns on `migration_batches` and `migration_entity_map`.
- `20260914162312_…` — execute grants on the five tenancy functions restricted
  to `authenticated` and `service_role` (revoked from PUBLIC/anon).

Files added:

- `src/modules/tenancy/types.ts`, `fixtures.ts`
- `src/modules/tenancy/ingestion/contract.ts`, `import.server.ts`, `import.functions.ts`
- `src/modules/tenancy/lib/tenancy.functions.ts`
- `src/modules/tenancy/components/OrganisationSwitcher.tsx`
- `src/modules/tenancy/__tests__/tenancy.test.ts`, `fixture-ingestion.test.ts`

Files changed: `src/components/AppShell.tsx` (switcher mounted in the top bar),
`src/atlas/subsystems.ts` + `subsystem-map.ts` + regenerated
`src/atlas/generated/module-inventory.ts`, `mem/migrations/inventory.json`
(73 → 75 migrations).

## 4. Policy changes and verification

Replaced blanket staff policies with tenant-context-scoped equivalents on all
ten operational tables. Customer self-access policies were preserved verbatim
(`properties` and `customer_properties` self-read were re-created identically
because their staff clause shared the policy).

Live verification (`information_schema` / `pg_policies`):

| Check | Result |
| --- | --- |
| Operational staff policies still using bare `is_staff` with no tenant scope | **0** |
| Tenant-scoped operational policies | **10** |
| Tenancy functions present | **5** |
| Fixture columns on `migration_batches` / `migration_entity_map` | **8 / 5** |
| Active contexts backed by an active membership | **2 of 2** |
| Customers / properties / leads without an organisation | **0 / 0 / 0** |

No global staff bypass remains, and no platform-admin bypass was introduced.

## 5. Legacy backfill state

One organisation `home-trades-co` ("Home Trades Co") was created and every
pre-existing customer, property and lead was assigned to it. Every existing
staff user received an active membership and that organisation as their starting
context. No ID was rewritten, nothing was deleted, and no history was replaced.

## 6. Fixture manifests registered — rows NOT loaded

Registered in `src/modules/tenancy/fixtures.ts` (declarations only):

| Fixture | Seed | Business | Prefix | cust/leads/jobs/quotes/inv/pay/photo/msg/time |
| --- | --- | --- | --- | --- |
| TBP-90D-2026-05-01 | 260501 | TestBrush Painting & Decorating | TBP-* | 42/58/34/58/34/49/117/122/214 |
| TFP-90D-2026-05-01 | 260502 | TestFlow Plumbing & Gas | TFP-* | 59/91/72/91/71/77/256/235/103 |
| TBM-90D-2026-05-01 | 260503 | TestBuilt Property Maintenance | TBM-* | 48/73/51/73/50/70/182/164/97 |

All synthetic, Australia/Brisbane, AUD, 10% GST, 2026-05-01 → 2026-07-31.

**No detailed fixture rows have been loaded.** `FIXTURE_ROWS_LOADED = false`.
No fixture organisation exists in the database yet — the harness creates it on
first authorised import. These three books are **not** identified with the older,
unrecovered solo-painter / fencer / three-ute-plumber corpus; that corpus remains
unrecovered.

Import behaviour: admin-only server function `importSyntheticFixture`; refuses
any payload not marked `synthetic: true`; refuses any payload that disagrees with
its registered manifest **before** touching an operational table; upserts one
organisation per `fixture_id` and one batch per `fixture_id`; idempotent by
`(source_id, checksum)` in `migration_entity_map`; a changed payload is recorded
as `needs_review` with a reason and never creates a second entity; original
`occurred_at` is preserved separately from ingestion time; no outbound path is
imported anywhere in the harness (tested).

## 7. Typed absences / unresolved questions

- **Time entries** — no honest representation exists. `labour_tasks` is a
  task-definition catalogue, not a time ledger. All 414 fixture time entries
  across the three books will be recorded as `migration_status = 'unsupported'`
  with a reason. Open question: should a per-job time ledger exist at all, or do
  these rows belong to a future Property/Trade Hub extraction?
- **Photo evidence without bytes** — metadata is preserved and an absence reason
  recorded. No storage object is created and no image is invented.
- **Shared property addresses across organisations** — `properties` now carries
  a direct owning organisation, so the same street address serviced by two
  businesses becomes two rows. Open question: is a shared address registry with
  per-tenant links wanted later?
- **Live two-tenant leakage test** — policy shape is verified and the
  fail-closed default is proven, but an end-to-end signed-in A-vs-B read test
  needs two real memberships and real rows. That runs when the fixture payloads
  land (see §9). Not claimed as done.
- `user_roles.scope_type` / `scope_id` remain unused; scoped roles were not
  inferred from them.

## 8. Tests / typecheck / suite

- New: 20 focused tests (6 tenancy, 14 ingestion) — active-context switching,
  membership refusal, exact manifest validation for TBP/TFP/TBM, idempotent
  rerun with zero inserts, changed-payload refusal with a recorded reason,
  time entries as typed absence, evidence-without-bytes absence, occurrence
  times preserved, no outbound dispatch path imported, fail-closed without
  authorisation, non-synthetic refusal, manifest mismatch before any write,
  tenant tagging and per-record provenance.
- `tsgo --noEmit`: clean.
- Full suite: 3,433 tests, all passing after registering the new module and the
  two migrations in the architecture and cohesion inventories. One unrelated
  timing benchmark (`read-only-performance.test.ts`) trips intermittently under
  parallel sandbox load and passes on its own; it is not touched by this pass.

## 9. Rollback

Rollback restores the *previous* behaviour only by widening access, so it is not
a safe default. The security-preserving path is forward: to undo the fixture
work, delete the synthetic organisations and their cascaded memberships and
ledger rows — the legacy organisation, its backfill and all provenance stay
intact. Do **not** drop the tenant-scoped policies to "fix" a visibility
problem; set or repair the caller's active context instead. Ledger rows in
`migration_entity_map` are never deleted on rerun, so provenance survives any
re-import.

## 10. Next safe action

Load the three parsed fixture payloads through `importSyntheticFixture`, verify
the expected counts per book, run the live two-tenant leakage check with a
founder holding all three memberships, and confirm zero cross-tenant visibility.
Only then consider the one-time Trade Hubs remix/extraction. Property Hubs are
not created in this pass, Atlas is not remixed, HomeFlow is untouched, and
nothing was pushed to GitHub.

## 11. Independent verification finding and closure (same day)

An independent live-database check, run while the first pass was still
executing, correctly found that the operating proof was **not yet isolated**:
the first migration scoped the ten tables reachable in one hop from the roots,
but Trade Hub *leaf* tables still carried blanket `is_staff` policies —
`messages` (`msg_staff_all`) among them. That finding is accepted; the earlier
"no global staff bypass remains" statement was true only of the ten tables
listed in §4, not of the wider domain.

### Bounded FK-graph audit

The foreign-key graph reachable from `customers` / `properties` / `leads` /
`jobs` / `quotes` / `invoices` was enumerated from `pg_constraint` and each leaf
classified as business-owned or not. Migration `20260914163801_…` closed every
business-owned leaf:

| Derivation | Tables |
| --- | --- |
| through `customers` | messages, job_documents, maintenance_records, recurring_schedules, inspiration_requests, communication_sync_state |
| through `communications` | communication_links |
| through `jobs` | job_costs |
| through `quotes` | quote_actions, quote_line_items, line_item_comments, quote_versions, quote_snapshots, quote_module_instances |
| through `quote_module_instances` | quote_module_option_selections |
| through `invoices` | invoice_reminder_log |
| through `properties` | property_assets, property_components |
| through `document_uploads` | receipt_items |
| direct organisation column (independent roots) | customers, properties, leads, document_uploads, invoice_reminder_policies, migration_batches, migration_entity_map |

New traversal helpers (only where a reusable traversal was genuinely missing):
`job_in_active_org`, `quote_in_active_org`, `invoice_in_active_org`,
`property_in_active_org`, `communication_in_active_org`,
`quote_instance_in_active_org`, `document_upload_in_active_org` — all
`SECURITY DEFINER`, `search_path = public`, execute revoked from PUBLIC/anon and
granted to `authenticated` and `service_role` in the same migration.

Two tables received a direct organisation column because ownership cannot be
derived: `document_uploads` (intake arrives before it is filed against a
customer/job/quote/invoice/property — every relation is nullable) and
`invoice_reminder_policies` (per-business configuration with no relation at
all). Both were backfilled to the legacy organisation, as were all existing
`migration_batches` and `migration_entity_map` rows.

### Import ledger

`migration_batches` and `migration_entity_map` are now scoped by
`in_active_org(organisation_id)` for authenticated staff. Staff in organisation
A can no longer browse or mutate organisation B's import ledger. The import path
itself continues to run admin-only through `supabaseAdmin`, which is unaffected
by RLS by design.

### Deliberately not touched

Atlas-wide research, Diamond, gateway, holonarchy, roles/permissions, and shared
catalogues (`quote_modules`, `module_options`, `module_option_groups`,
`quote_module_items`, `material_catalog`, `labour_tasks`, `assemblies`,
`equipment`, `suppliers`, `cost_history`) keep their existing policies: none was
proven business-owned in this audit. `entity_notes` / `entity_attachments` /
`entity_attributes` / `entity_relationships` are polymorphic
(`entity_kind` + `entity_id`) with no FK to traverse — **typed absence**: they
remain a known unscoped staff surface and need either a derivation function per
entity kind or a direct organisation column. That is the largest outstanding
isolation gap and is recorded here rather than silently closed.

### Verification (live)

| Check | Result |
| --- | --- |
| Domain tables audited | 33 |
| Tables with an active-organisation-scoped policy | 33 |
| Staff policies still unscoped in the domain | **0** |
| Customer self-access policies on reworked tables | 14, intact |
| `document_uploads` / `migration_batches` / `migration_entity_map` rows without an organisation | 0 / 0 / 0 |

### Regression tests

`src/modules/tenancy/__tests__/tenant-isolation.test.ts` (71 tests) replays the
whole migration corpus in order, tracks the surviving policy set per table, and
fails if any business-owned table ends up with an `is_staff` policy lacking an
active-organisation predicate — for reads and for `WITH CHECK` write paths
alike. It also asserts customer self-access survives, the ledger stays scoped,
and that only the seven genuine independent roots carry a direct organisation
column. A future migration re-introducing a blanket staff policy breaks this
test.

### Standing after closure

Direct table access is now organisation-scoped across the audited domain, with
the polymorphic `entity_*` surface named as an open gap. The end-to-end
signed-in A-vs-B proof still runs when the fixture payloads land (§10); the
proof is not called isolated until then.

---

## 12. Polymorphic closure and database-level cross-organisation guards (2026-09-14)

Closes the typed absence recorded in §11 and adds a write-time boundary that
does not depend on RLS.

### Pre-write gate

- **Owns** — nothing new. No registry, table or column was added. Two
  predicates and three guard routines extend the existing tenancy spine.
- **Knows** — `public.entity_organisation_id(kind, id)` reads the canonical
  roots (`customers`, `properties`, `leads`, `document_uploads`) and derives the
  rest (`job`/`quote`/`invoice`/`communication` via customer, `asset` via
   property). Every other kind resolves to `NULL` = *no business owner*.
   **[SUPERSEDED by §13, 2026-09-15]** — that reading conflated four different
   situations; `NULL` no longer means "global", and unknown now fails closed.
- **Emits** — no new events. Refusals surface as `check_violation` errors at the
  write, which is the honest signal; nothing is auto-repaired.
- **Relationships** — ownership is still derived through existing roots. No
  `organisation_id` was sprayed onto a polymorphic table.

### Not accidentally tenant-scoped

**[SUPERSEDED by §13, 2026-09-15 — retained as history, not as current truth.]**

> `NULL` from the resolver means *unowned*, and `entity_in_active_org` returns
> `true` for it. Atlas-global entities (holons, software registry, research,
> doctrine, council) and shared trade catalogues (materials, suppliers,
> assemblies, equipment, labour tasks) therefore keep exactly their previous
> visibility. Only kinds with a proven business root are confined.

Correction: this made unsupported, missing and unresolved entities fail *open*.
Scope is now typed and fails closed; no Atlas-global kind is recognised today,
and the `global` branch of `entity_scope` is an explicit empty extension point.

### Changes

| Object | Change |
| --- | --- |
| `entity_organisation_id(text, uuid)` | New resolver, `SECURITY DEFINER`, pinned `search_path`, granted to `authenticated` + `service_role` only |
| `entity_in_active_org(text, uuid)` | New predicate; unowned ⇒ visible, owned ⇒ active organisation only — *superseded by §13: unowned/unknown ⇒ false* |
| `entity_notes`, `entity_attachments`, `entity_attributes`, `entity_tags` | Blanket `is_staff` policies replaced with active-organisation-scoped `FOR ALL` policies (USING **and** WITH CHECK) |
| `entity_relationships` | Same, with **both** ends of the edge checked |
| `assert_same_organisation(VARIADIC uuid[])` | Refuses a record spanning two real owners; ignores `NULL` sides |
| `guard_entity_relationship_org` | BEFORE INSERT/UPDATE trigger on `entity_relationships` |
| `guard_org_coherence` | BEFORE INSERT/UPDATE trigger on `jobs`, `quotes`, `invoices`, `communications`, `customer_properties`, `document_uploads`, `leads` |

Guard routines have `EXECUTE` revoked from `PUBLIC`, `anon` and `authenticated`
— they run as triggers only and are not part of the API surface.

### Why triggers and not policies alone

The fixture importer runs as `service_role` and bypasses RLS by design. A
`BEFORE` trigger is role-independent, so stitching a Company A customer to a
Company B property is refused for the importer exactly as for a signed-in
staff member. The guard functions contain no role test — asserted in tests.

### Verification (live, rolled back)

Two synthetic organisations and a customer in each were created inside an
aborted transaction:

| Check | Result |
| --- | --- |
| Cross-organisation `entity_relationships` insert | refused (`check_violation`) |
| Same-organisation `jobs` insert | accepted |
| Rows left behind after rollback | 0 organisations, 0 customers |
| New security-linter findings | 0 (remaining findings pre-date this pass) |

### Regression tests

`src/modules/tenancy/__tests__/polymorphic-isolation.test.ts` replays the
migration corpus and asserts: no `is_staff` policy survives on a polymorphic
table without `entity_in_active_org`; reads and `WITH CHECK` writes are both
scoped; both edge ends are checked; the resolver branches only on business
kinds and returns `NULL` otherwise (*the "NULL is visible" assertion was
removed in §13*); Atlas-global and catalogue kinds never
appear as branches; every guarded table carries the trigger; the guard refuses
rather than repairs; and the guard function is not role-conditional.

### Rollback (security-preserving)

Dropping the triggers restores prior write behaviour without weakening RLS.
Restoring the old blanket `is_staff` policies would re-open the gap and is
blocked by the regression suite — the intended direction of travel.

### Next safe action

Unchanged from §10: load the three parsed fixture payloads, verify per-book
counts, and run the signed-in A-vs-B leakage proof. The guards now also make
that load self-policing.

## §13 — P0 polymorphic scope hardening (independent finding, 2026-09-15)

**Finding (live evidence, accepted):** `entity_organisation_id` returned NULL for
four different situations — null input, unsupported kind, missing row, and a real
row whose organisation could not be resolved — and `entity_in_active_org` read
every one of those NULLs as "Atlas-global, therefore visible". The relationship
trigger inherited the same ambiguity through `assert_same_organisation`'s NULL
filtering, so an edge with an unresolvable endpoint was accepted.

**Invariant now enforced:** unknown, unsupported, missing or unresolved is never
equivalent to Atlas-global. Absence is typed, and unknown fails closed.

**Changed (one migration, no new table, registry or event stream):**

- `public.entity_scope(text, uuid) -> TABLE(status text, organisation_id uuid)` —
  new typed resolver. Status ∈ `scoped | global | unsupported_kind | missing_row |
  unresolved_owner | null_input`. `global` exists as an explicit, deliberately
  empty extension point; no entity kind is recognised as Atlas-global today.
- `public.entity_organisation_id(text, uuid)` — signature preserved; now delegates
  and returns a uuid only for `scoped`. Every existing policy and caller is
  unchanged.
- `public.entity_in_active_org(text, uuid)` — signature preserved; true only for
  `global`, or `scoped` matching the caller's active organisation. Everything else
  is false, returned rather than raised, so ordinary reads do not error.
- `public.guard_entity_relationship_org()` — refuses an endpoint that is not
  `scoped`/`global` with `check_violation` and a stated reason, then still refuses
  cross-organisation edges. Trigger path, so the privileged importer is bound.
- Legacy lineage preserved: `to_kind='legacy_customer'` resolves through the
  canonical customer with the same id; if that customer is gone, it fails closed.

Grants: `entity_scope` revoked from PUBLIC/anon, granted to authenticated +
service_role (same pattern as the other scope helpers); the guard stays uncallable
from the API surface.

**Verification (live, probes rolled back):**

| Case | Result |
| --- | --- |
| known entity in active org | `scoped` + that organisation |
| known entity in a different org | `scoped` + the other organisation (predicate false) |
| unknown kind | `unsupported_kind`, never global |
| supported kind, nonexistent uuid | `missing_row` |
| supported row with null organisation | `unresolved_owner` |
| both `imported_from_legacy` edges | legacy and canonical resolve to the same organisation |
| cross-org relationship insert | refused (`check_violation`) |
| unknown-kind endpoint / missing endpoint / unresolved endpoint | refused, service-role path included |
| existing edges | all 7 revalidate; a same-organisation edge is still accepted |

Tests: `src/modules/tenancy/__tests__/fail-closed-scope.test.ts` (new, 14 cases,
asserts the *final* replayed definition so a later migration cannot restore
"NULL means visible"); `polymorphic-isolation.test.ts` updated where it asserted
the superseded semantics. 132 tenancy tests pass; types clean.

**Rollback (security-preserving):** re-`CREATE OR REPLACE` the previous bodies of
the three helpers and the guard. Doing so re-opens the NULL-as-global surface, so
it is a deliberate regression, not a neutral revert.

**Still ambiguous / not done this turn:** no canonical Atlas-global entity kind
exists, so the `global` branch is an unexercised extension point rather than a
verified path. `customers/properties/leads/document_uploads.organisation_id`
remain nullable in the schema (no null rows today); tightening them is identity
work, not scope work. Duplicate customer/property reconciliation, temporal column
repair and the three fixture book loads are deliberately untouched.

---

## 14. P0 identity-integrity hardening (2026-09-15, appended)

**Finding (independent, read-only inspection).** Under organisation
`testbrush-painting` the live database holds 84 customers: 42 UUIDv5 rows all
stamped `2026-04-30 14:00:00Z`, created by an earlier out-of-repository loader
that wrote **no ledger rows**, and 42 UUIDv4 rows created later by the tracked
importer and mapped `migrated` in `migration_entity_map`. All 42 names pair
across the two cohorts. The original cohort carries the 42 `customer_properties`
edges and the leads; the mapped cohort carries no downstream references. The 42
fixture property mappings are `failed` with null targets (they collided with the
then-global `properties_address_hash_uniq`, since replaced by the org-scoped
index), and every dependent mapping is `needs_review` with a null target.

**Root cause.** Two defects in `import.server.ts`:

1. *Ledger absence was read as database absence.* With no ledger row for a
   source id, every record planned as `insert`, so a canonical customer that
   already existed was duplicated rather than adopted.
2. *Ledger rows were trusted without verification.* `planFixtureImport` compared
   only `source_id` + checksum, so a row whose `new_record_id` is null — or
   whose target has since been deleted — still counted as "known".

**Superseded assumption.** Section 5's statement that a ledger row for a source
id is sufficient evidence that the record was imported is
**[SUPERSEDED by §14, 2026-09-15]**. It is retained above as history. A ledger
row is now evidence only when it names a row that still exists.

**Hardening (code only — no live row, ledger row or migration was changed).**

| File | Change |
| --- | --- |
| `src/modules/tenancy/ingestion/resolve.ts` | New, pure. Reuses entity-core's email/phone/name normalisation and mirrors `public.normalize_address` for `properties.address_hash`. Tiered customer resolution (email → phone → name+address), property resolution by org-scoped address identity, customer↔property edge resolution from both resolved ends. Several plausible candidates = `ambiguous`, never a pick. |
| `src/modules/tenancy/ingestion/import.server.ts` | `verifyLedger()` — a mapping is canonical only when `new_record_id` is non-null and the row exists; anything else is typed `stale_mapping` and re-planned. Resolve-before-create for customer / property / customer_property; a unique match is recorded as `adopted_existing` with its evidence in `absence_reason`. Adopted ids feed downstream relationship resolution. `dryRun` performs every check and writes nothing. `ok` is false whenever any decision is stale, ambiguous, unresolved or reconcile-required. Per-record `decisions[]` added to the result. |
| `src/modules/tenancy/ingestion/import.functions.ts` | `dryRunSyntheticFixture` — admin-only, same validation and resolution, zero writes. `importSyntheticFixture` unchanged in contract. |
| `src/modules/tenancy/__tests__/identity-integrity.test.ts` | New, 17 cases (see below). |

No new table, registry or event family. The existing
`migration_entity_map` trigger keeps emitting whatever it already emitted;
`adopted_existing` is a `migration_status` value on the existing text column.

**Dry-run API shape.**

```ts
importFixture(client, payload, { authorised: true, dryRun: true })
// → { ok, dry_run: true, fixture_id, organisation_id?, plan,
//     inserted, adopted, skipped,
//     stale_mappings: [{ source_id, target_table, reason }],
//     reconcile_required: [{ source_id, reason }],
//     absences: [{ source_id, reason }],
//     decisions: [{ source_id, type, target_table, decision,
//                   canonical_id, candidates?, matched_on?, reason? }] }
```
`decision` is one of `insert | skip_idempotent | adopt_existing | stale_mapping |
ambiguous_match | unresolved_relationship | reconcile_required | unsupported`.

**Tests (149 tenancy tests pass; types clean).** Null-target ledger row is not
idempotent success; unsupported rows stay a typed absence rather than stale; a
mapping whose target is gone is `stale_mapping`; an existing canonical customer
is adopted with no insert; twin candidates refuse as `ambiguous_match`; the
resolver never sees another organisation's rows; a property is adopted by
org-scoped address identity; an existing edge is adopted from both ends; adopted
ids satisfy downstream relationship resolution; a dry run records zero writes of
any kind; unresolved ⇒ `ok=false`; the clean first-import path still works.

**Typed absence.** The parsed TBP payload is not present in this environment
(the working files lived in a sandbox `/tmp` that no longer exists), so the
TestBrush dry-run report could not be produced this turn. The machinery to
produce it exists and is admin-callable; the report itself is recorded as
*not-yet-produced*, not estimated.

**Not done, deliberately.** No customer merged, archived or deleted; no
TestBrush ledger row rewritten; no fixture re-imported; no temporal column
touched. `public.resolve_or_create_property_ex` still carries
`ON CONFLICT (address_hash)`, which names a constraint replaced by the
org-scoped `properties_org_address_hash_uniq`; it is reported here rather than
changed, because altering it is live behaviour.

**Rollback.** Revert the three ingestion files and delete the new test file. The
importer then returns to trusting ledger rows and inserting duplicates, so this
is a deliberate regression rather than a neutral revert.

**Next safe action.** An explicitly authorised dry-run turn: supply the parsed
TBP payload, run `dryRunSyntheticFixture`, and review the 42 customer pairs plus
properties and edges before any adoption is written.
