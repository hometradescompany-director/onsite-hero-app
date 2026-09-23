# Model Commons / Rivendell — implementation receipt, 2026-09-17

Decision actor: Jarrod Cobb. Continuing steward: Endless Technologies.

## Purpose

Atlas already had Council/v0: a bounded advisory table with named seats and one evidenced callable transport. This pass adds a **home/address layer** for those identities and a **road layer** for the wider present-day model/API ecosystem without creating another council, senate, router, authority system or truth store.

Working metaphor: **Rivendell**. Canonical residence implementation name: **Model Commons**. Canonical road contract: **ModelAdapterManifest/v0**.

The architecture separates:

`provider/API -> adapter -> offering -> optional residence -> optional Council seat`

No arrow in that chain is an authority grant, promotion, trust decision or routing preference.

## Current residents

| Resident | Residence class | Runtime standing |
|---|---|---|
| Gemini | council-tier | Existing evidenced Lovable AI Gateway transport; live only when configuration is present. |
| Sol | council-tier | Named identity, provider/model/transport unresolved. |
| Astra | council-tier | Named identity, provider/model/transport unresolved. |
| Sam | council-tier | Named Lovable agent identity, distinct from Lovable platform and gateway; provider/model/transport unresolved. |
| Codex | specialist | Contributor identity, no Atlas invocation transport. |
| Copilot | specialist | GitHub-side coding-agent identity, no Atlas invocation transport. |
| Luna | unclassified | Named seat, role open. |
| Terra | unclassified | Named seat, role open. |
| Victor | unclassified | Named seat, role open. |
| Lovable Platform | platform | Build-agent/platform identity, separate from Sam and the AI Gateway; no Atlas build-agent transport. |

Residence class is descriptive topology only. It is not a priority, capability rank, permissions lattice or routing preference.

## Sam naming continuity

The steward explicitly declared **Sam** as the name of the Lovable agent identity encountered in practice. Atlas records that naming continuity as a distinct seat. It does **not** infer that Sam is the Lovable AI Gateway, the Lovable platform as a whole, an OpenAI identity, or any particular underlying model.

The name is preserved; the technical binding remains typed-absent until evidence exists.

## Road network for the current ecosystem

The Commons is deliberately not a flat list of every public model, wrapper, agent or endpoint. The long tail belongs in adapter and offering manifests. Thousands of offerings can be described without changing the Council seat union.

`ModelAdapterManifest/v0` separates:

- provider adapters, which name protocol, endpoint, required configuration names, standing and evidence;
- offerings, which name provider model/agent ids, kind, capabilities, standing and evidence;
- roads, which connect an offering toward Atlas with ingress/egress semantic envelopes and an optional Council seat.

The first normalized road is the already-evidenced Gemini path through the Lovable AI Gateway. No additional external provider is declared live merely because it exists publicly.

Unknown ecosystem entries enter as `unverified` until evidence changes their standing. Popularity is not evidence.

## Failure model and constraining arrays

The road layer explicitly enumerates the places a connection can fail:

`discovery | binding | configuration | authentication | transport | protocol | rate-limit | provider | timeout | capability | semantic | authority | provenance | budget | unknown`

Every stage has one declared failure surface with a fail-closed flag, default severity and default disposition. The validator rejects missing or duplicate failure surfaces.

Failure receipts preserve the road/adapter/offering reference, stage, severity, disposition, timestamp, observation, evidence, retryability and predecessor failure. A comparison helper may describe a later receipt as `better`, `same` or `worse` by containment severity, but it never deletes or rewrites the earlier receipt.

This is **failure learning substrate**, not an autonomous self-modification claim. Later analysis may learn from the preserved sequence; the road layer itself only records and compares it.

## Preview / Kyūbi-compatible manifestation boundary

`ModelRoadPreview/v0` can manifest the road Atlas would use: provider, offering, endpoint, protocol, semantic envelopes, configuration **names**, evidence and static admission standing.

A preview is structurally non-executing:

- `executionOccurred: false`
- `authorityGranted: false`
- `runtimeHandoffAllowed: false`

This applies the same architectural principle as the separately proposed Kyūbi no Cutscene manifestation work without importing that draft as a runtime dependency. The preview shows the door and its hinges; it does not walk through it.

## Admission and Broken Arrow-style landing guard

Static road admission has four states:

`inspect-only | eligible-for-test | blocked | quarantined`

A containment-class failure quarantines the road. A blocked-class failure blocks it. Retired components block it. Unknown protocol/semantic envelope, non-observed standing or missing evidence keep it inspect-only.

Even `eligible-for-test` is **not runtime permission**.

The runtime handoff guard separately requires all three facts to be explicit:

1. authority = `allowed`
2. provenance = `known`
3. source safety = `safe`

`unknown`, `missing`, `unsafe` or `denied` fail closed. The guard only returns an admission decision; this module still contains no execution mechanism.

## Why the old Bunnings-style failure now has a place to land

An integration attempted before the underlying infrastructure exists is no longer one undifferentiated failure. Depending on the actual evidence, it can remain discovery-only or fail at binding, capability, protocol, authentication, provenance or another declared stage. The important change is not predicting the missing API correctly; it is preserving exactly what was and was not known at the time.

## Invariants

1. Identity is separate from provider, adapter, offering, model and transport.
2. Residence grants no authority.
3. Residence class grants no routing preference or capability rank.
4. No vendor/model binding is guessed from a name.
5. Unknown bindings remain typed absence.
6. Offerings do not need a named residence or Council seat.
7. Observed road claims require evidence; secret values never enter the manifest.
8. Preview never executes or grants authority.
9. Unknown authority, provenance or source safety fails closed at runtime handoff.
10. Failure histories remain append-like receipts rather than being overwritten by a later success.
11. Council/v0 remains advisory.
12. Atlas remains the federation host; Model Commons and model roads are projections over that architecture, not another truth store.

## Walk-away lock

A dedicated **Model Commons guard** workflow installs from the Bun lockfile and gates the affected surface through:

1. focused Council / Model Commons / model-road tests;
2. strict TypeScript typecheck;
3. production build.

The feature should not be merged on the strength of architecture prose alone. The gate must return green on the pull-request head.
