# Final Integration Pass — Atlas Entry, Map, Hub, Companions

## 1. Architecture report (what exists today)

**Public entry.** `src/routes/index.tsx` is not a front door — it is a redirect stub. It waits for auth, then bounces to `/dashboard`, `/portal` or `/login`. There is no hero, no marketing surface, no "Enter Atlas" action. `src/routes/login.tsx` is the only visible unauthenticated screen.

**Authenticated shell.** `src/routes/_app.tsx` is the shell: it gates on staff role and renders `AppShell` (`src/components/AppShell.tsx`) — a glass top bar (hub switcher, search, notifications, quick-create), an Aaron AI bubble, and a five-tab bottom bar: Today / Jobs / People / Quotes / More. Everything beyond the four main tabs lives under `/more/*` — around 45 routes, flat, reached from the `/more` index list.

**Map surfaces (three competing ones).**
- `/more/cosmos` (`_app.more.cosmos.tsx`, 398 lines) — the real spatial lens: `CosmosView` SVG projection, search panel, orbit timeline, audit drawer, live telemetry via `getCosmosTelemetry`.
- `/more/system-map` (109 lines) — a smaller static system diagram.
- `/explore/tree` and `/more/hubs/genesis` — Atlas projection tree lenses.
- Geographic maps exist only in the customer portal (`PortalHeroStage`, Street View proxy) and `PropertySystemsMap`.

**Dashboard.** `_app.dashboard.tsx` (247 lines) — the current "Today" home. Cards, metrics, event stream, entry links. It duplicates navigation the tab bar and `/more` already provide.

**Mythic philosopher / companion framework: NOT PRESENT.** Full-text search across `src/`, `mem/` and `.lovable/` for `mythic|philosoph|companion` returns zero implementation hits — only unrelated word matches in doctrine prose and shadcn UI files. There is no companion route, component directory, registry, or table. Reported facts:
- current route: none
- component files: none
- data source/registry: none
- real vs mock records: n/a
- reachable from Atlas: no

The nearest existing analogues are **Aaron** (an AI bubble in `AppShell` that currently only fires a toast) and **Steward Induction / Steward Research** (`/more/steward-induction`, `/more/steward-research`) — real registries with oath, evaluation and mission records. If the Mythic framework lives in another Lovable project, I need it named so I can copy it across rather than recreate it. Otherwise Companions must be built from scratch — which contradicts "do not recreate", so this pass will scaffold Companions as a shell lens bound to real Atlas context and leave the philosopher registry as an explicit gap rather than inventing demo philosophers.

**Visual system.** Already Atlas-native: dark slate foundation, glass utilities (`glass`, `glass-nav`, `glass-strong`), `gradient-primary`, `shadow-glow`, breathing animation in `src/styles.css`. No WebGL, no animation library beyond CSS. Horizon must not introduce a second one.

## 2. Proposed structure

```text
/                      Horizon public front door (unauthenticated)
/login                 unchanged
/atlas                 persistent Atlas shell (replaces _app chrome)
  /atlas/map           spatial lens   (Cosmos + geographic, progressive)
  /atlas/hub           operational lens (refactored dashboard)
  /atlas/companions    interpretive lens (Mythic, pending source)
  /atlas/...           existing /more/* modules descend from Hub
```

Context (`selectedEntity: { kind, id }`) lives in an `AtlasContextProvider` above the three lenses and is mirrored to the URL as a search param, so refresh and direct links restore it and switching lenses preserves it.

## 3. Component disposition

| Existing | Action |
| --- | --- |
| `src/routes/index.tsx` | Replaced — becomes the Horizon hero, lazy-loaded, with `Enter Atlas` → `/atlas/hub` (or `/login`) |
| `src/components/AppShell.tsx` | Adapted — nav becomes Map / Hub / Companions / Search / More on mobile; desktop gains a restrained top rail |
| `_app.dashboard.tsx` | Moved and refactored into the Hub lens; duplicated nav cards removed |
| `_app.more.cosmos.tsx` + `src/components/cosmos/*` | Moved to the Map lens, kept whole (real telemetry preserved) |
| `_app.more.system-map.tsx` | Retired; its content folds into Map progressive detail |
| `/more/*` module routes | Preserved as-is; reached from Hub descent and Search |
| Aaron bubble | Retired as a toast stub; its affordance points at Companions |
| `explore.tree`, portal routes, api routes | Untouched |

New files: `src/routes/atlas.tsx` (shell), `atlas.map.tsx`, `atlas.hub.tsx`, `atlas.companions.tsx`, `src/atlas/shell/AtlasContext.tsx`, `src/components/atlas/AtlasNav.tsx`, `src/components/marketing/HorizonHero.tsx`.

## 4. Sequence

1. Atlas context provider + shell route with the three lenses (no visual change to module content).
2. Move Cosmos into Map; wire node selection to shared context and to real entity routes.
3. Refactor dashboard into Hub with global and contextual states; descent links to real modules.
4. Horizon hero at `/`, lazy-loaded, `prefers-reduced-motion` and non-WebGL fallback, zero cost to authenticated startup.
5. Companions lens wired to shell context — populated from the real Mythic source once located.
6. Remove the old dashboard route and duplicate nav only after the replacements verify.
7. Typecheck, run the suite, verify desktop and mobile, direct-route loading, permissions. No publish.

## 5. Decision needed before step 5

Where is the Mythic philosopher framework? Name the project or paste its files. Until then Companions ships as a real, navigable lens with no fabricated philosopher content.

## 6. Technical notes

- Horizon is adopted as a component donor: markup and CSS only, adapted to existing tokens. No new animation runtime, no second canvas. Any candidate dependency gets reported with bundle delta before install; if it drags in three.js or GSAP, it is reimplemented in CSS instead.
- Auth gating stays in the shell route exactly as `_app.tsx` does it today — staff check, customer redirect to `/portal`, signed-out hint.
- Old paths (`/dashboard`, `/more/cosmos`) keep working via redirects so nothing bookmarked breaks.
