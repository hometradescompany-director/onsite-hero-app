# Steward mini-feed pilot

## Boundary (before implementation)

- Owns: no new truth; `system_events` remains the existing event spine.
- Knows: the mini feed reads through `listRecentSystemEvents`, authenticated with the caller and existing staff RLS.
- Emits: data-free private refresh notifications, not new domain events. One notification per staff user per changed statement; no row bodies.
- Relationships: notification topics reference existing staff user IDs. No new registry, table, or role. The current feed's staff-global visibility is preserved, not broadened or silently redefined.

Only the mounted, visible mini feed subscribes. Initial query remains; reconnect and tab focus refetch the same query. Bursts are coalesced. Hidden tabs remove the channel and stop interval refetches. This removes those sources of activity; it cannot promise immediate database sleep while other users, jobs, connections, or services remain active.

## Baseline

Recorded window: 2026-11-19 00:00 UTC–2026-11-25 23:45:02 UTC (includes partial current date).
Run requested credits: database 5.072893080 (74.05 instance-hours), functions 0.186152750, network 0.006514512, storage 0.000964308. Total Run: 5.266524650. No matching Realtime meter returned. These are requested credits, not measured savings.

2026-11-25 23:46:07 UTC database counters: 43,592 commits, 601 rollbacks, 4,145,700 tuples returned, 355,939 fetched, 98 inserted, 23 updated, 13 deleted; stats reset unavailable. `system_events` table counters: zero sequential scans/rows/inserts and one index scan. Query statistics reside in `extensions.pg_stat_statements`; query ID 8502310846964860459 had one call at baseline. Its normalized text was subsequently inspected: the PostgREST authenticated `system_events` feed read. Counters are cumulative and diagnostics contribute activity.

Health snapshot: database up, memory 46%, disk 14%, connections 8/60; not representative load history.

## Verification and rollout gate

### Completed checks

- Migration dry-run returned `STEWARD_DRY_RUN_PASSED_ROLLED_BACK`; zero triggers remained afterward. Applied additive migration `0004_steward_feed_private_doorbell.sql`. No event payloads are broadcast. Empty/no-change statements are ignored; future bulk syncs using `app.sync` must ring once explicitly after changed writes (no current producer sets that flag).
- Nine focused regression tests pass: coalescing 100 notifications into one refresh after 250 ms, fresh initial subscription avoiding duplicate fetch, stale cache refresh, transport recovery, hidden suppression, disposal, private user topic names, per-router cache defaults, and AST enforcement against background polling overrides across source.
- Real Chromium/Puppeteer owner session at `/atlas/hub`: initial authenticated read and private channel join succeeded; six real events rendered. One committed verification event (`e953b2f3-d1f2-4ae3-b62d-d20ff65799a0`, 23:54:12 UTC) appeared through exactly one subsequent authenticated query. The prior event-insert dry-run rolled back.
- Closed the actual browser WebSocket: automatic private channel rejoin caused exactly one recovery read. Nine seconds idle caused zero reads. No page errors.
- Headless Chromium keeps all tabs visible even after another tab is foregrounded. Consequently visibility was explicitly emulated: ten seconds hidden caused zero reads and the empty socket closed; becoming visible caused one query refresh and private rejoin. This is not a physical foreground/background-tab measurement.
- Diagnosed and removed the SDK empty-channel idle grace for this pilot: disconnect immediately only when no sibling channels remain.
- Real backend rejected both an authenticated user's attempt to join another user's topic and an anonymous private join (`CHANNEL_ERROR`). Existing staff-only `system_events` RLS unchanged.
- Preview build log: OK. No publication, CI run, IAM alteration, or rollout expansion.

### Activity and Run usage recheck

23:54:58 UTC database counters: 44,134 commits, 605 rollbacks, 4,792,084 tuples returned, 521,396 fetched, 238 inserted, 42 updated, 13 deleted. Delta from baseline: +542 commits, +4 rollbacks, +646,384 returned, +165,457 fetched, +140 inserts, +19 updates, zero deletes. Includes schema work, private authorization, owner sessions, diagnostics and repeated verification runs; not attributable wholly to the feed and not a savings comparison.

Feed read statement: 1 → 17 calls, total execution time 21.614642 → 43.095285 ms (+16 calls, +21.480643 ms). `system_events` index scans 1 → 17; no sequential scans; insert counter 0 → 2 includes the rolled-back dry-run. Final successful delivery run itself observed four feed reads: initial, notification, socket recovery, focus; zero timed idle/background reads.

Usage recheck at 23:55:02 UTC, same starting recording date: database requested credits 5.088376920 / 74.45 instance-hours; total Run 5.282008490. Difference +0.015483840 requested credits and +0.40 instance-hours reflects newly ingested records (latest compute record 23:47:48), not synchronized pilot measurement. Other Run meters unchanged; Realtime usage not yet returned. No realized credit or cash savings claimed.

Publication and rollout expansion are held. Comparable deployed traffic windows and ingested Run usage are required before claiming savings or expanding.

The public site still runs the prior frontend until separately authorized publication. The database migration is already active in the shared backend. Next bounded measurement: compare equal-duration visible/hidden sessions and feed reads after authorized publication, include Realtime messages and database active hours in ingested Run records, and verify whether other sources keep the database awake before expanding.