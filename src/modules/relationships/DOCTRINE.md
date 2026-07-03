# Relationship Engine — Doctrine

## Source-of-truth rules (read first)

1. **One entity, one source of truth.** Canonical stores are the Supabase
   tables: `customers`, `properties`, `quotes`, `jobs`, `invoices`,
   `entity_notes`, `entity_attachments`, `entity_relationships`,
   `system_events`.
2. **Manual entry always flows through `entity-core`.** Pages call
   `createCustomer` / `createProperty` / `linkEntities` / `createEntityNote`
   / `createEntityAttachment`. No direct table inserts from route files.
3. **Legacy store is read-only until imported.** `src/lib/store.ts`
   (Zustand) is a display cache for pre-DB records. Pages that read it must
   badge the record as `Local legacy record` and offer explicit
   `Import to database`. Never silently mirror a legacy record into DB.
4. **Relationships only link canonical records.** `entity_relationships`
   requires real UUIDs. If a source id isn't a UUID, refuse the link with a
   clear "Import to database first" error — do not insert slugs.
5. **Duplicates are resolved by merge/archive, never silent creation.** Before
   any `createCustomer` / `createProperty`, the caller must call the
   matching `findDuplicates` fn and pass an explicit
   `on_duplicate: "use_existing" | "create_anyway"`. Merge is admin-only and
   moves relationships/notes/attachments/quotes/jobs/invoices to the
   canonical record, archives the duplicate, and emits `entity.merged`.

## Purpose

The relationship engine is HTC Hub's substrate for **connection, characterisation
and cost**. Any new feature that needs to link records, add descriptive data to
a record, or track a price should use one of these primitives before adding a
column, join table or bespoke history log.

## The three primitives


| Primitive             | Table                    | Purpose                                          |
| --------------------- | ------------------------ | ------------------------------------------------ |
| Edge                  | `entity_relationships`   | Any record → any record, with a named relation.  |
| Attribute             | `entity_attributes`      | Dynamic key/value characteristics with history.  |
| Cost                  | `cost_history`           | Append-only price/cost log with effective windows.|

All three are polymorphic on `(kind, id)`. `kind` is the cell/entity name
(`customer`, `property`, `material`, `assembly`, `quote`, `quote_module`,
`asset`, `job`, `supplier`, `product`, `labour_task`, `equipment`, `sop`,
`warranty_tier`, ...). New kinds cost nothing — no migration required.

## Decision tree

When adding a new field or module, ask in order:

1. **Is it a link between two records?** → `linkEntities({ from, to, relation })`.
   Examples: material ↔ supplier, asset ↔ product, quote ↔ inspiration image,
   apprentice ↔ mentor, sop ↔ safety_note.

2. **Is it a characteristic that can vary over time?** → `setAttribute()`.
   Examples: BAL rating, colour, VOC, waterproof, thermal rating, warranty tier,
   inspection due date. Never add a new column for it.

3. **Is it a price or cost?** → `recordCost()`.
   Examples: supplier price line, labour rate, hire day-rate, assembly sell price.
   The library table's price column may still exist for fast reads — a trigger
   snapshots every change into `cost_history` automatically.

4. **Is it a physical thing at a property?** → `property_assets`.
   Examples: roof, gutters, hot water system, garage door, solar array.
   Assets automatically appear in the knowledge graph as `installed_at` edges.

5. **Is it a state change worth remembering?** → `emitSystemEvent()`.
   The Steward pillar owns durable state history; every graph mutation already
   emits automatically.

If the answer to all five is "no", then and only then consider extending an
existing table. Never introduce a parallel table for something the graph can
represent.

## Views the intelligence pillar reads

- **`knowledge_graph_edges`** — unified stream of every relationship in the
  system (universal edges + customer↔property + assets + jobs + quotes +
  invoices + communication links). Query one shape, see the whole graph.
- **`dependency_map`** — for a library record, every downstream assembly,
  quote module and quote that references it. Answers *"if this changes, what
  breaks?"* without custom code.
- **`current_costs`** — latest open-window cost per `(entity, cost_type)`.

## Naming conventions

- **Relation names** are lowercase snake_case verbs or short phrases:
  `supplier_of`, `installed_at`, `alternative_to`, `compatible_with`,
  `used_in`, `replaces`, `mentored_by`, `preferred_by`.
- **Attribute keys** are lowercase snake_case nouns:
  `bal_rating`, `colour`, `slip_rating`, `voc_g_per_l`, `warranty_years`.
- **Cost types** are lowercase snake_case, singular:
  `unit_cost`, `labour_rate`, `daily_rate`, `sell_price`, `supplier_list_price`.

Consistency here is what turns the graph from a database into a knowledge base.

## What NOT to do

- Do **not** add a new join table for a new kind of link — use `entity_relationships`.
- Do **not** add a `something_rating` column to `material_catalog` — use `entity_attributes`.
- Do **not** overwrite a price — the trigger will lose the old value from
  `cost_history`. Update the column, let the trigger snapshot.
- Do **not** duplicate customer/property/job data into a new module. Reference
  the existing IDs and link with an edge.
- Do **not** write a history table for a new feature — `entity_attributes` and
  `cost_history` already carry temporal windows.

## Server-function API

All three primitives ship typed server-fn wrappers in `src/modules/relationships`.
Every write is authenticated (`requireSupabaseAuth`), scoped by RLS to staff,
and emits a Steward event automatically via database trigger.

```ts
import {
  linkEntities, unlinkEntities, listRelated, listDependents,
  setAttribute, listAttributes, findByAttribute,
  recordCost, listCostHistory, currentCost,
} from "@/modules/relationships";
```

Use these from server functions, loaders, or the client via `useServerFn`.
Never write to the underlying tables directly — the API is the seam that
future clients (mobile, AR glasses, HTC Rover, AI assistants) will share.
