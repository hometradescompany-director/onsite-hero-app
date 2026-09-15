# Deferred seed coverage snapshot — 2026-09-15

Regenerated after reconciling the canonical seed projection against repository
implementation and the original Google Cloud incubation directive.

## Summary

- Register entries: **17**
- Derived guarded literals: **17**
- Coverage findings: **2**
- `GUARD_LITERAL_NOT_IN_REGISTER`: **0**
- `REGISTER_SEED_NOT_GUARDED`: **0**
- `DIVERGENCE_WITHOUT_RECEIPT`: **2**

## Guarded identities

The derived guard includes aliases owned by presently `deferred` or
`unresolved_but_guarded` records, including:

- Threshold Guardian
- Ethical Review Panel
- Traffic Hub live control
- Diamond runtime expansion
- Wearable HUD AR embodiment
- Atlas Knowledge Contract
- Deferred Atlas scope
- Mythic Senate
- Skill Garden
- North Star
- Saint Nick Protocol
- Mythic Registry
- Conversation-as-Graph
- Google Cloud bounded seed incubation

`diamond` and `diamond-bounded-interface` remain intentionally unguarded because
the bounded Diamond interface is established. Council/v0 and the rendered
wearable HUD remain established and unguarded at their recorded ceilings.

## Recovered omissions

The August Google Cloud incubation directive explicitly named North Star, Saint
Nick Protocol and Mythic Registry, and recorded Conversation-as-Graph as
incubating. Those identities were missing from the canonical seed projection.
They are now represented without reconstructing unresolved definitions or
promoting implementation by inference.

- **North Star** — definition unresolved; guarded, no runtime.
- **Mythic Registry** — integration shape exists, authoritative registry does not;
  guarded, no runtime.
- **Conversation-as-Graph** — explicit incubation candidate; guarded, no runtime.
- **Saint Nick Protocol** — implementation now exists, while its own doctrine
  remains candidate and no promotion receipt was found; guarded and divergent.

## Visible divergences

Three seed records now visibly disagree with observed code:

1. `seed.google-cloud-incubation` — Cloud implementation exists while execution
   authority remains deferred. `TRANS-GCP-INCUBATION-2026-08-18` is the explicit
   receipt preserving the execution and spending gates, so this is **not** a
   coverage finding.
2. `seed.atlas-knowledge-contract` — `atlas-knowledge/v1`, the knowledge module
   and its bounded route exist, but no seed transition receipt was found. This
   produces `DIVERGENCE_WITHOUT_RECEIPT`.
3. `seed.saint-nick-protocol` — the pure-function Saint Nick module exists while
   doctrine remains candidate/deferred and no transition receipt was found. This
   produces `DIVERGENCE_WITHOUT_RECEIPT`.

The findings are intentional. They are the register refusing to turn code
presence into authority.

## Skill Garden / Skills Foundry

Skills Foundry now performs the procedure-harvesting, validation, versioning,
testing and export work described by the historical Skill Garden seed. This is
recorded as evidence of functional overlap only. The register does **not** infer
that Skills Foundry is the same identity, an authorised successor, or a
promotion of Skill Garden. That lineage requires an explicit human decision.

## Interpretation

Coverage is now less cosmetically tidy and more truthful. Zero guard mismatches
means the fail-closed boundary follows the register. The two divergence findings
are outstanding reconciliation decisions, not test failures to erase.
