# TestBrush zero-write reconciliation report

Standing: read-only evidence report. No live row mutation, merge, delete, ledger rewrite or fixture import is authorised by this document.

Source basis: Atlas `main` after the Lovable sync rooted at `6b8f903188d55e159da7203028791eb76ea7ed17`, including the committed read-only inspection in `.lovable/plan.md` and the tenancy/identity-integrity implementation now present in `src/modules/tenancy`.

## Duplicate-pair evidence

The committed inspection records two 42-customer cohorts inside `testbrush-painting`: an older deterministic/UUIDv5 cohort carrying customer-property links and part of the lead graph, and a later UUIDv4 cohort created by tracked fixture ingestion. All 42 names paired one-to-one in that inspection. The earlier cohort had no migration-ledger mapping; the later cohort had 42 customer mappings. This is evidence of duplicate canonical customer identities, not authority to merge them.

## `adopted_existing` candidates

A source customer is a candidate only when org-scoped natural-key resolution returns exactly one canonical row and the existing row is compatible with the fixture evidence. The preferred candidate is the already-related older TestBrush row when the dry-run shows field compatibility. Properties are candidates when the fixture address hash resolves uniquely within `testbrush-painting`. Existing customer-property edges may then be adopted rather than recreated.

Every candidate remains a proposal until a later explicit execution authorisation. This report does not call `merge_customers`, update `migration_entity_map`, or invoke a write-capable importer.

## Ambiguous and conflicting refusals

The dry-run must refuse rather than guess when: more than one same-org natural-key candidate exists; material fields conflict; a match crosses organisation boundaries; a relationship target is unresolved; a prior ledger mapping points to a missing/null target; or a payload checksum changed in a way that cannot be reconciled from existing evidence.

Expected reason vocabulary: `ambiguous_match`, `conflicting_match`, `cross_org_refusal`, `stale_mapping`, `unresolved_relationship`, and `payload_changed`.

## Stale ledger mappings

The committed inspection recorded failed/null property mappings and dependent `needs_review` rows downstream. A null `new_record_id` or a target row that no longer exists must not count as idempotent success. Such entries are stale evidence and should be re-planned in dry-run, never silently promoted.

## Expected downstream resolution

If a later authorised pass adopts the 42 canonical customers, uniquely resolves the 42 properties, and restores the 42 customer-property edges, the importer can re-plan the downstream TestBrush tail. Leads, jobs, quotes, invoices, payments, attachments and communications should then either resolve through existing canonical relationships or remain individually refused with typed reasons. Time entries remain unsupported until Atlas has an honest target representation.

## Live-data status

No fresh signed-in database run is claimed here. The Supabase project currently exposed through the connected management tool does not match the Atlas project URL committed in this repository, so using it would produce false evidence. The end-to-end two-tenant A-versus-B proof remains pending the correct live project plus two real memberships/rows.
