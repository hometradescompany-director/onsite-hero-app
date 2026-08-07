# Hub Expansion — Priority-Ranked Build Order

**Status: DEFERRED (2026-08-07).** This plan is recorded for future work but is out of scope for the current milestone. Atlas is currently limited to the lightweight orchestration layer — identity, navigation, permissions, events, evidence, and interoperability as services for Home Flow. The Atlas and Home Flow repositories remain separate and unmerged.

Atlas already carries four declared hubs (HTC, Ecology, Healthcare, Property Stewardship) on one substrate, plus Genesis (hub discovery) and the incubation ladder. This plan does not invent a parallel hub system — it extends the existing `IndustryHub` manifest and adds the missing piece: a **derived priority ranking** so hub order is reasoned, not asserted.

## The prioritisation rule

Every candidate hub is scored on five axes (0–5 each), and the score decides build order:

1. **Proof velocity** — how quickly a real adopter (trade, warehouse, lab, faculty) can be put in front of it.
2. **Evidence availability** — does operational data already exist and is it reachable without a procurement cycle.
3. **Substrate pressure** — what assumption in the Atlas core it fractures. A hub that proves nothing new is a skin, not a hub.
4. **Distinctness** — distance from hubs already declared. Overlap means extend, not create.
5. **Entry cost** — regulatory, safety and confidentiality drag (inverted: lower drag scores higher).

Two structural corrections this ranking forces:

- **Oncology is not ten hubs.** It is a care-pathway projection inside the existing Healthcare hub — same spine (Patient → Encounter → Observation → Decision → Intervention → Outcome), different protocol set and lexicon. Splitting it would duplicate spine responsibility.
- **Marine biology is a branch of Ecology, not a sibling of it.** It gets its own registries where the pressure genuinely differs (survey transects, vessel-bound observation, tidal/seasonal windows, permit regimes), but hangs off the Ecology spine.

## Ranked build order

**Tier A — build now (highest proof velocity, adjacent to existing competence)**

| Hub | Pressure axis it applies |
|---|---|
| Trades & Mechanical Maintenance (electrical, mechanical, plant, fleet) | Asset-centred rather than property-centred work; recurring service intervals; competency-gated tasks and licensing |
| Warehouse & Logistics Operations | High-frequency machine-generated events; quantity as a live state rather than a document line; location as a moving primitive |
| Manufacturing & Production | Process as first-class identity (batch, run, yield); traceability from input lot to output unit; irreversible transformation |

**Tier B — next (proves breadth: scholastic and conservation credibility)**

| Hub | Pressure axis |
|---|---|
| Marine & Coastal Conservation (branch of Ecology) | Observation under permit and weather; sampling as evidence with provenance; multi-organisation stewardship of one commons |
| Research & Laboratory R&D | Hypothesis, protocol, experiment, replication — reasoning as a stored, attributable first-class object |
| Education & Competency (apprenticeship, faculty) | Competency over time served; knowledge transmission across generations; assessment as event, not attendance |

**Tier C — declared, not built (backlog with stated evidence)**

Energy & Utilities Networks · Agriculture & Land Management · Civil & Municipal Infrastructure · Emergency Response & Incident Command.

These get manifest stubs only, so Genesis can reason about them without any of them consuming build effort.

## What gets built

1. `src/atlas/hub-priority.ts` — the scoring model above, pure and derived at call time. Candidates, axes, weights, and a `rankedHubs()` function. No hardcoded rank order.
2. Three new Tier A hub declarations under `src/atlas/industries/` following the exact `IndustryHub` contract already used by Healthcare (spine, registries with `pressure` statements, consoles answering the three Mission Control questions, lexicon, governance stressors). Declarative only — no tables, no permissions, no events.
3. Tier B hubs declared with reduced depth (spine + registries, consoles deferred), Tier C as candidate stubs.
4. Marine & Coastal added as a projection inside `ecology.ts`, not a new file.
5. Oncology added as a care-pathway projection inside `healthcare.ts`.
6. `manifest.ts` updated; `sharedRegistryKinds()` will now surface genuinely universal kinds (place, asset, observation, competency, evidence) — these become the extraction candidates for the next architecture pass.
7. New console at `/more/hubs/priority` rendering the ranking with each hub's axis scores and the reasoning, in the existing Mission Control visual language.

## Notes

- Nothing here creates database tables. Hubs stay at `declared` status until an adopter supplies real events; that is what the incubation ladder is for.
- No new pillar is introduced. Every hub projects the same five-pillar spine.
- If a Tier A hub's registries turn out to be Trades-with-different-nouns, that is a finding to report, not a hub to ship.
