# Atlas Git Cohesion Layer — Architectural Audit

## 1. Executive Finding

**Does this repository genuinely need the layer?**

Yes, but the need is narrow and specific. The repository is architecturally unusual: it already contains a doctrine memory system (`mem/`), structured provenance capture protocols (`mem/protocols/`), a pure-function auditability contract (`src/modules/auditability/`), a seven-duty registry framework with provenance tracking, and an explicit epistemic-standing vocabulary — all of which provide substantial parts of what a cohesion layer would supply. The gap is not missing concepts; it is the absence of any mechanism that *connects those concepts to the Git history and PR record*.

The concrete failure is this: 25 of the last 30 commits on `main` carry the message `"Changes"`. All carry `X-Lovable-Edit-ID` trailers that are opaque machine identifiers, not human-readable provenance. The `mem/` layer records doctrine decisions but has no traceable link to the commits, PRs or migrations that implement them. PR #4 contains a sophisticated implementation of a domain capability but no record of which doctrine authorised it, which prior state it supersedes, or which open contradiction it may be constrained by.

The repository does not need a new database, new service or new framework. It needs two things: a minimal convention that links Git events to the doctrine and registry infrastructure that already exists, and one small sidecar schema that makes a handful of mandatory fields explicit.

**What existing mechanisms can be reused?**

| Mechanism | Location | Reuse potential |
|---|---|---|
| Provenance Entry Template | `mem/protocols/provenance-entry-template.md` | Direct: extend this for the cohesion layer's required fields |
| Developmental Provenance Protocol | `mem/protocols/developmental-provenance.md` | Direct: the "record where the decision already lives" rule applies unchanged |
| Auditability contract + types | `src/modules/auditability/` | Structural model: `AuditableBody`, `EpistemicStanding`, `AbsenceKind`, `ObservabilityState` can map directly to the cohesion envelope |
| KNOWN_EVENT_NAMES registry | `src/modules/steward/lib/registry.ts` | Event-type vocabulary for cohesion records |
| `registry_provenance` table | `supabase/migrations/` | Entity-level provenance; cohesion layer can reference it rather than duplicate it |
| `mem/` doctrine articles | `mem/doctrine/`, `mem/protocols/`, `mem/features/` | Governing decision field — most records would cite an entry here |
| `RegistryDefinition.duties` | `src/modules/registry/manifest.ts` | Seven-duty pattern maps onto cohesion fields |
| `HubCore.coherence` and `frontiers` | `src/atlas/core.ts` | Self-assessment pattern, absence of evidence declared explicitly |

---

## 2. Current-State Map

**Confirmed provenance and cohesion mechanisms and their locations**

### 2.1 `mem/` — Doctrine Memory Layer
`mem/index.md` is the canonical knowledge index: 20+ entries linked with `mem://` URIs, each with a frontmatter block (`name`, `description`, `type`). Articles record transitions using the Provenance Entry Template: `Change / Replaces / Why / Evidence / Status / Consequence`. This is the closest existing analogue to a cohesion layer. *Gap: entries are not linked to specific commits, migrations or PRs.*

### 2.2 Provenance Entry Template
`mem/protocols/provenance-entry-template.md` specifies a fixed block shape for major transitions. It is explicitly restricted to doctrine and module-level transitions. *Gap: it does not apply to implementations, migrations or server function changes.*

### 2.3 Auditability Contract
`src/modules/auditability/contract.ts` provides `composeAuditableBody()`, which assembles an `AuditableBody` from events, edges, origin, consequence, and provenance, each typed with `ObservabilityState` and `EpistemicStanding`. `AbsenceKind` enumerates absence reasons explicitly. This is a runtime projection contract, not a change-time record. *Gap: no equivalent shape exists for a changeset.*

### 2.4 Registry Seven-Duty Contract
`src/modules/registry/DOCTRINE.md` mandates identity, history, provenance, relationships, emits, subscribes and audit for every registry. `RegistryDefinition.duties` in `manifest.ts` makes these fields machine-inspectable per kind. *Gap: duties describe the registry at rest; they do not describe the change that created or amended it.*

### 2.5 `registry_provenance` Table
Evidence from `src/modules/registry/lib/provenance.functions.ts`: rows capture `entity_kind`, `entity_id`, `source`, `source_ref`, `confidence`, `actor_user_id`, `captured_at`. This is entity-level; it is not change-set-level. A migration that adds ten columns produces no `registry_provenance` entry.

### 2.6 `entity_relationships` Table
Typed rows with `from_kind`, `from_id`, `to_kind`, `to_id`, `relation`, `metadata`. This is the runtime relationship graph. It does not model relationships between *decisions* and *implementations*; it models relationships between *runtime entities*.

### 2.7 Commit Trailers
Lovable-edited commits carry `X-Lovable-Edit-ID: edt-…` trailers. These are opaque identifiers. Copilot-authored commits carry `Co-authored-by:` trailers. Neither carries semantic content about why the change was made or which doctrine it implements.

### 2.8 Migration Naming
57 migrations in `supabase/migrations/`. One is semantically named: `20260708071213_devices_registry_live.sql`. The other 56 carry UUID-only names. The content of the SQL is the only record of what each migration does. No migration file references the doctrine or open contradiction it was created under.

### 2.9 Git History
Named commits: `"Compiled doctrine and built"`, `"Saved provenance template"`, `"Preserved path doctrine pass"`, `"Stored Senate firmware seed only"`. These are informative but inconsistent. The majority (`"Changes"`) carry no information.

