# GitHub custody re-inspection — new "Jarrod's GitHub API" capability

Read-only inspection only. No Atlas project file, route, config, database object, or knowledge was touched. No repository was created, renamed, merged, or deleted in this pass.

## Established facts

1. **Authenticated identity** — `hometradescompany-director` (Jarrod R T Cobb, Home Trades Co Pty Ltd, hometradescompany@gmail.com), 2FA on, free plan, 0 public repos, 1 owned private repo.
2. **Visible organisations** — none. `GET /user/orgs` returns an empty list. `GET /orgs/Endless-Technologies` returns 404. An org-wide search for "endless technologies" returns four unrelated orgs (sysyphean-tech, GlideMe, Sajowi-And-Subsidaries, GlideTalk). **Endless Technologies is not visible and may not exist on GitHub.**
3. **Visible repositories** — exactly one: `hometradescompany-director/atlas` (private, TypeScript, default branch `main`, created 2026-08-29 03:44 UTC, pushed 03:52 UTC).
4. **Canonical Atlas repo** — no org-owned canonical repo exists. The only Atlas repo is the personal-account one created during the previous turn, described as "Atlas (onsite-hero-app) redundancy snapshot restored from Lovable project at source commit da09f23…".
5. **Write authority** — yes. Repo permissions report `admin: true, push: true`, and a repository was in fact created and pushed with this account's credentials.
6. **Preservation already achieved, and verified byte-exact** — the repo's single root commit `92c4858b89082d5f900c0ec8687d094b60e1c7e0` carries tree `2e58dd5cfaddb5c04a8d02711668ce33161d5e12`, which is *identical* to the local tree of pinned commit `da09f23d97fd6e8c9b43c34b412ba5e9fb955584` (1309 tracked files). The snapshot is a faithful copy; no Atlas file was edited to produce it.
7. **Discrepancy with the earlier connector** — only one GitHub connection now exists in the workspace (`Jarrod's GitHub API`, `std_01m15nkmmme97vm1zb0sctcm45`, OAuth2, gateway-backed, linked to this project). The earlier `std_…` connection is no longer listed. Both resolve to the same login `hometradescompany-director` and the same empty org visibility, so the new capability **does not** unlock Endless Technologies. It differs only in being a distinct OAuth grant; observed authority is equivalent (repo read/write on the personal account).

## Custody status

Redundancy exists and matches the pinned tree exactly. The open issue is **ownership**, not **preservation**: the snapshot sits under a personal account rather than a canonical Endless Technologies owner.

## Blocker (requires your decision — no action taken)

Endless Technologies is not reachable from this identity. Three possible causes, indistinguishable from here:

- the org does not exist on GitHub yet;
- it exists under a different login spelling;
- it exists but this OAuth grant was not authorised for that org (org third-party access restrictions hide it entirely, including from 404 responses).

I will not infer an owner and will not treat the personal repo as canonical.

## Proposed next steps (only on your instruction)

1. **Keep as-is (default).** The exact tree is preserved and private. Nothing further required for custody.
2. **You confirm the canonical org login** (exact spelling) — I then re-probe read-only for visibility and, if visible and authorised, propose a transfer or a fresh push to that owner.
3. **You create/authorise the org** in GitHub settings and grant this OAuth app org access — then the repo can be transferred to it, preserving the same commit SHA and tree, without touching Atlas project files.

No repository will be created, transferred, renamed, or overwritten until you pick one.
