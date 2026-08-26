# Observer Boundary — Direct Lovable Read Access

**Recorded:** 2026-08-26
**Standing:** Append-only provenance record about *evidence capability*, not about application state.
**Protocol:** [Developmental Provenance](mem://protocols/developmental-provenance) · [Provenance Entry Template](mem://protocols/provenance-entry-template) · [Preserve the Path](mem://doctrine/preserve-the-path)

### 2026-08-26 — ChatGPT gains authenticated read access to the Lovable Atlas project

- **Change:** An external observer (ChatGPT) can now directly read the Lovable Atlas project: project metadata, source, message/edit history and commits.
- **Replaces:** Indirect observation only — screenshots, links supplied by the steward, and GitHub/other secondary evidence.
- **Why:** Reconcile provenance documentation with facts that were previously unverifiable, ahead of the proposed Expedition Control generalisation test.
- **Evidence:** Steward statement (Jarrod Cobb, 2026-08-26) reporting the connection; project metadata facts listed below as relayed from that observation.
- **Status:** ratified (as an evidence-capability fact only)
- **Consequence:** Later provenance may cite Lovable message/edit identifiers. It does **not** establish when any underlying feature, relationship or identity began.

**Explicit non-claims.** This boundary crossing is not Atlas genesis, not a doctrine change, not a runtime change, and not proof that anything in the application changed on 2026-08-26. Assertion timestamps in this record are assertion timestamps, never the start date of the underlying real-world relationship.

## Reconciled project-identity facts

| Fact | Value | Standing | Source |
| --- | --- | --- | --- |
| Lovable project ID | `d387b620-9214-499c-9e87-1890a12131ad` | observed (metadata, relayed) | project metadata |
| Workspace display name | `Atlas Project` | observed (metadata, relayed) | project metadata |
| Lovable project creation timestamp | `2026-05-08T21:13:28.995Z` | observed (metadata, relayed) | project metadata |
| Retained creation description | Original Home Trades Co mobile-first CRM description still stored in Lovable project metadata | observed (metadata, relayed) — **fossil evidence, not to be cleaned up** | project metadata |
| Repository package name | `tanstack_start_ts` (`package.json`) | observed in this working tree | direct source read, 2026-08-26 |
| Internal name `onsite-hero-app` | appears only as registry data in `src/modules/software/registry.ts` and `src/modules/software/causality.ts` | observed in this working tree | direct source read, 2026-08-26 |
| Project visibility / publish status | **not-yet-established** from within this working tree | unobserved · `not_locatable` (no in-repo evidence; requires platform metadata) | — |

The Lovable creation timestamp and the retained CRM description are the earliest directly-evidenced genesis facts for this project. They are preserved exactly as found; no document may be edited to make the origin read as "Atlas from the start".

## Lineage: what is evidenced and what is not

- **Evidenced start:** a Home Trades Co mobile-first CRM project created `2026-05-08T21:13:28.995Z`.
- **Evidenced present:** Atlas as constituted in this repository (doctrine C1–C19, Release 1 compiled 2026-08-09, Software Hub, Diamond, Cosmos, auditability/heartbeat, Console/Kernel contracts).
- **Not established:** the intermediate transition through a distinct `HomeFlow` identity. `Home Flow` appears in this repository only as a *separate, external, contemporaneous* system (integration boundary, knowledge contract, repository-separation statements) — not as a documented rename step between Home Trades and Atlas.
- **Therefore:** the chain `Home Trades → HomeFlow → Atlas` is recorded as a **candidate**, standing `inference`, with the middle link marked `not_locatable` pending direct Lovable message/edit evidence. The evidenced form is `Home Trades Co CRM (2026-05-08) → [gap: unestablished intermediate] → Atlas (present)`.

## Uncertainties deliberately retained

- No Lovable message ID, edit ID, or platform-side commit SHA is cited here, because none was inspected first-hand by this agent. Where such identifiers are later read directly, they belong in a new dated supplement — not in this record.
- The seven standing constitutional inquiries remain open and untouched.
- The legacy `owned-by` ontology contradiction remains retained and unresolved.

## Supplement 2026-08-26 (S1) — Connector-verified platform observation

**Standing:** This supplement is *appended evidence*, not a rewrite. The uncertainty statements above remain true statements about what was observable from the working tree at the time of the original record. The stronger observation below was made later, through the authenticated Lovable connector, and is recorded at a different boundary kind.

**Observation boundary:** platform metadata via the authenticated Lovable connector (not the repository working tree). Repository observation and platform observation are distinct evidence kinds and are not interchangeable.

| Fact | Value | Boundary kind |
| --- | --- | --- |
| Project ID | `d387b620-9214-499c-9e87-1890a12131ad` | platform (connector) |
| Platform internal project name | `onsite-hero-app` | platform (connector) |
| Display name | `Atlas Project` | platform (connector) |
| Visibility | private | platform (connector) |
| `is_published` | `false` | platform (connector) |
| Platform project status | `completed`; nested project state `ready` | platform (connector) |
| `created_at` | `2026-05-08T21:13:28.995Z` | platform (connector) |
| Pre-provenance-update `latest_commit_sha` | `7d08bfdef83c11e7ea8c10ef4ed2e16b3cb68c13` | platform (connector) |

**Corrections of implication (not of fact):**

- The row above in the original table stating project visibility / publish status was `not-yet-established` from the working tree remains accurate *as a repository-observation statement* ("not observable from the working tree").
- It must no longer be read as "not established anywhere". Visibility (`private`), publish state (`is_published: false`) and platform status (`completed` / `ready`) are now directly observed at the platform boundary.

**Provenance of this reconciliation operation itself:**

| Identifier | Value |
| --- | --- |
| Reconciliation Lovable message ID | `umsg_01m0yya268era9qc5rmzv4y2bn` |
| Reconciliation edit ID | `edt-7db970f7-8841-4a3b-b6c6-0b6378671c9c` |
| Resulting provenance-docs commit SHA | `b8c7f74878187d685aa0ece9aed4b469f5bbbb8c` |

These identifiers evidence **the documentation state transition only** — that provenance documentation changed at this point. They do not establish the historical origin of Atlas or of any feature. No older message/edit IDs are cited; none were observed.

**Name reconciliation:** the platform-internal name `onsite-hero-app` is now observed at the platform boundary; earlier it was observed only as registry data in `src/modules/software/registry.ts` and `src/modules/software/causality.ts`. Both observations stand; they are different boundary kinds.
