# GitHub ↔ Lovable reconciliation dry-run — 2026-10-13

Read-only. No file adopted, no GitHub write, no publish, no database change.

## Pinned heads

| Surface | Commit | Blobs |
| --- | --- | ---: |
| GitHub `hometradescompany-director/atlas` main | `a4148a43ddb92d2e8cb181d212f75a7ff8c24b2a` (PR #189 merge, 2026-10-12 13:04 UTC) | 1,664 |
| Lovable HEAD | `d93cbd7cd78b87efe4f069c52671a5e42d1e2702` (2026-10-08) | 1,707 |

Compare endpoint: 404 — no shared Git ancestry (typed, unchanged). Drift measured by blob hash.
Excluded: open draft PR #193 (not on main).

## Counts

- Identical: 1,591
- GitHub-only: 21
- Lovable-only: 64 (Codex slice, codex migrations, fixtures, CropZero, receipts — kept)
- Differing: 52 → 5 GitHub superset, 14 Lovable superset, 33 line-level conflicts

## Proposed resolution

**Adopt from GitHub (additive):** 18 of 21 GitHub-only files — cosmos substrate / event-matter / world-shell-state (+tests), motion field (+test), AtlasWorldLauncher, CosmicSubstrate, runtime-discovery (+test), cohesion-scripts types, four docs (single-runtime cosmic entry, spiral reconciliation, developmental-dignity patch, corpus-runtime convergence), `Commercialized Platforms in Development/README.md`.
**Do not adopt:** `.lovable/plan.md` (standing rule), `playwright-report/index.html` (generated artefact).

**Adopt GitHub superset (5):** `README.md`, `.github/workflows/full-suite-certification.yml`, `src/server.ts`, `src/lib/cosmos-orbit-events.server.ts`, forge-media-handoff contract test.

**Keep Lovable superset (14):** gateway capability, events route, federation declarations, campaign-identities route, tenancy import, roadmap, types/routeTree (generated), etc.

**Hand-merge conflicts (33), in slices:**
1. Diamond: `executor.ts`, `scope-hardening.test.ts` — includes PR #189 rate-limit fix; GitHub side likely wins.
2. Cosmos/home: CosmosView, OrbitTimelineInspector, CosmosConsole, AtlasSpatialStage, `routes/index.tsx` (homepage — Lovable hero/Compass/footer must be preserved), atlas.map.
3. Small UI/route drift: PageHeader, StatusBadge, IP Archive ×3, `__root`, diamond/software/document-intake/portal routes.
4. Contracts/server: forge-media-handoff v1, `lib/mcp/index.ts` (preserve READ_ONLY_TOOL_NAMES), chat-turn, steward induction, `src/index.ts`, cohesion inventory types, tsconfig.
5. Packages: `package.json`, `bun.lock`, `package-lock.json` — merge dependency sets, regenerate lock via install, never hand-edit.
6. Flagged for you: `docs/legal/ARCHITECTURAL-DEVELOPMENTS-NOTICE-2026-10-05.md` line 37 — GitHub corrected the heading "How I intent to work" to "How I intend to work". The public /provenance page shows the exact notice text, so your confirmation is needed before adopting.
7. Not touched: `src/integrations/supabase/previewAuthStorage.ts` (auto-generated; Lovable kept), `.lovable/design-system.json` (publish-generated; Lovable kept).

## Status

Stopped at the dry-run gate. Apply step awaits Jarrod Cobb's authorisation.

## Applied — 2026-10-13 (authorised by Jarrod Cobb)

- Adopted 18 GitHub-only files, 5 GitHub-superset files, and the notice heading correction ("How I intend to work").
- Conflicts, GitHub side taken: AtlasSpatialStage, CosmosView, OrbitTimelineInspector, CosmosConsole, atlas.map (world launcher), Diamond executor + scope-hardening test (PR #189 rate-limit fix), chat-turn, forge-media-handoff v1, tsconfig, cohesion inventory types.
- Conflicts, Lovable side kept: homepage, public-entry e2e, MCP `mcpTools` export, steward-induction narrow reads (owner/admin-only reference tables), PageHeader/StatusBadge typed props, `src/index.ts` barrel, IP Archive icon types, typed error components, package.json + lockfiles (Lovable is a dependency superset), previewAuthStorage, design-system.json.
- Not adopted: `.lovable/plan.md`, `playwright-report/index.html`.
- Fix: Swarm Hub Control prose no longer embeds a URL in the snapshot (conformance test).
- Checks: typecheck clean; vitest 250 files / 3,736 tests passed; security scan: only the user-accepted culture-blocks public-read note.
- Nothing pushed to GitHub, published, or migrated.
