# Federated continuity v1

## Authority and scope
Atlas owns canonical identity, authority and continuity. Onsite Hero App is the application twin and Lovable delivery source only after exact source/HEAD verification. Swarm Home Hub owns residence and readiness. Its public source may contribute to private twins; private code or metadata must never flow into public Swarm. Other repositories opt in explicitly. Existing operational mirrors and immutable custody remain separate.

## Merge intake
Onsite Hero uses one source-local intake ledger, [issue #14](https://github.com/hometradescompany-director/onsite-hero-app/issues/14). Both native workflows append keyed, timestamped-by-GitHub comments: merged PR + merge SHA or direct push ending SHA. Existing bot-created issues remain provenance and are checked for replay deduplication, including closed receipts. Promotion branches named federation/promotion/* are excluded; direct push skips exact merged PR heads. The per-event concurrency groups are retained so unrelated events are not cancelled behind a single common group. If the pinned ledger is missing, closed or locked, intake fails visibly instead of creating another issue. Replays of the same event skip the existing receipt; a failed ambiguous write is not automatically retried. Human review is still required; no automatic code copy, external token, destination promotion or issue closure. Maintainers can replay a known main range via workflow dispatch. Release Witness remains a separate job.

Historical receipts may be cross-linked and closed as superseded only after owner review; closure must not imply their source changes were promoted. Keep the ledger open; record individual review dispositions as comments referencing receipt keys rather than closing the ledger.

## Promotion protocol
1. Verify merged source PR, exact commit, changed files, licence and current destination main.
2. Select independently useful hunks; document contract compatibility and source attribution. Reject private-to-public transfers, security/authority changes, migrations, secrets, configuration and generated files unless separately reviewed.
3. Reapply against fresh destination main on federation/promotion/<source>-<pr>-<sha>; do not overwrite divergent files or use force pushes. Check previous promotion receipts and open/closed PRs for duplicates.
4. Test the destination using its own required checks. Record source/target pins, scope, tests PASS/FAIL/NOT RUN, conflicts and rollback. Open a draft PR; merge only under existing destination protections and independent review.
5. Record the individual source receipt disposition in the intake ledger with destination PR links or a reasoned no-op. Never disclose private links or content in a public issue.
6. Lovable: verify actual editor, canonical and deployment source commits separately. Preserve active builds; no publication until existing gates pass. A synchronized GitHub source is not proof of deployment.

## Activation
Merge this configuration through normal repository checks. Review queue is then native to each repo. A cross-repo worker must be separately verified with least-privilege credentials and exact path mappings before automatic draft generation can be claimed. No automatic merge or backfill in v1. Disable by removing workflow or disabling Actions; existing receipts remain.
