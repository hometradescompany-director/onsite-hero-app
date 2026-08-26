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
