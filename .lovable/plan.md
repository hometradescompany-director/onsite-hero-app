# Genome Garden

## Goal

Turn the existing Genome Lab into an inviting, interactive garden for exploring how a simulated form takes shape. Keep the current replay engine and its five scenarios unchanged. This is a visual upgrade inside Atlas, not a new identity system or an intake project.

## Confirmed starting point

- This project's current HEAD matches Hero main at `162a6d77d1e9c41155133e21704d9be1656307dc`; canonical Atlas main was separately checked at `bd4ad62ac2f528ee04369e95529a9d7a7ea28db0` earlier in this conversation. Recheck both before implementation.
- `GenomeLabPanel` is mounted in the Genome lab tab at `/atlas/holons`.
- It already has five synthetic scenarios, forward/back/reset controls, snapshot details, naming comparisons and the Ichinen Sanzen reading.
- The deterministic engine supplies orientations, focus, encounters, typed relationships, names, return records and event ancestry. It does not supply a horticultural maturity ladder.
- Cosmos already has SVG-based pan, wheel zoom and two-pointer pinch patterns to consult without changing Cosmos.
- Existing genome tests cover the engine and interpretive projection. This turn has inspected them by path, not run them.

## Visual direction

**A dark botanical observatory:** a quiet, spacious field with luminous seed forms, curved relationship traces and a clear chronological trail. Use Atlas's existing background, surface, primary, success, info, border and typography tokens; Inter throughout. Beauty comes from composition, light and movement, not new illustrations or a heavy 3D engine.

- Heading: **Genome Garden**. Keep “Genome lab” as a small context label so the existing destination remains recognizable.
- Compact standing strip: **Synthetic scenarios · Read-only replay · Local session**.
- A large garden occupies the main area, with scenario choices above and replay controls immediately below.
- On desktop, a readable inspector sits beside the garden. On phones, it sits below it without hiding the controls.
- A selected form gets an obvious outline and a matching inspector heading; color is never the only signal.

## What the garden represents

Use only the current scenario's snapshot:

- Seed/origin: the existing genome identity and field.
- Possibility buds: Attend, Make and Rest from the scenario's declared field, with focus visibly distinguished.
- Orientation traces: inherited attractors, with source references inspectable.
- Encounter forms: the references actually present in that snapshot; no invented companions or extra population.
- Relationship arcs: preserve the stored relationship type and standing.
- Name petals: show proposed, held, accepted, revised and other dispositions as recorded—not as a promotion score.
- Return: a visibly returning trace with its cause and inheritance, not death or a claim of subsequent rebirth. Do not alter the engine's current transition behavior.

Garden geometry is an illustration of these records, not a biological equivalence or measured growth. Do not turn replay steps into Spark/Seed/Sapling ranks, map the 183-rung concept onto event counts, or treat the 187 occupational templates or 3,000 interpretive coordinates as a garden population.

### Nebula imagery

Jarrod describes ten projects connected through DNS in a concentric nebula and draws a symbolic parallel with the ten kings of Atlantis. Use concentric light, translucent layers and nested context as visual inspiration. The ten-project DNS topology is user-reported, not verified by this Garden review; do not render ten live project nodes or claim their connections work. The literary parallel does not introduce king ranks, a privileged center or authority by position. Keep the Garden's actual forms tied to the selected scenario, while allowing its atmosphere to evoke the wider nebula.

## Interaction

1. Choose one of the existing five scenarios; reset to its seed as today.
2. Step forward/back, reset, or choose a recorded moment from the chronological trail. All controls select an existing snapshot; none create an event.
3. Tap/click a form or relationship to inspect its exact reference, standing and relevant event.
4. Pan on the garden background; wheel/trackpad or two-finger pinch zooms around the pointer/fingers. Include zoom in/out and Fit garden buttons.
5. Preserve camera position while stepping through one scenario. Fit intentionally when changing scenarios or pressing Fit garden.
6. Provide a keyboard-operable record list as an equivalent to selecting garden forms. A pan must not activate a form accidentally.
7. Short transitions between recorded states are optional visual effects, disabled for reduced motion. No autoplay, idle animation loop or automatic replay.

## Preserve and clarify

- Keep all existing snapshot details, before/after naming comparison, return record and source references accessible in the inspector or expandable sections.
- Keep the Ichinen Sanzen reading as an optional interpretive lens. Display its existing factor/realm emphasis; do not assign worlds, score worth, or render 3,000 tiny unreadable objects.
- Label the current digest a **non-cryptographic replay fingerprint**, not a Witness SHA-256 attestation. No digest migration in this visual slice.
- Keep simulation limits local to this lab. They do not establish permanent limits on Atlas's independently authorized stewards.
- Keep Talk to Alice, other Holons tabs, access checks, neighboring routes and CRM behavior unchanged.

## Architecture boundary

- **Owns:** transient selection and camera state only; no canonical records.
- **Knows:** the existing authorized lab's scenario runs and selected snapshot.
- **Emits:** no spine events, external requests or messages.
- **Relationships:** renders existing references; creates none.

## Technical details

- Keep work in `src/components/holon-genome/`; retain `GenomeLabPanel` as the mounted entry. Add small presentation helpers for garden layout, SVG scene and inspector as needed.
- Derive stable visual IDs and deterministic positions from existing record IDs; do not introduce a second graph store or mutate snapshots.
- Consult Cosmos gesture math, but do not refactor or change Cosmos, introduce a new top-level module, or add dependencies.
- Use magnitude-based wheel zoom with a native non-passive listener; handle two-pointer pinch and tap/drag separation. Camera helpers stay local and independently testable.
- Keep the current `/atlas/holons` destination and access boundaries. Updating its Genome tab label does not broaden who can open it.
- No new tables, migrations, server functions, credentials or external assets.

## Implementation order

1. Recheck repository heads and read current access/design constraints; stop if unrelated local changes overlap this work.
2. Add the deterministic visual adapter and narrow tests for stable identity, snapshot preservation, recorded relationship rendering and camera anchor math.
3. Replace the lab's presentation with the Garden, inspector and manual replay trail; retain its existing information and controls.
4. Check focused genome and presentation tests with bounded workers, then read the platform's fresh typecheck result. Avoid a full-suite or high-memory build unless a specific failure requires it.
5. Browser-check desktop and phone layouts: scenario changes, manual replay, selection, keyboard access, background pan, wheel zoom, pointer pinch and Fit garden. Also check Alice entry and other Holons tabs remain present.
6. Report verified interactions and remaining gaps. Browser-emulated touch is not proof on a physical phone. Keep the result in preview; publishing is separate approval.

## Acceptance

- Every visible form and arc corresponds to data in the selected synthetic snapshot.
- Same scenario and step retain the engine's original values and fingerprints.
- Selection is immediate; drag does not select, pinch does not zoom the whole page, and controls remain reachable on a narrow phone.
- An accessible record list provides the same inspection as the visual garden.
- No maturity promotion, new authority, agent activity, storage or paid call occurs.
- Existing Holons access, Alice entry and adjacent tabs remain unchanged.

## Out of scope

Archive intake stays paused. No Mythic Halls implementation, new lifecycle rules, fusion/fission engine, population generation, AI models, 3D runtime, infrastructure or deployment. Any need for these stops this slice rather than silently expanding it.
