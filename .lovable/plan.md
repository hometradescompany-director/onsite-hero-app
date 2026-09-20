# Rebuild the Atlas public landing as an interactive systems chamber

## Scope
- Replace only the public homepage presentation while preserving authentication-aware entry behavior, all existing deep links, metadata, products, and operational routes.
- Isolate the experience under a new homepage module so parallel Atlas work remains conflict-resistant.
- Keep Atlas’s constitutional boundary explicit: the scene visualizes real capabilities and routes; it does not create authority, telemetry, or product truth.

## Experience
- Build a full-bleed procedural WebGL chamber: graphite architectural floor and walls, a central metallic Atlas core, concentric continuity/provenance rings, bounded module pylons, animated conduits, restrained cyan/white illumination, and subtle security geometry.
- The first frame presents the chamber immediately with concise Atlas positioning and authentication-aware entry controls layered as accessible HTML.
- Selecting the core or a module persists focus, eases the camera toward it, highlights only its connected paths, and opens a readable information panel with a real destination.
- Provide bounded orbit/pan/zoom on pointer and touch, keyboard-selectable module controls, an explicit reset/whole-system control, and a trace mode communicated through visible conduit emphasis.

## Grounded modules
Use only destinations verified in the current project:
- Continuity / context → Atlas home or public projection tree, depending on access.
- Topology / relationships → Atlas map or public projection tree.
- Provenance / evidence → Software provenance surface behind the existing sign-in boundary.
- Security / Diamond → existing Diamond console route behind the existing sign-in boundary.
- Integrations / data → Software Hub.
- Observability → existing software observations surface behind the existing sign-in boundary.

The panel will state when sign-in is required; no fake live status, metrics, or instrumentation will be shown.

## Resilience and accessibility
- Keep semantic headline, concise product explanation, primary navigation, product launch links, principles, and footer as HTML around/below the chamber.
- Load the 3D runtime only in the browser while retaining server-rendered public content and metadata.
- Add a CSS/DOM topology fallback for WebGL failure and reduced-capability devices.
- Respect `prefers-reduced-motion`: stop ambient rotation/pulses and use immediate camera transitions while keeping selection functional.
- Use visible focus states, named controls, keyboard navigation, readable contrast, and touch-sized targets.

## Technical implementation
- Add React Three Fiber, Three.js, Drei, and Three.js types at React 19-compatible versions.
- Add bounded files under `src/components/atlas-public/` for scene data, client loader, chamber scene, controls, information overlay, and fallback.
- Keep `src/routes/index.tsx` as the public route and composition point; do not alter backend, auth, registries, contracts, migrations, or other routes.
- Use procedural geometry and local lightformers only—no external runtime assets, generated hero image, star field, or CDN environment.
- Keep the scene within mobile-web budgets: capped pixel ratio, restrained shadows, low-poly geometry, no heavy post-processing, and limited draw calls.

## Verification
- Run focused TypeScript checks and relevant public-entry tests.
- Browser-check desktop, tablet, and mobile: first frame, node selection, trace highlighting, camera reset, links, keyboard operation, touch drag, reduced motion, fallback, console, and network errors.
- Verify the scene is visibly lit and nonblank with screenshots before completion.
- Do not publish or push.
