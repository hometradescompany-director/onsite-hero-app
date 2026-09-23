# BUN Sprint Receipt — 2026-09-21

**BUN:** Bounded · Unified · Native  
**Standing:** append-only engineering receipt. GitHub state governs repository facts.

## Intent

Run an estate-level improvement sprint that increases verification coherence without collapsing repository ownership, and finish with a demonstrably improved Bun execution path.

## Repository actions

| Repository | PR | Action | Current sprint standing |
|---|---:|---|---|
| Atlas | #115 | canonical Bun verification verbs; nine workflow command paths migrated; governing BUN contract | open; runner did not execute steps |
| Skills Foundry | #73 | Bun-first validation; inline Node validator extracted into versioned tooling | open; runner did not execute steps |
| Diamond Security Suite | #14 | repo-owned aggregate Bun CI verb used by retained verification | open; runner did not execute steps |
| HomeFlow | #7 | contract/test/typecheck/build aggregated under Bun CI | open; runner did not execute steps |
| Swarm Home Hub | #330 | compatibility proof -> generated lock -> committed lock -> frozen Bun CI -> Bun demo smoke -> canonical Bun test/check | **merged** |
| Media Forge | #238 | additive Bun core test/typecheck lane | open; runner did not execute steps |
| Trade Hubs | #1 | existing product-spine PR upgraded to Bun test/typecheck/CI | open; runner did not execute steps |

## Swarm promotion evidence

Swarm Home Hub earned, rather than declared, Bun-native standing:

1. additive Bun compatibility workflow passed;
2. existing npm CI passed;
3. existing bounded demo smoke passed;
4. the green Bun run emitted a real `bun.lock`;
5. the tested lock was committed to the sprint branch;
6. temporary workflow write permission was removed;
7. Bun CI switched to `bun install --frozen-lockfile`;
8. canonical package `test` and `check` moved to Bun;
9. demo smoke booted the bounded public host with Bun;
10. Bun CI, canonical CI, and demo smoke all passed on the final PR head;
11. PR #330 merged as commit `9a9689fbf29d27dc2afe63287f2cd5e4433a29f8`.

The npm advisory lookup remains an independent witness rather than being silently deleted.

## Runner gate evidence

For the private-repository PR runs inspected during the sprint:

- workflow jobs were created;
- completion occurred within approximately 3–4 seconds;
- connector-visible job state contained `steps: null`;
- connector-visible `logs_url` was null;
- no code-execution receipt was available.

Therefore the governing classification is:

```text
workflow created
  -> runner/execution gate
  -> no recorded steps
  -> no recorded logs
  -> repository code not exercised
  -> product/Bun test standing remains unknown
```

The exact reason for runner non-execution is unresolved from the available GitHub surface.

## Invariants preserved

- no new Atlas registry;
- no cross-product truth ownership;
- no weakened tests to manufacture green;
- no code-failure claim where code did not execute;
- compatibility is not promoted to reproducibility without a lock;
- temporary write authority used to land the tested Swarm lock was removed after use;
- red and absent evidence remain visible.

## Result

The sprint did not produce a fictional all-green estate.

It produced a stronger outcome:

**one repository completed the full Bun promotion path and merged with executable proof; six private repositories received bounded Bun improvements and now expose a distinct external execution gate instead of an incorrectly attributed code failure.**