### 2.10 Open Contradictions Register
`mem/doctrine/open-contradictions.md` maintains seven named unresolved contradictions. These are important governance documents but are not referenced by any commit, migration, PR or sidecar record. A developer cannot easily determine whether a given change touches an open contradiction.

---

## 3. Observed Cohesion Failures

Ranked by severity; evidence cited.

### 3.1 Severity: Critical — Commit messages carry no semantic content
**Evidence:** 25/30 recent commits on `main` have the message `"Changes"`. All carry `X-Lovable-Edit-ID` trailers (opaque machine identifiers). The commit at `fe9e1c1b` is titled `"Compiled doctrine and built"` but carries an identical machine trailer. From Git history alone it is impossible to determine why any change was made, which doctrine authorised it, or what open contradiction it was bounded by.
**Consequence:** The entire developmental history of the repository is unrecoverable from Git. It exists only in `mem/` and in living memory.

### 3.2 Severity: Critical — Migrations are structurally anonymous
**Evidence:** 56 of 57 migrations are named `TIMESTAMP_UUID.sql`. The devices migration `20260708071213_devices_registry_live.sql` shows what is possible. The migration `20260808023852_830531c7…` creates `external_entity_map` — the Atlas–HomeFlow integration table — with no reference to `mem://features/atlas-homeflow-integration` or the contract constraint that entity resolution must be opaque.
**Consequence:** The schema diverges silently from doctrine. A future migration could violate the opaque-token privacy rule (committed: `mem://features/atlas-homeflow-integration`) without any tool being able to detect the contradiction.

### 3.3 Severity: High — PR descriptions carry what but not why
**Evidence:** PR #4 description is technically detailed (schema, state machine, server functions, registry wiring) but carries no reference to which doctrine clause authorised `contact_protocol` as a new entity kind, which open contradiction it is adjacent to (the `EntityKind` union is untyped, defined as `string` in `src/modules/relationships/types.ts`), or what invariant the optimistic lock protects.
**Consequence:** The review process catches implementation errors (four review threads, addressed in the third commit) but cannot catch doctrine violations or contradictions with open contradictions because those links are never stated.

### 3.4 Severity: High — `mem/` is disconnected from implementation
**Evidence:** `mem/doctrine/recursive-auditability.md` is cited as evidence for ratification in `mem/doctrine/compilation-release-1.md`. The implementation lives at `src/modules/auditability/`. No file in `src/modules/auditability/` references its authorising doctrine entry by stable ID. No commit in the history states "implements C17". The connection is held only by human memory.
**Consequence:** A reader of the code cannot trace the implementation back to the ratification record without already knowing the system. A future amendment to the auditability contract may not know which doctrine constraints it must preserve.

### 3.5 Severity: High — Open contradictions have no active enforcement boundary
**Evidence:** `mem/doctrine/open-contradictions.md` names seven unresolved contradictions including `Job/Quote/Invoice/Project identity` and `EntityKind scope`. PR #4 adds `contact_protocol` to the untyped `EntityKind` union (`string` in `src/modules/relationships/types.ts`) without noting adjacency to the EntityKind contradiction. The incubation evaluator (`src/modules/incubation/`) checks posture, not doctrine adjacency.
**Consequence:** Work can proceed in areas that border unresolved contradictions without any record that the contradiction was considered. The resulting implementation may need to be revisited if the contradiction resolves against the assumption embedded in it.

### 3.6 Severity: Medium — `registry_provenance` and `entity_relationships` cover runtime state, not change-set causation
**Evidence:** `registry_provenance` records where a fact came from at query time. `entity_relationships` records that two runtime entities are related. Neither records why a migration was created, which PR introduced a relationship type, or which decision caused a server function to be written.
**Consequence:** The seven-duty framework declares provenance as mandatory for registries, but there is no equivalent obligation for the changes that bring those registries into existence.

### 3.7 Severity: Medium — Event spine is a flat string list with no provenance per entry
**Evidence:** `KNOWN_EVENT_NAMES` in `src/modules/steward/lib/registry.ts` is a `ReadonlyArray<string>`. Entries like `contact_protocol.created`, `contact_protocol.acknowledged`, `contact_protocol.resolved`, `contact_protocol.cancelled` were added in PR #4. The list records their existence, not when they were added, which PR added them, or what state transition they represent. `contact_protocol.*` is the only entry with a `.cancelled` variant that represents a terminal state.
**Consequence:** The event spine is a flat catalogue. It cannot be queried for events introduced by a specific decision, or for events that were superseded but left in the list.

### 3.8 Severity: Low — Coherence self-assessments are authorless
**Evidence:** `src/atlas/core.ts` `HubCore.coherence` carries scores (`event_completeness: 0.58`, `property_continuity: 0.64`). These are self-assessed numbers. They carry no timestamp, no actor, no evidence reference. They can change in a commit without any record of what caused the revision.
**Consequence:** The coherence scores are aspirational benchmarks rather than measured observations. They will drift silently.

---

## 4. Approach Comparison

### 4.1 Git-Native Metadata (structured commit trailers, PR templates, labels)

**Benefits:** Zero new files, no new tooling, immediate backward-compatibility, works with all Git operations (rebase, squash, cherry-pick), visible in GitHub UI, queryable by `git log --grep`.

**Limitations:** Trailers survive squash merges only if deliberately preserved. GitHub squash-merge UI collapses all trailers from individual commits into the merge commit. Trailers in PR descriptions are not carried into commit history. Labels are mutable and can be deleted. Convention requires continuous human discipline — there is no enforcement.

**Operational cost:** Low to establish, medium to sustain. Every editor (Lovable, Copilot, human) must follow the convention.

