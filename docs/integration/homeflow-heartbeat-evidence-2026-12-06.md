# Bounded HomeFlow Heartbeat evidence correction — 6 December 2026

## Authority and evidence

Atlas-only source correction authorized by Jarrod Cobb. No HomeFlow edits, provider writes, database writes, deployment or publication. PR 278 was inspected read-only via the connected GitHub API (HTTP 200); its same-observation projection approach was reused, not merged or otherwise altered.

The current GitHub repository and Lovable `get_project` facts are provider responses supplied by Jarrod in this request, not fresh independent provider probes by this agent. Repository identity remains `repo.homeflow`: GitHub, `hometradescompany-director/homeflow`, ID 1362078936, URL https://github.com/hometradescompany-director/homeflow, default branch main. Existing declarations and relationships are reused. September GitHub/Lovable snapshots and the failed search remain historical.

Lovable attests `is_published=true`, `publish_audience=public`, workspace status `ready`, editor head `43be1b9d22c87e9442925352340764260b17f7f1`. Public publication, workspace/editor head, production release version, and runtime health are distinct facts. No production version is inferred. Runtime health was not probed.

## Actual screenshot-path trace

`src/routes/atlas.index.tsx` mounts `AtlasAttentionQueue` for both spatial and operational views. `src/atlas/home/live.ts` reprojects `buildAtlasHome()`; `src/atlas/home/model.ts` statically reads `PRODUCTS.health`. Previously its generic `evidenceGapFor()` unconditionally treated HomeFlow's historical `provenance-confidence: strained` as missing repository provider/URL and `deployment: unknown` as missing environment/version/status, regardless of existing observations.

`registry.ts` now projects observed repository fields from the existing `HOMEFLOW_GITHUB_OBSERVATION`, as PR 278 does. The static Heartbeat rule reconciles only HomeFlow's stale repository-evidence reading against those fields; historical product health is retained. Its deployment card uses the existing evidence-intake release-version specification and dated publication facts, not a preview or assumed deployment. Other products' alerts are not suppressed.

The existing evidence action still opens `/more/software/evidence`. Its deployment draft requests only production release version and the release-specific witness supporting that field, with no environment/status/URL requests and no historical-preview or editor-head defaults. Draft completion is never canonical promotion.

## Exact outstanding evidence

One Heartbeat evidence field remains: a production release version supported by a release-specific witness linking that tag/commit/version to HomeFlow's public production publication. A preview URL, `latest_commit_sha`, workspace readiness or runtime health alone cannot satisfy it. Runtime health stays separately unknown, not an additional requested field on this card.

## Verification

- `bun run test -- src/atlas/home/__tests__ src/modules/software/__tests__ --maxWorkers=2`: 34 files, 348 tests passed; zero failures/skips. Includes same-repository/no-duplicate, publication/editor/release/health separation, historical snapshot, minimal release draft, and unrelated alert preservation regressions.
- Signed-in Chromium preview, 1280×1800: spatial and operational attention queues each show `Evidence needed · 1`, no unresolved repository card, and a release-version-only card.
- Clicked the actual evidence action; verified empty release-version/witness fields and absence of environment, status and deployed-URL fields. No browser page errors.
- Browser script: `/tmp/browser/homeflow-heartbeat/check.py`; successful output: `/tmp/browser/homeflow-heartbeat/out.txt`; screenshots inspected: `spatial-card.png`, `operational-card.png`, `release-intake.png` in that folder. Temporary sandbox evidence, not bundled assets.
- An initial browser assertion expected `aria-current=true`; TanStack's actual Link renders `aria-current=page`. Corrected that test expectation. A subsequent check attempted before edits reached the server showed Loading; the final separate check after the source update passed. No application navigation change or retry loop.
- Platform build check: build OK after final app changes. `git diff --check` passed.

No CI run, publication, rollout, HomeFlow edit, or change to unrelated outstanding tasks.
