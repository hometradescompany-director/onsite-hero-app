# Holon Genome v0.1 — verification receipt

Design: `docs/superpowers/specs/2026-12-20-holon-genome-design.md`. Plan: `docs/superpowers/plans/2026-12-20-holon-genome.md`.
Slices 1–2 landed at `7150abaf` (2026-12-20). Slices 3–5 were completed on 2026-12-26 in the same draft,
continuing the same design. The commit carrying this receipt is the one that adds it (see `git log -1 -- <this file>`).

## Commands and results (2026-12-26, draft sandbox)

| Command | Result |
| --- | --- |
| `bunx vitest run src/modules/holon-genome` (before `index.ts` existed, 2026-12-20) | failed: module `../index` missing — the expected first failure |
| `bunx vitest run src/modules/holon-genome` | 2 files, **30 passed, 0 failed** (engine 20, projection 10) |
| `bunx vitest run src/modules/holon-genome src/modules/holons src/modules/holonarchy` | 13 files, **240 passed, 2 failed** |
| `tsgo -b --noEmit` filtered to `holon-genome` | no errors reported in the module |
| Platform build check after the last source edit | `build OK` |
| `bun run build` (run once, locally) | **did not complete**: the sandbox ran out of memory (heap limit) during bundling; no code error was reported before the abort |
| Browser check at 402×822, signed in as staff | 5 checks passed |

### The two failing tests are not from this work
`holons-authority-seam.test.ts` and `holons-permission-breadth.test.ts` each assert that
`src/routes/atlas.holons.tsx` contains at most one `setSummoned(` call. The file contains three at
`7150abaf`, before this change, and three after. This change adds no such call. They were left as found.

### Browser check (sandbox script, not committed as an e2e spec)
1. The four existing Holons tabs are still present.
2. "Genome lab" opens with the labels Projection, Simulated, No authority, Sameness unknown.
3. Five scenarios selectable; step forward and back; "name-layered" ends on its pinned fingerprint
   `hg1-66fcdb1351eb7b7b`; the before/after-a-name comparison is shown.
4. Reset returns to step 0; the return scenario states that sameness is unknown.
5. No horizontal overflow at 402 px.

## Pinned scenario digests
| Scenario | Final digest |
| --- | --- |
| unnamed-orientation | `hg1-268777d616e6fc4e` |
| encounter-without-naming | `hg1-fc7c14e06629bc02` |
| name-held | `hg1-234fcbe19e27d2b3` |
| name-layered | `hg1-66fcdb1351eb7b7b` |
| return-resonance | `hg1-6326b4fdbd34b4cf` |

## Known absences
- No committed Playwright spec (`e2e/atlas-holons-genome.spec.ts` in the plan was not written).
- No keyboard-only or screen-reader walkthrough; accessibility was checked by role and label only.
- A full local production build did not finish (memory), so only the platform build check stands.
- The Holons page logs one hydration warning on load; it appears before the lab is opened and was not investigated.

## What remains unproven
- The digest is a 64-bit non-cryptographic fingerprint. It is not tamper-proof and was not tested for collisions.
- The naming threshold (one encounter), the naming transition table and the event→factor/realm table are this
  run's implementation calls, not findings.
- Nothing here shows that any real system, agent or tradition has this structure. No agent exists, nothing is
  stored, nothing reaches the event spine, and no authority is granted or claimed.
- The Wuji↔Taiji nested habitat idea is not encoded here; it is held for separate review.
