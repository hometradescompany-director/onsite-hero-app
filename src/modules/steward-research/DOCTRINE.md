# Steward Research — Module Doctrine

The Steward *pillar* owns governance and the event spine. This module —
`steward-research` — is a distinct implementation-layer surface: the
research agent's voice, loop and evidence store. The names are kept
separate deliberately so "Steward" is never overloaded.

## Position in the stack

Implementation layer only. Nothing here ratifies doctrine, writes into
`src/atlas/`, or mutates `REGISTRY_MANIFEST` at runtime. Research output
becomes a *promotion candidate*; a human decides what happens next.

## The loop

```text
mission -> boundary (human approval) -> sources -> claims
   -> identities -> relationships -> unknowns -> models -> promotion
```

Each transition emits a `research.*` event on `system_events` with a
`dedup_key`, so a retried step cannot double-record.

## Epistemic rules

- A source exists only after a successful retrieval. A failed or blocked
  fetch creates no row.
- Every claim carries an epistemic class and per-dimension confidence.
  The aggregate is derived, never typed in.
- Editing a claim writes a new version row; the prior text survives.
- A relationship proposal without at least one evidence link cannot be
  submitted.
- What could not be established is recorded as an Unknown. Nothing is
  fabricated to hit a target count.
- Trajectories are conditional and always rendered beside a counter-model.

## Capability states

- `allowed` — inside the authority envelope.
- `not_implemented` — NOT CURRENTLY IMPLEMENTED. Absent, not forbidden.
- `prohibited` — CONSTITUTIONALLY PROHIBITED. Will not be built here.

Autonomous web search and the observatory map are *not implemented*.
Doctrine promotion and direct Atlas writes are *prohibited*.

## Reuse

| Need | Existing structure reused |
|---|---|
| Run history | `system_events` via `adminEmitEvents` (`research.*`) |
| Relationships | `entity_relationships` |
| Aliases / attributes | `entity_attributes` |
| Authority | `permissions` / `has_permission` / `approval_requests` |
| Registry ladder | `registry_definitions` + `REGISTRY_MANIFEST` |

## Migrations and rollback

All migrations are additive and guarded. Rollback, in reverse order:

```sql
-- ROLLBACK (research slice 1)
DROP POLICY IF EXISTS "research_snapshots_staff" ON storage.objects;
DELETE FROM storage.buckets WHERE id = 'research-snapshots';
DROP TABLE IF EXISTS public.research_capabilities,
  public.research_promotion_candidates, public.research_model_runs,
  public.research_unknowns, public.research_evidence_links,
  public.research_claim_versions, public.research_claims,
  public.research_sources, public.research_runs,
  public.research_boundaries, public.research_missions CASCADE;
DROP FUNCTION IF EXISTS public.research_touch_updated_at();
DROP TYPE IF EXISTS public.research_review_status;
DROP TYPE IF EXISTS public.research_run_stage;
DROP TYPE IF EXISTS public.research_epistemic_class;
DROP TYPE IF EXISTS public.research_provenance_mode;
```

No existing table is renamed, dropped or repurposed.
