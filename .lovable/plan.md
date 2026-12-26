# Atlas overview behind a server-side staff check

## Goal

Close the remaining critical issue "Anyone can read the restricted Atlas overview" (`lov_finding_144ba369eb19788f`) and nothing else. No other finding is fixed, ignored or re-rated.

## What is true today (confirmed by reading the code)

- `src/routes/atlas.tsx` decides who may enter Atlas from sign-in state held in the browser only.
- `src/routes/atlas.index.tsx` calls `useLiveAtlasHome()` (`src/atlas/home/live.ts`), which runs `buildAtlasHome()` (`src/atlas/home/model.ts`) in the browser.
- `model.ts` holds its own list of buildings with source paths and reads four declared lists: industry hubs, consoles, registries and the software registry.
- `AtlasHomeViews.tsx` and `AtlasSpatialStage.tsx` import helper values from `model.ts`, so the whole builder ships to every visitor.
- Researchers are deliberately allowed on Atlas Home (`RESEARCHER_ATLAS_SUBTREES` includes `/atlas`).
- A working pattern already exists: `src/atlas/subsystem-map.functions.ts` (sign-in required, explicit `is_staff` check, declarations loaded inside the handler).

## Steps

1. Split `src/atlas/home/model.ts`
   - New `src/atlas/home/projection.ts`: the types, `STANDING_LABEL`, `spatialRings`, `operationalSignals`, the attention helpers and `applyObservations`. It imports no declared list.
   - `model.ts` keeps `buildAtlasHome()` and the building list, and re-exports the projection so existing tests keep working. `buildAtlasHome()` returns the declared model only; live observations are applied by the caller.

2. New `src/atlas/home/home.functions.ts` — `getAtlasHome`
   - Requires sign-in, then an explicit, error-free check: staff, or researcher (unchanged access). An error or any other result refuses.
   - Loads `model.ts` inside the handler and returns the declared model as plain data.

3. `src/atlas/home/live.ts`
   - Fetch the declared model through `getAtlasHome` with the existing Atlas query client (no hidden-tab interval reads).
   - Keep the live observation channel in the browser: on each observation, focus or visible tick, re-apply observations to the fetched model. The fingerprint and "changed" behaviour stay as they are.
   - Return loading and refused states.

4. `src/routes/atlas.index.tsx` and the two view components
   - Import only from `projection.ts`.
   - Show a short loading state, and a plain "You don't have access to the Atlas overview" message when the server refuses. No visual redesign.

5. Tests
   - Update `live.test.ts` and `atlas-home*.test.ts` for the split (declared model plus applied observations gives the same result as before).
   - New boundary test: no file under `src/routes` or `src/components` imports `@/atlas/home/model`, and `projection.ts` imports none of the declared lists.
   - New test for the access rule: signed out refused, customer refused, role-check error refused, staff allowed, researcher allowed.

6. Verify and close
   - Build, the Atlas Home tests, and a browser check: signed out sees no overview data in the page or its network responses; the signed-in view cannot be browser-checked by me without your account.
   - Search the built browser files for a building source path from `model.ts` to confirm the builder no longer ships.
   - Mark only this finding fixed, then commit. No publish unless you ask.

## Limit you should know before approving

The four declared lists are also read in the browser by other screens: Search everything, the hub switcher, More, and Software Hub, which is open to the public by design. This plan removes the assembled overview and its building list from the browser, which is what the finding describes. It does not remove those source lists from the browser; doing that means moving navigation and Software Hub to the server across roughly 60 files. If the next scan still flags the lists themselves, that is a separate, larger decision.

## Technical details

- Researcher check: `has_role(_user_id, 'researcher')` alongside `is_staff`, both through the caller's own client; no privileged client.
- The server function is called directly in the query function with the session bearer token, following the subsystem map route.
- No database change, no new table, event or registry; no change to `atlas.tsx` navigation rules.

## Optional ideas

- Restrict the overview to staff only, removing researcher access.
- Plan the larger move of the declared lists to the server.
