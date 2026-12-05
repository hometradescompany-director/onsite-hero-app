# Steward pilot dashboard

A new owner/admin page, **More → Cloud → Steward pilot**, with four panels. It reads what already exists and only adds measurement records as events on the existing event log, so there is no second store.

## What you will see

1. **Feed connection** (live, this browser only): Connected / Reconnecting / Paused (tab hidden) / Error, when it last joined, and how many times it recovered this session.
2. **Notification recovery**: for this session, notifications received, how many were merged into one refresh, refreshes after reconnect and after returning to the tab, and refreshes from background tabs (should stay 0).
3. **Database activity over time**: a chart of feed reads, commits, rows read/written and active connections, one point per measurement.
4. **Run credit usage over time**: a chart of recorded database, functions, network, storage and Realtime credits per measurement window, each labelled with its window and "requested credits, not savings".

Each chart point shows when it was taken and by whom. Gaps are shown as "no measurement", never filled in. The pilot baseline (25 Nov) and recheck are loaded as the first two points.

## Honest limits

- **Run credits cannot be read by the app itself.** Atlas has no access to Lovable billing at runtime. Points are added when I run a measurement pass (or you ask me to), so the chart updates per pass, not live.
- **Connection status is per browser**, not a fleet view. Writing every reconnect to the database would wake the database and ring the feed, which defeats the pilot.
- **Database numbers are totals since the last reset**; the chart shows the change between points. They include all activity, not only the feed.

## Technical details

- Route `src/routes/_app.more.steward-pilot.tsx`, owner/admin gated server-side like `/more/cloud` (`requireCloudAdmin`); link from the Cloud page. Own `head()`.
- Live panels: extend `use-feed-notifications.ts` / `createFeedRefreshController` to expose a small read-only status + counters store (no extra subscription, no extra reads). Unit tests for counter increments.
- Measurements: append-only `system_events` rows named `steward.pilot.measured` with payload `{ window, db_counters, feed_statement_calls, run_credits_by_meter, source, recorded_by }`. Written only by a server function (owner/admin) that takes a snapshot of `pg_stat_database`, `pg_stat_user_tables` (system_events) and `pg_stat_statements` for the feed query via a SECURITY DEFINER read function, plus credit figures I supply from the billing check. Statement-level doorbell still rings, intentionally once per measurement.
- Backfill the two existing points from `docs/integration/steward-realtime-pilot-2026-11-25.md` in the same migration (dry-run first, per gate).
- Charts with existing Recharts/shadcn chart, design tokens only.
- No publish, no rollout expansion, no polling on the page (manual refresh button + focus refetch).
