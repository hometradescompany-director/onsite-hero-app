# Atlas Continuity Packet

Use this packet to reconstruct a non-trivial prior state. It is an internal bounded projection over recovered events, not a replacement for the underlying history. Expose it only when the user asks for provenance/reconstruction or when showing it materially improves trust and clarity.

## Packet rules

- Keep one target identity or tightly related identity family per packet.
- Include only context that changes the current answer or action.
- Preserve event identity and provenance; do not merge several occurrences into one synthetic memory.
- Keep historical state separate from current governing state.
- Record later corrections as events related to earlier statements.
- Preserve contradictions and typed absences.
- Treat screenshots, rendered pages, dashboards, and summaries as projections unless their authority is independently established.
- Do not let recovered history imply present mutation authority.

## Minimum packet

### 1. Target

Record:

- **identity:** the project, concept, person, artifact, system, decision, or lineage in scope;
- **current request:** what the user is trying to know, decide, continue, or change;
- **scope:** included and deliberately excluded identities, projects, accounts, or time ranges;
- **consequence:** what could go wrong if the projection is incorrect.

### 2. Governing projection

State the smallest current conclusion:

- **current state:** the state that governs this task, if established;
- **standing:** direct observation, source record, user decision, supported inference, candidate, contradictory, or unknown;
- **governing basis:** the event or source that gives it present authority;
- **effective time:** when this projection became applicable, if known;
- **confidence limits:** what remains unresolved.

Do not write `current state` when only a historical event has been established.

### 3. Identity and alias map

For every materially relevant identity, record:

| Canonical identity | Alias / remembered form | Relation | Standing |
| --- | --- | --- | --- |
| exact identity when established | codename, prior name, phonetic or autocorrect form | same-as, predecessor, successor, candidate-same-as | established or uncertain |

Do not silently merge identities. A strong alias is a relationship, not permission to discard the original form.

### 4. Event chain

Record only events needed to explain the current projection:

| Event | Event time | Observation / render time | Capture / ingestion time | Actor / source | Evidence class | Standing |
| --- | --- | --- | --- | --- | --- | --- |
| what occurred | when it happened, if known | when a system or person saw/rendered it | when it was captured or retrieved | who/what produced the record | direct observation, source record, user report, assistant interpretation, inference | historical, governing, corrected, superseded, contradictory, candidate |

Keep the time columns distinct only when the distinction matters. Use `unknown` instead of inventing precision.

### 5. Relationships and transformations

Preserve the path:

**Identity → Event → Transformation → Evidence → Outcome**

Record material relationships such as:

- predecessor / successor;
- parent / derivative;
- depends on / blocks;
- member of / contains;
- alias / candidate equivalence;
- contradicts / corrects / supersedes;
- handoff / attribution;
- candidate causal relation.

A missing transformation or handoff is a finding. Do not manufacture a bridge.

### 6. Corrections and supersession

For each correction, record:

- earlier statement or state;
- correcting event;
- who supplied the correction;
- correction time, if known;
- relationship: corrects, narrows, renames, reattributes, or supersedes;
- whether the earlier record remains historically valid for its own time.

A correction changes the current projection. It does not erase the earlier event.

### 7. Evidence register

For each governing or disputed claim, retain:

| Claim | Source | Evidence class | Authority for this task | Limits |
| --- | --- | --- | --- | --- |
| bounded proposition | exact artifact/system/person | observation, record, report, interpretation, inference, hypothesis | governing, corroborating, navigation-only, non-authoritative | staleness, incomplete scope, missing timestamp, inaccessible source |

Conversation titles, memory summaries, indexes, and retrieval snippets normally remain navigation layers until the underlying context is inspected.

### 8. Contradictions and typed absences

List unresolved contradictions separately from missing evidence. Use exact states such as:

- searched with no adequate match;
- inaccessible in the current tool surface;
- cannot be located from the available identifiers;
- outside the searched scope;
- superseded;
- contradictory;
- provenance lost;
- status unknown.

For each item, record the search scope or missing bridge when useful. Never restate `not found` as `never existed`.

### 9. Stewardship and authority

Record:

- who may interpret the recovered material;
- who may decide or approve;
- who may mutate an artifact or external system;
- who may publish or disclose;
- which authority is current versus merely remembered;
- whether the current request authorizes analysis, drafting, local edits, or external writes.

Continuity supplies context, never authority.

### 10. Action boundary

Before acting, state internally:

- the smallest action that satisfies the request;
- the canonical live state that must be checked first, if any;
- the artifacts or systems that are in scope;
- the rollback or preservation requirement;
- the conditions that require clarification or refusal.

## Compact packet template

```markdown
Target identity:
Current request:
Scope / exclusions:
Consequence of error:

Governing projection:
Standing:
Governing basis:
Effective time:

Identity / aliases:
- identity — alias/relation — standing

Event chain:
- time — event — actor/source — evidence class — standing

Relationships / transformations:
- source — relation — target — standing

Corrections / supersession:
- earlier state — correcting event — current effect

Contradictions:
- contradiction — governing source if any

Typed absences:
- item — absence state — searched scope

Stewardship / authority:
- interpret — decide — mutate — publish

Bounded next action:
```

## Salience check

Before using the packet, remove anything that does not materially affect:

1. target identity and present intent;
2. latest governing decision or correction;
3. necessary event chain;
4. constraining relationships or dependencies;
5. evidence standing;
6. unresolved contradiction, absence, or authority boundary.

The packet is complete when the next answer can preserve continuity without importing unrelated history.