**Failure modes:** `"Changes"` commits prove that the current contributors (Lovable AI, Copilot) do not respect semantic conventions unless explicitly instructed. A trailer-only approach degrades silently.

**Assessment:** Necessary as the cheapest always-on layer, but insufficient alone. Trailers become evidence in a cohesion record; they are not the cohesion record itself.

### 4.2 Versioned Atlas Sidecar Records

**Benefits:** Human-readable, machine-queryable, stored beside the code, survives all Git operations as a regular file, can carry stable IDs and explicit cross-references, auditable via `git log` on the sidecar file, does not require GitHub-specific features, works offline.

**Limitations:** Requires discipline to create; a change can be merged without a record. Sidecar files can fall out of sync with the code they annotate. Stable IDs must be managed (collision, deletion). Records accumulate and must be indexed.

**Operational cost:** Low per record; medium to maintain quality across a growing corpus. Requires a schema and a small validation step.

**Failure modes:** Metadata drift — records become stale or orphaned as the code they reference changes. False cohesion — a record says an invariant is preserved when the implementation does not actually preserve it. This is the primary risk: a sidecar record looks authoritative but was never verified.

**Assessment:** The right locus for mandatory fields that Git trailers cannot carry: governing decision reference, supersedes, preserved invariants, open contradiction adjacency. One record per meaningful capability addition or doctrine-adjacent change, not per commit.

### 4.3 Generated Semantic Index

**Benefits:** No manual authoring burden for the index itself. Can aggregate across all three Git sources (trailers, sidecar records, commit messages). Can detect broken references, stale records, coverage gaps. Queryable without reading individual files.

**Limitations:** Generated output can never be the authoritative source (this is a design constraint, confirmed by the "Rollback = disable, never drop" rule in `mem/features/atlas-homeflow-integration`). If the generator has a bug, the index is wrong. Generation requires a stable schema to parse. Any AI-assisted generation risks confabulation — asserting relationships that are plausible but not evidenced.

**Operational cost:** Medium to build; low to run once built. Must be regenerated on every merge. Output must be clearly labelled as derived.

**Failure modes:** Confabulation (AI fills in missing relationships). Stale index when generation is skipped. Treating the index as authoritative when it is a projection.

**Assessment:** Valuable as a Phase 2 verification and navigation tool once sidecar records exist. Must be clearly partitioned from authoritative records.

### 4.4 Recommendation: Hybrid

The three approaches operate at different timescales and carry different authority:

1. **Git trailers** (Git-native): always-on, lowest cost, survive the least, carry the most limited payload. Use for `Atlas-Decision:` and `Atlas-Record:` cross-references only.
2. **Sidecar records** (versioned files in `mem/changes/` or similar): carry the authoritative cohesion envelope. One record per capability addition or doctrine-adjacent change. Not per commit.
3. **Generated index** (Phase 2): derives a queryable view from trailers + sidecar records + commit metadata. Labelled derived, never authoritative.

Justification for each component:
- Trailers without sidecars are insufficient (proven by the current state: trailers exist but are opaque machine IDs).
- Sidecars without an index require reading every file individually — not queryable.
- An index without sidecars has nothing authoritative to aggregate: it must infer from code, which produces confabulation.

---

## 5. Recommended Architecture

### 5.1 Components

```
┌─────────────────────────────────────────────────────────────────┐
│                         Git history                             │
│  commits (trailers)  ←──────────────  PR descriptions          │
│       │                                     │                   │
│       └──────── Atlas-Decision: <mem://> ───┘                   │
│       └──────── Atlas-Record: <record-id>                       │
└─────────────────────────────────────────────────────────────────┘
             │                        │
             ▼                        ▼
┌────────────────────┐    ┌──────────────────────────────────────┐
│  mem/ (existing)   │    │  mem/changes/ (proposed, new dir)    │
│  doctrine articles │    │  Atlas Cohesion Records (.md, YAML   │
│  protocols         │◄───│  front matter + body)                │
│  features          │    │  stable ID, mandatory fields         │
└────────────────────┘    └──────────────────────────────────────┘
                                        │
                                        ▼
                          ┌──────────────────────────────────────┐
                          │  scripts/cohesion-index.ts (Phase 2) │
                          │  Generated view, never authoritative  │
                          │  Validates refs, detects orphans     │
                          └──────────────────────────────────────┘
```

### 5.2 Source-of-Truth Rules

| Layer | Authority | Mutability |
|---|---|---|
| Git commits (SHA, author, timestamp, diff) | Absolute fact; Atlas never rewrites it | Immutable |
| `mem/` doctrine articles | Governing decisions; Atlas interprets them | Amended by author with provenance entry |
| `mem/changes/` sidecar records | Atlas interpretations of changesets; explicitly labelled as such | Append-only; superseded records marked, never deleted |
| Generated cohesion index | Derived projection; no authority | Regenerated; never committed as source of truth |
| `registry_provenance` / `entity_relationships` | Runtime entity state | Managed by registry framework rules |

**Key boundary:** Git facts and Atlas interpretations must never be merged into a single field. A sidecar record may state "this commit implements C17" — that is an Atlas interpretation. Git says the commit exists. The two facts are distinct.

### 5.3 Data Flow

1. A developer creates a change (commit, migration, PR).
2. If the change is a meaningful capability addition or doctrine-adjacent change, they author a sidecar record in `mem/changes/`.
3. The PR description or commit trailer references the sidecar record: `Atlas-Record: chg-0004`.
4. On merge, the generated index is regenerated (CI or developer tooling).
5. The index validates: all `Atlas-Record:` references resolve; no record references a non-existent `mem://` URI; no two records claim to be the current state of the same capability without supersession.

