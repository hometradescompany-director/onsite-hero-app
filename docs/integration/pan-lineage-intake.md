# PAN lineage intake (draft; no activation)

Source: [PAN #1](https://github.com/hometradescompany-director/PAN-Personal-Area-Network-/pull/1), merged main `01c42362b42c71832dceeac234c9bda8d34a55d9`. Source tree: `cf1439f93d4ebcc138f912d260ca4440d43b6d52`. Hero baseline: `29edeb8e224906e020a0a267001273f80138d1a1`.

The complete upstream tree lives at `integrations/pan/`, outside `src/`, `public/` and the app build. Its nested workflow is retained as historical source; the separate root CI workflow runs only the Node syntax check and native tests. No dependencies, lockfile, existing workflow, migration, route, or application export changes. Preserve upstream MIT license. No vault data, credentials, live connector permissions, receiver, or deployment are part of this intake.

PAN local-only manual custody and synthetic testing are distinct from Hero's existing camera-pan helper (`src/atlas/home/pan.ts`) and read-only Atlas genome projection. Media Forge #260/#261 remains canonical for game-genome inheritance. An owner-reviewed offer is a proposal, not an authority grant, and a staged acknowledgement is not canon. Keep maturity, wisdom, capability and compassion separate. Any later receiver requires authenticated custody, current owner-approved grant, receiving resolver and separate approval. Do not expose the local listener or transfer private assets.

Jira: KAN-4 and KAN-5 are relevant broad continuity and implementation context, both To Do; no PAN-specific issue found in accessible project search. Do not close or transition either. Hero draft #25 is unrelated and remains untouched; PAN has no open PRs. Rollback before merge: abandon the draft; after separately authorized merge: revert the integration, no migration.

Evidence: source files independently matched all six Git blob hashes at the pinned PAN commit; Node v24.24.0 syntax check passed; native tests 6/6 passed (temporary vaults, loopback only, synthetic transport). Full Hero gates not run locally; hosted results required before any merge.

## Mandatory ancestry gate — blocked

This draft stages an exact source tree, NOT an unsquashed subtree merge. GitHub's cross-repository Git object read returned 404; creation of a two-parent commit returned 422 (PAN parent not present in Hero). Direct Git transport was unavailable in the execution environment. The three original commit IDs are `2d52a706b2b61e63225f87fdc3a3a1e100da2082`, `d2f5498a0acd5c1a21de0244fd460dac136870e8`, and `01c42362b42c71832dceeac234c9bda8d34a55d9`. They remain in PAN; the draft does not claim them as ancestors. Before marking ready, import Git objects using approved Git transport and replace the staging commit with a genuine two-parent unsquashed subtree import preserving the full tree and current Hero base. Verify the PAN tip is an ancestor and identical subtree hashes; rerun CI. Do not squash or rebase-merge if doing so would discard the PAN ancestry.
