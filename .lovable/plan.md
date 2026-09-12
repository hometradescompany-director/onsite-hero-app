# Recover Atlas Git continuity via a new repository, preserving the old history

## Confirmed state

- Lovable support confirmed the binding to `hometradescompany-director/atlas` cannot be restored — by anyone, including engineering. The only supported path is connecting this project to a **new** repository via Project Settings → Git.
- The new repo will not carry the old repo's commit history. That history is not lost: it lives in `hometradescompany-director/atlas` and can be carried into the new repo with ordinary git.
- Both heads remain preserved and untouched (Lovable `61f6c039…`, old GitHub main `e1b90869…`), with the evidence bundle already archived.

## Plan

### 1. Create the new binding (user action, one click)

- Connect this project to a new GitHub repository: Project Settings → Git (or the "+" menu) → Connect → Create Repository.
- I cannot click this for you — it is a UI action on your GitHub authorisation. Everything after it, I can do.

### 2. Preserve the old repo as legacy

- Rename `hometradescompany-director/atlas` to `atlas-legacy` (or archive it read-only). It keeps every PR, review, and commit exactly as-is. Nothing is deleted or rewritten.

### 3. Carry the old history into the new repo

- Clone the new Lovable-managed repo locally.
- Add the old repo as a second remote and push its full history in as a branch (`legacy/main`) plus tags.
- The old repo's ~1 month of PR lineage becomes permanently visible inside the new repo's history — no orphan repo to maintain.

### 4. One bounded reconciliation, then done forever

- Merge `legacy/main` into the new repo's `main` using the content-based three-way classification already planned (Lovable-only / GitHub-only / equivalent / conflicting), preserving all PR provenance and Atlas canonical boundaries.
- Push the merge. Lovable's two-way sync pulls it back into this project automatically.
- This is the **last** reconciliation — once both histories share one repo, drift cannot recur.

### 5. Prove continuity, then add monitoring

- Two canaries: a Lovable-side doc change appears in GitHub; a GitHub PR merge appears back in Lovable.
- Extend the existing read-only GitHub custody/watch surface to report heads, divergence, and last canary — no parallel sync system.

## What this does NOT do

- No code changes to Atlas itself beyond the merge resolution.
- No loss of old history, PRs, or reviews.
- No replacement sync system; we use Lovable's native binding, just on a fresh repo.

## Hard stop

If step 1's connect flow fails or the new repo doesn't accept the legacy history push, stop and report — no force-pushes, no history rewrites, no wholesale overwrites.