---

## 6. Minimal Schema

### 6.1 Proposed Human-Readable Example

```yaml
---
id: chg-0004
schema: atlas-cohesion/v1
---

### Identity
entity: contact_protocol
component: relationships/lib/contact-protocol.functions.ts
module: relationships
owner: hometradescompany-director

### Event
type: capability_added
actor: copilot-swe-agent
timestamp: 2026-08-09T06:08:26Z
evidence:
  - type: git_commit
    ref: 9c0c87e0d783dff2df1a29954a8c1635870f6495
    description: "feat: Alice Creator Contact Protocol"
  - type: pull_request
    ref: "hometradescompany-director/home-trades-hub#4"
  - type: migration
    ref: "supabase/migrations/20260809060058_contact_protocols.sql"

### Relationships
implements:
  - mem://doctrine/recursive-auditability
  - mem://protocols/developmental-provenance
depends_on:
  - entity: system_events
    reason: event spine for contact_protocol.created etc.
    classification: confirmed Git/code fact — adminEmitEvents called in createContactProtocol handler (9c0c87e0)
  - entity: entity_relationships
    reason: has:contact_protocol edge upserted on create
    classification: confirmed Git/code fact — explicit upsert in createContactProtocol handler (9c0c87e0)
  - entity: registry_provenance
    reason: provenance recording for subject entity
    classification: intended future state — NOT a current fact. The createContactProtocol handler (9c0c87e0) does not call recordProvenance or insert into registry_provenance. This dependency is consistent with the seven-duty framework's provenance requirement but has not been wired in the current implementation.
affects:
  - entity: EntityKind union (src/modules/relationships/types.ts)
    note: adds "contact_protocol" to untyped string union
supersedes: ~
repairs: ~
contradicts: ~
adjacent_contradictions:
  - mem://doctrine/open-contradictions#engagement-lifecycle
    note: contact_protocol is a lifecycle-carrying entity adjacent to the
          unresolved Question of whether Quote/Job/Invoice/Project are one
          identity or four; contact_protocol is NOT that question but sits
          beside it.

### Continuity
prior_state: no contact tracking capability existed
reason: >
  Alice Creator scenario required tracking outreach protocols across
  customer and lead subjects with guarded state transitions and
  optimistic concurrency.
governing_decision: >
  No explicit doctrine ratification found. Authorised under the seven-duty
  registry framework (src/modules/registry/DOCTRINE.md) as a live registry
  with full event spine wiring.
preserved_invariants:
  - "Delete is not available to authenticated users: the migration grants only SELECT, INSERT, UPDATE to the authenticated role; no DELETE grant or RLS DELETE policy exists. service_role retains GRANT ALL, so deletion remains possible at the infrastructure level. This is a policy choice expressed through grant scope, not an immutable database-level prohibition. (confirmed Git/code fact — migration 20260809060058_contact_protocols.sql, final GRANT block)"
  - "State transitions are guarded; optimistic lock on .eq('status', currentStatus). (confirmed Git/code fact — transitionProtocol internals, commit 9c0c87e0)"
  - "Subject constrained to customer | lead; not an open EntityKind. (confirmed Git/code fact — CHECK constraint in migration and inputValidator in createContactProtocol)"
intended_consequences:
  - "contact_protocol events surface in getAuditableBody automatically."
  - "Customer timelines gain outreach history without new read-side plumbing."

### Current State
lifecycle_state: live
verification_status: code_reviewed
# confidence: not assigned. No defined measurement process exists for a numeric score.
# Epistemic standing using the Atlas vocabulary (src/modules/auditability/types.ts):
#   - State machine, grant scope, and optimistic-lock invariants: observed
#     (read directly from migration and server function source)
#   - registry_provenance dependency: expected
#     (asserted by seven-duty framework; not yet witnessed in the implementation)
#   - Governing doctrine authorisation: inferred
#     (derived from the seven-duty framework; no explicit ratification record exists)
#   - Adjacent contradiction adjacency: inferred
#     (derived from inspection of open-contradictions register; author assessment)
epistemic_standing_note: >
  The implementation facts (migration, server functions, review outcomes) are
  observed. The registry_provenance dependency is expected, not observed.
  Confidence in completeness is inferred, not measured. No numeric score is
  assigned because no defined measurement process exists; assigning 0.82
  would invent precision this record does not have.
evidence_basis: "Four review threads raised by automated review (2026-08-17T10:40:19Z); all addressed in commit 8ba4111f (2026-08-17T11:25:15Z). One GitHub thread (PRRT_kwDOSlRoVM6ZxEyS) remains open-but-outdated."
unresolved:
  - "PRRT_kwDOSlRoVM6ZxEyS not formally resolved in GitHub (open thread)."
  - "Adjacent to open contradiction #2 (engagement lifecycle); not addressed."
```

### 6.2 Field Definitions

