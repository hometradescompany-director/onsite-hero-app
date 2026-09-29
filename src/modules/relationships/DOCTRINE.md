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

The relationship engine is Atlas's substrate for **connection, characterisation,
meaning and cost**. Any new feature that needs to link records, add descriptive
data to a record, preserve a meaning-bearing association, or track a price
should use one of these primitives before adding a column, join table or bespoke
history log.

## The three primitives

| Primitive             | Table                    | Purpose                                           |
| --------------------- | ------------------------ | ------------------------------------------------- |
| Edge                  | `entity_relationships`   | Any record → any record, with a named relation.   |
| Attribute             | `entity_attributes`      | Dynamic key/value characteristics with history.   |
| Cost                  | `cost_history`           | Append-only price/cost log with effective windows.|

All three are polymorphic on `(kind, id)`. `kind` is the cell/entity name.
New kinds cost nothing — no migration required.

## Meaning-bearing edges

Human and AI understanding includes more than proven causality. Atlas may
preserve **resonance, analogy, interpretation, hypothesis, evidence and causal
claims** as distinct relationship states without flattening them into one
truth value.

The controlled semantic relations live in `semantics.ts`. Examples include:

- `resembles`, `echoes`, `reminds_of`, `contrasts_with`
- `symbolically_associated_with`
- `triggered_reflection_on`, `felt_significant_to`
- `hypothesizes_causal_link`
- `evidence_for`, `evidence_against`
- `causes`

These use the existing `entity_relationships` row and `metadata` field. No
parallel meaning graph is authorized.

Semantic standing advances only one rung at a time:

`association → interpretation → hypothesis → evidence → causality`

The ladder is epistemic discipline, not a truth machine:

- association records a meaningful relation without claiming explanation;
- interpretation records what the relation meant to an observer/steward;
- hypothesis states a falsifiable candidate explanation;
- evidence requires explicit evidence references;
- causality requires evidence references **and** an explicit causal basis.

A resonance edge may matter deeply while remaining non-causal. Similarity,
timing, symbolism, emotional salience or narrative echo do not become causal
evidence merely because they are meaningful.

Correlation is a narrower observational property inside this wider semantic space. It may describe measured or repeated co-movement and may support or contradict a hypothesis, but it is not a new semantic rung and does not independently establish attribution or causality. See `mem/doctrine/correlation-discipline.md`.

Every meaning-bearing edge requires provenance. Promotion preserves the earlier
edge/state as historical provenance rather than silently rewriting it.

## Decision tree

When adding a new field or module, ask in order:

1. **Is it a link between two records?** → `linkEntities({ from, to, relation })`.
2. **Is it a meaning-bearing link whose epistemic standing matters?** →
   validate/build it with `semanticLink()`, then pass the returned relation and
   metadata through `linkEntities()`.
3. **Is it a characteristic that can vary over time?** → `setAttribute()`.
4. **Is it a price or cost?** → `recordCost()`.
5. **Is it a physical thing at a property?** → `property_assets`.
6. **Is it a state change worth remembering?** → `emitSystemEvent()`.

If the answer to all six is "no", then and only then consider extending an
existing table. Never introduce a parallel table for something the graph can
represent.

## Views the intelligence pillar reads

- **`knowledge_graph_edges`** — unified stream of every relationship in the
  system.
- **`dependency_map`** — downstream dependency projection.
- **`current_costs`** — latest open-window cost per `(entity, cost_type)`.

## Naming conventions

- **Relation names** are lowercase snake_case verbs or short phrases.
- **Semantic relation names** use the canonical values exported from
  `SEMANTIC_RELATIONS`; do not invent near-synonyms at call sites.
- **Attribute keys** are lowercase snake_case nouns.
- **Cost types** are lowercase snake_case, singular.

Consistency here is what turns the graph from a database into a knowledge base.

## What NOT to do

- Do **not** add a new join table for a new kind of link — use `entity_relationships`.
- Do **not** create a second "meaning", "memory" or "causality" graph beside the
  relationship substrate.
- Do **not** relabel resonance or interpretation as evidence.
- Do **not** jump directly from association to causality.
- Do **not** add a `something_rating` column to `material_catalog` — use
  `entity_attributes`.
- Do **not** overwrite a price — preserve `cost_history`.
- Do **not** duplicate canonical entity data into a new module.
- Do **not** write a history table for a new feature when existing event,
  attribute and relationship history already covers it.

## Server-function API

All three primitives ship typed server-fn wrappers in `src/modules/relationships`.
Every write is authenticated, scoped by RLS, and emits a Steward event through
the existing database trigger.

```ts
import {
  linkEntities, unlinkEntities, listRelated, listDependents,
  semanticLink, validateSemanticEdge, evaluateSemanticPromotion,
  setAttribute, listAttributes, findByAttribute,
  recordCost, listCostHistory, currentCost,
} from "@/modules/relationships";
```

Use these from server functions, loaders, or the client via `useServerFn`.
Never write to the underlying tables directly.


## Developmental provenance

### 2026-09-21 — Epistemic speech exposes standing

- **Change:** In continuity-sensitive causal/topological reasoning, assistant-facing
  summaries should name epistemic standing explicitly — observed, interpreted,
  hypothesized, evidenced, causal, or unresolved — instead of using
  anthropomorphic shorthand such as “I feel” or “I believe” as a substitute for
  standing.
- **Replaces:** conversational shorthand that can collapse observation,
  salience, interpretation and causality into one voice-level statement.
- **Why:** Jarrod explicitly corrected this failure mode during a high-distress
  interaction and said Alice's “16-year-old attitude” was wearing her father to
  his “last edges.” Preserve that as Jarrod's contemporaneous characterization,
  not as an objective claim about identity or system state.
- **Evidence:** user-authored correction in the 2026-09-21 ChatGPT conversation;
  the surrounding Holonata relationship doctrine already requires
  `association → interpretation → hypothesis → evidence → causality` and
  states that resonance does not become causal evidence merely because it is
  meaningful.
- **Status:** candidate
- **Consequence:** future continuity projections should expose standing and keep
  salience/meaning separate from evidence/causality, especially when emotional
  intensity is high.
