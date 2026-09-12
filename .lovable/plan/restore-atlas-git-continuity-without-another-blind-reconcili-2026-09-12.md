# Restore Atlas Git continuity without another blind reconciliation

## Confirmed state

- Current Lovable HEAD: `61f6c039432bf2fce1946d85fc96cdc08eaa3627` with 1,480 tracked files.
- GitHub `hometradescompany-director/atlas` `main`: `e1b90869cd7e540bfc14d63945c62e35a131219b`, created by merged PR #10 on 2026-09-11.
- The Lovable checkout has only Lovable private-storage remotes; no GitHub remote is attached.
- The GitHub API connection is healthy and linked as `hometradescompany-director`. That proves API access only; it does not provide Lovable’s native two-way code sync.
- GitHub does not contain the current Lovable HEAD, and Lovable does not contain GitHub’s current merge commit. The histories are genuinely diverged.
- The August custody commit `da09f23d…` exists in Lovable, but GitHub cannot compare it to current `main`; the restored GitHub snapshot did not preserve a shared Git ancestry.
- No repository webhook is visible through the GitHub API. This is supporting evidence, not proof of how Lovable internally implements sync.

## Plan

### 1. Stop the waste

- Make no Atlas code, database, deployment, publication, connector, or GitHub changes while the transport is broken.
- Do not reconnect the GitHub API connector; it is already healthy and is not the failed system.
- Do not run another broad reconciliation yet.

### 2. Escalate the native-sync fault with a precise evidence packet

Prepare one concise Lovable support report containing:

- project ID and Atlas repository;
- current Lovable and GitHub heads above;
- proof that the project remote still points only to Lovable private storage;
- proof that the GitHub API connection succeeds;
- the repeated disconnect history since the organisation/repository transition;
- the impact: GitHub PRs and roughly 500 subsequent Lovable parses have accumulated on separate histories.

The requested remedy is restoration of the project’s **native Lovable ↔ GitHub repository binding**, not another API-connector reinstall.

### 3. Preserve both sides before reconnection

- Treat Lovable HEAD and GitHub `main` as separate immutable inputs.
- Record branch heads, tree inventories, changed paths, PR lineage, and timestamps without modifying either side.
- Keep the existing custody and mirror evidence historical; do not rewrite it to imply shared ancestry.

### 4. Reconcile once, only after the native binding is restored

- Build one path-level three-way reconciliation from the last provable equivalent content snapshot, not from assumed commit ancestry.
- Classify each difference as Lovable-only, GitHub-only, equivalent, or conflicting.
- Preserve Atlas canonical boundaries and all GitHub PR provenance.
- Resolve conflicts in bounded slices with focused tests; no wholesale overwrite in either direction.

### 5. Prove bidirectional continuity before resuming normal work

Run two harmless canaries:

1. A Lovable-side documentation-only change must appear in GitHub with attributable history.
2. A GitHub documentation-only PR merge must appear back in Lovable.

Then verify the connection again after a delay/session boundary. Atlas development resumes only after both directions pass.

### 6. Add monitoring, not a replacement sync system

After transport works, extend the existing read-only GitHub inspection/custody surface to report:

- last observed Lovable and GitHub heads;
- divergence age and direction;
- last successful bidirectional canary;
- typed `sync_unknown` / `sync_degraded` state;
- a clear human escalation action.

It must not push, pull, merge, force-update, or become a parallel source of truth.

## Hard stop

If Lovable cannot restore the native repository binding, stop after the evidence packet and preservation snapshot. Do not spend credits rebuilding Git sync inside Atlas or performing another reconciliation that cannot remain synchronized.
