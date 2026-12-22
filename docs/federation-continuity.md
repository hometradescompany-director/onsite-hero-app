# Federated continuity v1

## Authority and scope
Atlas owns canonical identity, authority and continuity. Onsite Hero App is the application twin and Lovable delivery source only after exact source/HEAD verification. Swarm Home Hub owns residence and readiness. Its public source may contribute to private twins; private code or metadata must never flow into public Swarm. Other repositories opt in explicitly. Existing operational mirrors and immutable custody remain separate.

## Merge intake
On a merged PR targeting main, the native workflow creates a source-local review issue keyed by PR and merge SHA. Promotion branches named federation/promotion/* are excluded to avoid feedback loops. This is an intake queue, NOT an automatic code copier. A separate direct-push workflow records main ranges keyed by their ending SHA and skips exact merged PR heads already covered by the PR workflow. A maintainer can replay a known main range via workflow dispatch. No cross-repository token is required for intake; issue creation requires Actions issue-write permissions.

## Promotion protocol
1. Verify merged source PR, exact commit, changed files, licence and current destination main.
2. Select independently useful hunks; document contract compatibility and source attribution. Reject private-to-public transfers, security/authority changes, migrations, secrets, configuration and generated files unless separately reviewed.
3. Reapply against fresh destination main on federation/promotion/<source>-<pr>-<sha>; do not overwrite divergent files or use force pushes. Check previous promotion receipts and open/closed PRs for duplicates.
4. Test the destination using its own required checks. Record source/target pins, scope, tests PASS/FAIL/NOT RUN, conflicts and rollback. Open a draft PR; merge only under existing destination protections and independent review.
5. Close the source intake with destination PR links or a reasoned no-op. Never disclose private links or content in a public issue.
6. Lovable: verify actual editor, canonical and deployment source commits separately. Preserve active builds; no publication until existing gates pass. A synchronized GitHub source is not proof of deployment.

## Activation
Merge this configuration through normal repository checks. Review queue is then native to each repo. A cross-repo worker must be separately verified with least-privilege credentials and exact path mappings before automatic draft generation can be claimed. No automatic merge or backfill in v1. Disable by removing workflow or disabling Actions; existing receipts remain.