| Field | Section | Mandatory | Derived | Notes |
|---|---|---|---|---|
| `id` | Identity | ✓ | No | Stable short ID, e.g. `chg-NNNN`. Assigned by author, never auto-generated. |
| `schema` | Identity | ✓ | No | Version pin, e.g. `atlas-cohesion/v1`. |
| `entity` | Identity | ✓ | No | Registry kind or module name. |
| `component` | Identity | No | No | File path(s) most affected. |
| `module` | Identity | No | No | `src/modules/` subdirectory. |
| `owner` | Identity | No | No | GitHub handle or team. |
| `type` | Event | ✓ | No | Vocabulary: `capability_added`, `capability_amended`, `capability_removed`, `doctrine_implemented`, `invariant_discovered`, `contradiction_touched`, `migration_applied`. |
| `actor` | Event | ✓ | No | GitHub handle, bot name, or `human:anonymous`. |
| `timestamp` | Event | ✓ | No | ISO-8601. Use commit author date; do not fabricate. |
| `evidence` | Event | ✓ | No | At least one entry. Each carries `type` and `ref`. Git fact, never Atlas interpretation. |
| `implements` | Relationships | No | No | Zero or more `mem://` URIs of governing doctrine. |
| `depends_on` | Relationships | No | No | Runtime dependencies this change assumes. |
| `affects` | Relationships | No | No | Other entities or contracts this change touches. |
| `supersedes` | Relationships | No | No | `chg-NNNN` IDs of records this replaces. |
| `repairs` | Relationships | No | No | Previous record IDs or known defects this resolves. |
| `contradicts` | Relationships | No | Forbidden to assert without evidence | If non-null, must cite specific evidence. |
| `adjacent_contradictions` | Relationships | No | No | Open contradictions from `mem://doctrine/open-contradictions` that border this change. Absence must be declared: `assessed_none` or `not_assessed`. |
| `prior_state` | Continuity | ✓ | No | One sentence. May be `"none (new capability)"`. |
| `reason` | Continuity | ✓ | No | Why this change exists. Not what it does. |
| `governing_decision` | Continuity | No | No | Reference or inline statement. If none: `"none found; authorised under <framework>"`. |
| `preserved_invariants` | Continuity | No | No | What must remain true. |
| `intended_consequences` | Continuity | No | No | What downstream state this creates. |
| `lifecycle_state` | Current State | ✓ | Partly | One of `seed`, `partial`, `live`, `deprecated`, `withdrawn`. |
| `verification_status` | Current State | ✓ | Partly | One of `unverified`, `code_reviewed`, `tested`, `ratified`. |
| `confidence` | Current State | No | No | 0–1 self-assessed. Never fabricated. |
| `evidence_basis` | Current State | No | No | How `confidence` was arrived at. |
| `unresolved` | Current State | No | No | Open concerns. Absence kind if none: `none_identified` or `not_assessed`. |

**Forbidden field values:** A record must never state `contradicts` without evidence, must never assert `governing_decision` by inference alone without labelling it as inference, and must never set `confidence > 0.9` without documented test evidence.

---

## 7. PR #4 Worked Example

**Compression envelope connecting seed → accretion → review → present state**

### What Git preserves (confirmed Git/code facts)

| Commit | SHA prefix | Date | Actor | Message |
|---|---|---|---|---|
| 1 | `1f7bab49` | 2026-08-09 | `copilot-swe-agent` | Apply remaining changes |
| 2 | `9c0c87e0` | 2026-08-09 | `copilot-swe-agent` | feat: Alice Creator Contact Protocol |
| 3 | `8ba4111f` | 2026-08-17 | `copilot-swe-agent` | fix: address review feedback… |

*Classification: confirmed Git/code fact — commit SHAs and messages verified from `git log` on `copilot/research-alice-creator-contact-protocol`.*

Git preserves: the diff, the authorship, the timestamps, the review thread content, the co-author attribution. *(confirmed Git/code fact)*

Git does not preserve: why the feature was requested, which doctrine authorised it, what it supersedes, which open contradiction it is adjacent to, or whether any invariant was explicitly verified. *(confirmed Git/code fact — none of these appear in any commit message, trailer, or PR description field)*

### What the cohesion record adds

The record `chg-0004` shown in §6.1 adds:

**Origin chain:** *(Atlas interpretation)*
`Alice Creator scenario` (informal request, not in Git) → authorised under the seven-duty framework → implemented as a live registry with state machine → reviewed → partially resolved. The "Alice Creator scenario" origin is *not assessed* — it does not appear in any Git commit, PR description, or `mem/` entry recovered during this audit.

**Supersession chain:** *(Atlas interpretation, supported by confirmed Git/code fact)*
`prior_state: no contact tracking capability existed` declares that this is additive, not a replacement. *(confirmed Git/code fact: no prior `contact_protocols` table or equivalent server function exists in the repository history)* The absence kind is `never_existed` (using the Preserve the Path taxonomy). This means future readers know the prior state was not deleted or lost — it never existed.

**Contradiction adjacency:** *(Atlas interpretation)*
The record declares `adjacent_contradictions: open-contradictions#engagement-lifecycle`. This is an Atlas interpretation, not a Git fact. It says: this change sits beside an unresolved contradiction; the author considered it; it was not resolved by this change. A future reader who resolves that contradiction will know they should review `chg-0004`. *The adjacency assessment itself is not assessed in the PR or any `mem/` article — it is a post-hoc inference from the audit.*

**Invariant declaration:** *(mixed — see individual items)*
`preserved_invariants` records the safety properties that the review thread and migration source confirm:
- Optimistic lock on `.eq('status', currentStatus)`: *(confirmed Git/code fact — present in `transitionProtocol` internals, commit 9c0c87e0)*
- Delete not available to `authenticated`: *(confirmed Git/code fact — grant scope in migration 20260809060058_contact_protocols.sql; not a database-level hard prohibition — see §6.1 preserved_invariants note)*
- Subject constrained to `customer | lead`: *(confirmed Git/code fact — CHECK constraint in migration and inputValidator)*
- `registry_provenance` wired: *(intended future state — not present in current implementation; see §6.1 depends_on)*

