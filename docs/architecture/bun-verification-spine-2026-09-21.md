# BUN Verification Sprint — 2026-09-21

## Purpose

BUN means **Bounded · Unified · Native**.

This sprint does not create a new registry, runtime authority, product layer, or parallel source of truth. It standardises how independently owned repositories prove themselves.

- **Bounded** — each repository keeps ownership of its own domain truth, tests, and release decisions.
- **Unified** — repositories expose a small shared verification vocabulary.
- **Native** — Bun is the preferred execution surface where the repository has demonstrated compatibility.

## Ownership

Atlas owns only this cross-estate verification contract and its orchestration semantics.

Atlas does **not** own:
- product-specific tests or data;
- product release authority;
- source media, customer data, or product state;
- a central package lockfile for other repositories.

Each repository remains authoritative for its own package metadata, lockfile, tests, and build.

## Shared verbs

Where applicable:

```text
typecheck  -> static type proof
test       -> repository-owned behavioural proof
build      -> production build proof
check      -> aggregate local proof
ci         -> canonical Bun entry point for CI
```

Compatibility-only repositories may expose `test:bun` / `check:bun` until a committed `bun.lock` exists.

## Reproducibility standing

| Repository | Bun standing | Lock standing | Sprint posture |
|---|---|---|---|
| Atlas | native | `bun.lock` committed | frozen install + `bun run ci` |
| Skills Foundry | native | `bun.lock` committed | frozen install + Bun-first validators |
| Diamond Security Suite | native | `bun.lock` committed | frozen install + repo-owned aggregate CI |
| HomeFlow | native | `bun.lock` committed | frozen install + repo-owned aggregate CI |
| Swarm Home Hub | native | `bun.lock` generated from green run and committed | frozen Bun CI + Bun demo smoke + npm advisory witness |
| Media Forge | compatibility | Bun lock not committed at sprint start | additive Bun core lane |
| Trade Hubs | compatibility | Bun lock not committed at sprint start | Bun-native PR verification; reproducibility claim withheld |

A Bun compatibility pass is **not** equivalent to deterministic Bun reproducibility.

## Acceptance rules

A repository may be called **Bun-native and reproducible** only when all are true:

1. a committed Bun lockfile exists;
2. CI installs with `bun install --frozen-lockfile`;
3. the repository-owned Bun verification command passes;
4. existing product/domain invariants still pass;
5. no product authority or storage boundary changes merely to satisfy tooling.

A repository may be called **Bun-compatible** when Bun can install and run its typecheck/tests, but one or more reproducibility conditions above remain unresolved.

## Failure semantics

Red CI remains evidence. The sprint must not:
- weaken tests to manufacture green;
- silently delete failing suites;
- convert unavailable logs into a code diagnosis;
- call a compatibility lane reproducible;
- infer product correctness from package-manager success.

## Intended transition

```text
fragmented runner dialects
  -> common verification verbs
  -> Bun compatibility proof
  -> committed lockfile
  -> frozen reproducibility
  -> green product-owned verification
  -> merge
```

The target is not “Bun everywhere because Bun is fashionable.”

The target is **one fast, legible verification language without collapsing repository boundaries**.


## 2026-09-21 execution-gate observation

During this sprint, pull-request workflows in the private repositories Atlas, Skills Foundry, Diamond Security Suite, HomeFlow, Media Forge, and Trade Hubs were created and then failed within roughly 3–4 seconds. The GitHub connector returned job objects with `steps: null` and `logs_url: null`.

This standing is **runner/execution gate; repository code not exercised by those runs**.

The exact account/platform cause is not established from the available GitHub surface. Do not relabel these runs as test failures, build failures, Bun failures, or product failures until workflow steps actually execute.

By contrast, the public Swarm Home Hub repository executed its workflows normally. Its Bun compatibility proof, generated lockfile, frozen-lock Bun CI, legacy CI witness, and Bun-powered demo smoke all passed before merge.
