# Implementing the doctrines — Slice 1: Incubation, Slice 2: Heartbeat

## What the research found

There are 19 doctrine articles plus one protocol in memory. Most are declarative only. Two of them are the ones you named, and they sit at opposite ends of the maturity scale:

**Incubation Protocol v1.0** (`mem/protocols/incubation.md`) is *governance* — when to build and when to wait. It is currently unenforced. The only code carrying the word "incubation" is `src/atlas/incubation.ts`, which is a different thing: an eight-rung ladder for *hub candidates* (observation → recording → modelling → challenge → stewardship), rendered by `IncubationWorkflowCard` on `/more/hubs/genesis`. The protocol's own trigger conditions, permitted/forbidden actions and exit criteria exist nowhere in code, so nothing checks them before a build.

**Heartbeat** is implemented, but only for one registry. `src/modules/devices/lib/freshness.ts` derives a five-rung liveness ladder (`live · idle · stale · silent · never_seen`) plus a trust standing, and `liveness-transitions.ts` turns ladder changes into deduped `system_events`. `src/modules/cosmos/health.ts` and the Cosmos telemetry read a similar notion separately. The Kernel (§10 Observability) and C17 Recursive Auditability both say *every* body publishes liveness, not just devices. So the doctrine is implemented at one level and asserted at all levels.

Neither gap needs new storage.

## Slice 1 — Incubation as an enforceable posture

Goal: the protocol stops being a document Lovable is asked to remember and becomes a check that runs before work.

1. **Posture evaluator** — a pure module `src/modules/incubation/` (same shape as `src/modules/constitution` and `identity-coherence`: pure functions, no I/O, no storage, no autonomous action). It answers one question: *given the current declared state, is Atlas in Incubation or Operations, and which triggers fired?*
   - encodes the six trigger conditions, the permitted verbs (rename · merge · split · remove · challenge · observe) and the forbidden verbs (new feature · module · table · route · registry)
   - `evaluateProposedWork({ kind, touches })` returns `{ posture, allowed, firedTriggers, requiredOverride, reason }`
   - fails closed: unknown work kinds are treated as building, not compression
2. **Declared state, not inferred state** — the phase and the active triggers live in one reviewable declaration file (`src/modules/incubation/state.ts`), edited deliberately, the same way doctrine articles are. No table, no runtime mutation.
3. **Exit criteria as a checklist** — the five exit criteria become explicit booleans with evidence strings, so "we are ready for Operations" is a visible claim with reasons rather than a mood.
4. **Naming fix** — `src/atlas/incubation.ts` is renamed in-place concept-wise to the *candidate ladder* it actually is (`candidate-ladder.ts`, exports unchanged in behaviour), so "incubation" means the protocol and only the protocol. Rename/merge is itself a permitted incubation action.
5. **Surface** — the posture and fired triggers render on the Steward domain console as a single card: current phase, what is permitted right now, what is blocked, and the exit checklist. Read-only.

## Slice 2 — Heartbeat at every level

Goal: generalise the device liveness ladder into the universal one C17 and the Kernel already assume, without duplicating the device implementation.

1. **Extract, don't copy** — lift the ladder maths out of `devices/lib/freshness.ts` into a level-agnostic `src/modules/auditability/lib/heartbeat.ts` that takes `{ lastObservedAt, expectedIntervalSeconds, now }` and returns the same five rungs. Devices then import it, so there is one ladder, not two.
2. **Last-observation source** — the "pulse" of any body is the most recent `system_events` row for its `(cell_kind, cell_id)`. That read already exists in the auditability contract; heartbeat becomes a derived field on the `AuditableBody`, not a new fetch and not a new table.
3. **Unobserved stays unobserved** — a body with no events returns `never_seen`, never a fabricated "healthy". This is the C17 rule and the representation-envelope rule from C16.
4. **Expected interval per level** — declared in the registry manifest per registry kind (an event registry pulses far faster than a steward identity). Bodies with no declared interval report liveness as unobserved rather than guessing.
5. **Transitions emit events** — reuse the existing deduped `planLivenessTransitions` pattern so a registry going silent produces a `system.liveness_changed` event exactly the way a device already does.
6. **Visual** — heartbeat drives the existing luminosity of `SpiralCore` and the Cosmos node glow, so brightness across the whole map means one measured thing everywhere.

## Order and posture

Slice 1 first, because it decides whether Slice 2 is even permitted. Slice 2 is extraction and generalisation of code that already exists — permitted under the protocol as merge/generalise rather than new-feature work. Everything after that (C13 Ecology, C14 Representation, C15 Genesis deepening, C17 ratification) waits for your call.

## Technical notes

- No migrations in either slice. Both compose `system_events`, `entity_relationships`, `registry_provenance` and `REGISTRY_MANIFEST`.
- Both new/extracted modules are pure and side-effect free, testable with vitest alongside the existing 33 device/constitution invariant tests.
- The device console keeps its current behaviour exactly; tests in `src/modules/devices/__tests__/freshness.test.ts` must stay green after the extraction, which is the proof the generalisation lost nothing.
- No hardcoded colours; heartbeat luminosity uses the existing Cosmos token ladder.