Git records that the review thread existed; the cohesion record records which invariants were the subject of that review. *(confirmed Git/code fact — four review threads at PRRT_kwDOSlRoVM6ZxEyS, PRRT_kwDOSlRoVM6ZxEym, PRRT_kwDOSlRoVM6ZxEy4, PRRT_kwDOSlRoVM6ZxEzJ, retrieved from GitHub API)*

**Accretion narrative:** *(mixed)*
The original PR description describes `contact_protocol` as sitting "entirely on top of existing primitives." *(confirmed Git/code fact — quoted verbatim from PR #4 description)* The review identified four issues; the third commit addressed all of them. *(confirmed Git/code fact — three commits on PR branch, fourth commit is the fix commit 8ba4111f)* The cohesion record's `verification_status: code_reviewed` and `unresolved` fields capture this: code review happened *(confirmed Git/code fact)*; one GitHub thread remains open *(confirmed Git/code fact — PRRT_kwDOSlRoVM6ZxEyS is is_resolved: false as of 2026-08-17)*; the adjacent contradiction was not addressed *(Atlas interpretation — the PR description contains no reference to open-contradictions)*

**What the cohesion record does NOT do:**
It does not rewrite the Git history. *(confirmed Git/code fact — sidecar file is additive)* It does not claim the feature is "correct." It does not resolve the open review thread. It does not declare the engagement-lifecycle contradiction resolved. It explicitly preserves uncertainty.

---

## 8. Adoption Path

### Phase 0: Documentation and Conventions Only
**Scope:** Define the schema, update PR template, update commit message guidance.
**Deliverables:**
- `mem/atlas-cohesion-schema.md` — the schema from §6 as a versioned document.
- `.github/PULL_REQUEST_TEMPLATE.md` — PR template including optional `Atlas-Record:` field and `Adjacent contradictions assessed:` checkbox.
- `mem/protocols/` updated: extend `developmental-provenance.md` to reference the cohesion record schema for implementation-level changes (not just doctrine-level transitions).
- Commit message guidance: add `Atlas-Decision: mem://...` and `Atlas-Record: chg-NNNN` as optional but encouraged trailers.

**Stop/Go criteria:**
- ✓ Go: Schema document exists, reviewed by owner, no new tooling required.
- ✗ Stop: Owner determines that schema is over-specified for the current codebase velocity, or that the `mem/` layer is already sufficient for their needs.

### Phase 1: One Manually Authored Pilot Record
**Scope:** Author one cohesion record for a recent, representative change. PR #4 is the natural candidate.
**Deliverables:**
- `mem/changes/chg-0004.md` — the record from §6.1 (or equivalent).
- `chg-0001` through `chg-0003` may be reserved for the three foundational doctrine compilations if desired; the pilot record need not be retroactively numbered to fill gaps.
- PR #4 description updated (not the Git commits) to reference `Atlas-Record: chg-0004`.

**Stop/Go criteria:**
- ✓ Go: The pilot record can be authored in under 30 minutes and accurately describes PR #4 without requiring a retrospective investigation.
- ✗ Stop: The schema requires so much retrospective investigation that authoring it is slower than writing a one-page decision document. Simplify the schema.

### Phase 2: Validation and Generated Views
**Scope:** Add a lightweight CI script that validates sidecar records and generates a navigation index.
**Deliverables:**
- `scripts/validate-cohesion.ts` — parses YAML frontmatter, checks `mem://` URI resolution, checks `git_commit` ref existence, detects records with `supersedes` pointing to non-existent IDs.
- `scripts/generate-cohesion-index.ts` — produces `mem/changes/index.json` (generated, not committed to the authoritative record set, or committed but clearly labelled `generated: true`).
- CI step on PR that fails if validation finds broken references.

**Stop/Go criteria:**
- ✓ Go: At least three sidecar records exist; the validator can run without false positives; the generated index is useful for navigation.
- ✗ Stop: The validator catches no real errors in any of the pilot records, suggesting the schema does not encode enough constraint to be worth enforcing.

### Phase 3: Optional Repository-Wide Backfill
**Scope:** Author cohesion records for significant historical changes. Explicitly optional and never exhaustive.
**Candidates for backfill:** The Registry Framework introduction, the `recursive-auditability` ratification (C17), the `epistemic-middleware` ratification (C18), the Atlas–HomeFlow integration boundary definition, the Compilation Release 1.
**Approach:** Author records from `mem/` doctrine articles and migration content. Each record must be labelled with `confidence` that reflects the retrospective nature: never `> 0.7` for a backfilled record unless contemporaneous evidence supports it.

**Stop/Go criteria:**
- ✓ Go: Phase 2 is stable; at least one team member finds the index useful for navigation.
- ✗ Stop: Backfill produces records that are so speculative that they introduce false cohesion. If the author cannot state `prior_state` and `reason` from documented evidence, the record should not be created.

---

## 9. Validation Strategy

### 9.1 Schema Validity
- YAML front matter parses against the schema definition.
- Mandatory fields (`id`, `schema`, `entity`, `type`, `actor`, `timestamp`, `evidence`, `prior_state`, `reason`, `lifecycle_state`, `verification_status`) are present and non-empty.
- `id` is unique across all records in `mem/changes/`.
- `schema` field matches a known version string.
- `timestamp` is a valid ISO-8601 datetime.
- `confidence` is a number 0–1 when present.

### 9.2 Broken References
- Every `mem://` URI in `implements`, `governing_decision`, and `adjacent_contradictions` resolves to an existing file in `mem/`.
- Every `git_commit` `ref` in `evidence` resolves to an existing commit in the repository (checked via `git cat-file -e <sha>`).
- Every `chg-NNNN` in `supersedes` and `repairs` resolves to an existing record.
- Every `pull_request` `ref` follows the format `owner/repo#N`.

### 9.3 Contradictory States
- No two records are in `lifecycle_state: live` for the same `entity` without a `supersedes` chain between them.
- A record with `lifecycle_state: withdrawn` must have at least one entry in `supersedes` or a non-empty `reason`.
- `verification_status: ratified` must be accompanied by at least one `evidence` entry of type `test_run` or `ratification_gate`.

### 9.4 Provenance Integrity
- `actor` must not be empty or contain a value that looks like a fabricated attribution (`"unknown"` is permitted; it is honest).
- `evidence` must contain at least one entry; an empty array is rejected.
- A record where `confidence > 0.7` without an `evidence_basis` field fails validation.

### 9.5 Sensitive Data Leakage
- Scan record body for patterns matching email addresses, UUIDs that match auth.users IDs, Supabase keys, and any string matching the format of a Lovable or GitHub token.
- A record must never contain customer names, property addresses, or any PII. `entity_id` references in `evidence` are permitted only if they reference doctrine or schema entities, not runtime data.
- CI lint step: `grep` for common secret patterns before allowing a `mem/changes/` commit to merge.

### 9.6 Deterministic Generation
- The generated index must be deterministic: same input files, same output. Sort order must be by `id` (lexicographic), not by file modification time.
- The generator must emit `generated_at` and a hash of the input set so staleness is detectable.
- Generated files must carry a machine-readable header: `# GENERATED — do not edit. Source: mem/changes/*.md`.

---

## 10. Risks and Rejected Alternatives

### 10.1 Maintenance Burden
**Risk:** Sidecar records are an obligation. If the team merges a significant change without a record, the index silently becomes incomplete. Unlike tests (which fail CI when missing), missing cohesion records are not enforceable unless the PR template is treated as a gate.
**Mitigation:** Phase 0 makes the `Atlas-Record:` field opt-in; only the CI validation step (Phase 2) enforces completeness for records that do exist. Non-existence of a record is not a CI failure. This is the correct tradeoff: the system must not block development.

### 10.2 Metadata Drift
**Risk:** A record says `preserved_invariants: ["Hard deletes prohibited"]`, but a later migration adds a `DELETE` path. The record is now factually wrong but remains in the index.
**Mitigation:** The `supersedes` field and the `lifecycle_state: deprecated` transition are the mechanism. The validator checks for orphaned live records. The record author is responsible for updating when they know the prior record is invalidated.
**Residual risk:** An author who does not know a record exists cannot supersede it. The generated index mitigates this through navigation.

### 10.3 False Cohesion
**Risk:** A cohesion record that looks authoritative but was authored speculatively — particularly in Phase 3 backfill — misleads future readers into treating an inference as a fact.
**Mitigation:** The `confidence` field and the `evidence_basis` field are mandatory for any record claiming `confidence > 0.5`. The `governing_decision` field must label inferences explicitly. The `adjacent_contradictions: not_assessed` value is explicitly permitted — the schema must make "I don't know" a valid, non-blocking answer.

### 10.4 Overcompression
**Risk:** A single cohesion record tries to compress an entire architectural decision, its five predecessor decisions, four affected registries and two open contradictions into one envelope. The record becomes unreadable.
**Mitigation:** One record per meaningful capability addition, not one record per architectural era. Records link to `mem/` doctrine articles rather than reproducing them. The `implements` field allows a record to reference a large doctrine article with one URI rather than summarising it.

### 10.5 AI-Generated Confabulation
**Risk:** An AI agent (Lovable, Copilot) authors a cohesion record using inferred relationships, producing a record that asserts `implements: mem://doctrine/recursive-auditability` for a change that has no architectural relationship to C17 — but which looks plausible to a human reviewer.
**Mitigation:**
- AI-authored cohesion records must carry `actor: copilot-swe-agent` (or equivalent) — never attributed to a human.
- The `contradicts` field is explicitly `forbidden_without_evidence`: any AI-authored record that asserts contradiction must have a concrete `evidence` entry, not a plausibility argument.
- Human review of AI-authored cohesion records is a PR-level responsibility, not an automated one.
- The design constraint "no autonomous authority that can promote interpretations into fact without review" directly applies here. A cohesion record authored by an AI is a proposal; it becomes an interpretation only when a human merges it.

### 10.6 Rejected Alternatives

**Full ADR (Architecture Decision Record) system:** ADRs are document-centric and apply to discrete architectural decisions. This repository already has `mem/doctrine/` which serves the same purpose for doctrine-level decisions. Adding an ADR layer would create a second source of truth for decisions (failure mode explicitly prohibited in the design constraints).

**Database-backed cohesion store:** Would require a new service, violate the "no new database" constraint, and introduce a second source of truth. The `mem/` layer is already a versioned, file-based store — the cohesion layer should extend it, not duplicate it.

**GitHub Issues as cohesion records:** Issues are mutable, can be closed or deleted, are not co-located with the code, and do not survive repository migrations. They are useful as referenced evidence in a cohesion record but cannot be the record itself.

**Automated attribution from commit diffs:** A generator that reads a diff and infers `implements:` relationships from import paths and function names would produce systematic confabulation. The `mem://` URIs in `implements` must be written by a human who knows why the change exists.

---

## 11. Smallest Implementation Slice

The first reversible implementation task, which does not require any code or schema change:

**Author `mem/protocols/cohesion-record.md`** — a single Markdown file in the existing `mem/protocols/` directory that contains:
1. The schema from §6.2 as a copy-paste template (identical in shape to `mem/protocols/provenance-entry-template.md`, which already serves this role for doctrine transitions).
2. One worked example using PR #4.
3. The rule: "Create a record in `mem/changes/` when your change adds, amends or removes a capability that is referenced by a registry, touches a `mem://` URI, or is adjacent to an open contradiction."
4. The rule: "Do not create a record for routine edits, formatting, or fixes that preserve existing meaning."

This is reversible: the file can be deleted. It creates no schema, no table, no migration, no CI step. It is purely additive. It extends the existing `mem/protocols/` convention that the team already uses. It requires no AI service, no tooling, and no dependency.

The subsequent step (Phase 1) is to create `mem/changes/chg-0004.md` using that template.

---

## 12. Open Decisions Requiring the Repository Owner's Judgement

1. **ID assignment:** Should `chg-NNNN` IDs be assigned sequentially by the author, or should a lightweight allocation mechanism be used (e.g., the next available ID determined by reading `mem/changes/`)? Sequential assignment is simpler but requires coordination on concurrent branches.

2. **CI gate severity:** Should the cohesion validator be a hard CI failure (blocking merge) or a warning? A hard failure enforces quality but may create friction during fast iteration or Lovable-driven development. The current incubation posture suggests warnings are more appropriate during Stage Two.

3. **AI-authored records policy:** Should Copilot or Lovable be permitted to author cohesion records in PRs, subject to human review? Or should cohesion records be human-only? The confabulation risk in §10.5 is real; the owner must decide whether the efficiency gain outweighs the integrity risk.

4. **`mem/changes/` vs `mem/` root:** Should sidecar records live in a new `mem/changes/` subdirectory, or extend the existing `mem/` structure? The `mem/index.md` is already the index; adding a `changes/` subdirectory preserves the existing `doctrine/`, `protocols/` and `features/` separation. The owner must confirm this is consistent with their mental model of the `mem/` structure.

5. **Backfill scope for Phase 3:** The audit identifies five candidates for backfill (Registry Framework introduction, C17, C18, Atlas–HomeFlow boundary, Compilation Release 1). The owner must decide whether backfill is worth the effort, given that the most important records to create are forward-looking (every new capability from this point). A Phase 3 that creates five records is a different commitment from a Phase 3 that creates fifty.

6. **Cohesion record authority relative to `mem/doctrine/`:** A cohesion record might state `governing_decision: mem://doctrine/four-layers` without the doctrine article knowing it has been cited. Should a doctrine article carry a list of records that cite it (maintained by the index generator), or is the one-way reference sufficient? The latter is simpler and consistent with the current `mem/` structure; the former would require the generator to update doctrine articles, which risks contaminating the authoritative record.

---

## Recommendation

**Proceed, with the narrow scope of Phase 0 and Phase 1 only.**

The repository already contains the most important ingredients: a living doctrine memory system, an explicit provenance protocol, a rich epistemic vocabulary, and a ratified auditability contract. What it is missing is a thin, connective layer that links Git events and implementation changes back to those ingredients.

The smallest implementation slice — a single file extending `mem/protocols/` and one pilot sidecar record for PR #4 — costs less than two hours and is fully reversible. It does not introduce a new database, service, framework or dependency. It extends mechanisms the team already uses.

Phase 2 (CI validation) should be deferred until Phase 1 has produced at least three records and the schema has stabilised under real use. Phase 3 (backfill) should not be mandated; it should be permitted only when the forward-looking layer is working and a specific record would be high-value to create.

The principal risk is not under-adoption but over-specification: if the schema becomes a bureaucratic overhead that produces false cohesion (records that look authoritative but were filled in speculatively), it will be worse than the current state. The design constraint that "absence is never one fact" and that "not_assessed is a valid answer" is the protection against this. The schema must make honest uncertainty easier to record than a confident-sounding guess.


---

## 13. 2026-08-17 Baseline Disposition (append-only)

The Cohesion and Provenance Baseline implements the approved full retrospective inventory while preserving the audit above as historical evidence. It does not rewrite the original findings.

Authoritative records:

- `mem/migrations/inventory.json` — all 63 live migrations, exact Git blob identities, SQL-derived objects, conservative purpose, and evidence standing.
- `mem/doctrine/contradiction-ledger.json` — the seven load-bearing constitutional inquiries with stable boundaries and regeneration tests.
- `mem/changes/critical-findings.json` — dispositions for §3.1–§3.8 and the five PR #4 critical repair findings, including residual risk.
- `mem/changes/ACR-2026-0001-baseline.json` — Git facts, Atlas interpretations, release boundary, and the two distinct ladders.
- `mem/changes/BASELINE-2026-08-17.md` — actual verification outcomes and limitations.
- `docs/cohesion-baseline-dashboard.md` — generated derived projection, never authoritative.

Compile state: zero uninventoried migrations and zero unclassified, uncovered, or ungoverned **detected** contradictions. Seven governed unresolved inquiries remain intentionally open. Sixty-one unresolved historical provenance links remain visible debt. This is a defensible baseline, not a claim of omniscience.

No historical migration was rewritten. No database, service, dependency, runtime capability, synchronisation, token, knowledge claim, or Hello-World declaration was added. Atlas and HomeFlow remain separate. Conversation-as-Graph remains incubating. The developmental chain is preserved through append/supersede rather than deletion.
