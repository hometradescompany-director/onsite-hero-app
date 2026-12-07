# Iris Attractor Current — Phase Zero findings (read-only, 2026-12-07)

## 1. Pinned heads
| Source | Commit | Root tree | Files |
|---|---|---|---|
| Editor (branch edit/ast-KMYIFTH3, 0 dirty files) | 01f0c31920c78da5fa074ee9168c8865666435c3 | aa84a8387b089a59e70e9212b18553ff3c7b8759 | 1806 |
| onsite-hero-app/main (linked sync target) | 01f0c31920c78da5fa074ee9168c8865666435c3 | aa84a8387b089a59e70e9212b18553ff3c7b8759 | 1806 |
| atlas/main (canonical) | 0eb4818fc90882ef74ea210bb73626ef4adbcba1 | f7b9c48dfa3ba42f68dac0e4a74c1bc01638e9a3 | 1747 |

Editor binding: Lovable Git Sync -> onsite-hero-app. Neither GitHub tree was truncated.

## 2. Tree comparison (path + blob)
- Editor vs onsite-hero-app: identical (1806 same, 0 differ).
- Editor vs atlas: 1554 same, 123 differ, 129 editor-only, 70 atlas-only.
- Exact-HEAD gate: FAILED (01f0c319 != 0eb4818f; trees differ).
- Ancestry is unknown: compare across the two repos is not available.

Things to keep from the editor side (none exist in atlas): migrations 0000–0008 plus meta/journal (0008_durable_portal_otp_lockout.sql blob ea9e1c91), portal-otp-response.ts, portal-otp-lockout.test.ts, portal-otp-security.test.ts. Files that differ: quote-portal.functions.ts, portal.quote.$publicToken.tsx, portal-audit.ts, street-view.functions.ts, portal-server-function-isolation.test.ts.
Atlas-only src (32): guardian-transition, triadic-registry, message-envelope v1, forge-event gateway, continuity-conformance, recovery-rehearsal, federation-directory test, security lockfile/advisory/publication-blocker tests, device-owner-guard test.
14 workflows differ, including holons-gate, security-regression and protected-migrations.

## 3. Eight-home manifest (source only; runtime unverified everywhere)
| Home | Evidence | Canonical vs editor | State |
|---|---|---|---|
| Entity Console | no route; 43 src paths match "entity" (entity-core) in each | same | implemented but not exposed |
| Native CRUD | no route; _app.more.software.agents.tsx | same | partly implemented |
| Reality Generator | no route, no src match | — | specification only |
| Cloud Console | _app.more.cloud.tsx | differ (editor adds credential cards) | implemented, needs reconciling |
| Diamond | 8 sub-routes the same; _app.more.diamond.tsx differs | mostly same | implemented under More |
| Holonada | atlas.holons.tsx + 58 holon paths | same | implemented (lens) |
| Skills Foundry | _app.more.skill-diagnostics.tsx; atlas has 3 extra continuity files | atlas ahead | partly implemented; standalone landing page outside this repo |
| More | _app.more.index.tsx | differ | implemented, needs reconciling |
Routes only in the editor: more.codex*, more.steward-pilot, proof, provenance. Also differ: __root, index, more.software.*, module-builder, document-intake.$id, api/chat, api/public/v1/events, api/public/v1/github-watch-run.

## 4. Least-change reconciliation sequence (none run)
1. Freeze both pins above.
2. Dry-run three-way review of the 123 differing files: the security matrix rows first, then routes, then workflows.
3. Bring atlas-only additions (32 src + others) into a review branch from atlas; carry editor-only work (OTP 0008 set, Codex, Steward, credentials, provenance) unchanged.
4. Order migrations provisionally; never edit historical ones.
5. One review PR into atlas/main; re-run the OTP 14-test suite, focused tests, build and a fresh deep scan on the combined tree.
6. After merge, decide the Git Sync rebind (Jarrod), then confirm editor HEAD == atlas HEAD. Phase 1 unlocks only then.

## 5. Ohana handoff
- Evidence: the pins, counts and lists above (/tmp/p0 capture, session-local).
- Next steward: Witness/Apollo review of step 2; next action is the dry-run diff matrix.
- Doors open: Jarrod alone owns publication and enterprise engagement.
- Phases 1+ stay parked.
