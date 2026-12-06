# Steward pilot dashboard receipt

## Boundary

- Owns a session-local observation of the existing feed, not a new registry or authoritative connection history.
- Reads existing authenticated feed queries and owner/admin-gated measurement events.
- Emits `steward.pilot.measured` only on explicit dry-run-first measurement capture; never emits browser telemetry to the database.
- Relates measurement provenance to the verified actor ID and existing Steward event spine. No additional table, transport or polling schedule.

## Delivered

`/more/steward-pilot`, linked from Cloud Console, displays connection/recovery counters, database deltas, credit meters and dated provenance receipts. It mounts the existing EventStream rather than a second notification subscriber. Feed subscriptions stop when hidden/off-screen. Snapshot button performs a read-only dry-run before its append.

The pre-existing applied `0005` migration exposes statistics only to the service role. The server function verifies owner/admin through the caller's authenticated client before loading the privileged client. Measurement reads retain RLS. Input validation rejects caller actor fields, negative/nonfinite credits, missing credit windows and reversed windows.

Historical November 25 receipts are present. Their actor identities were not recorded; the dashboard labels that explicitly. The recheck's connection count was not observed in the source receipt, so its projection is null rather than inventing a second health measurement.

## Real measurement and verification

- Owner Chromium session rendered the nonempty feed and joined its private topic. Desktop 1280×1800 and mobile 402×874 charts rendered without runtime errors. Dashboard width was exactly 402px on mobile.
- Dry-run model invocation returned `didWrite:false`; subsequent explicit capture returned `didWrite:true` and read back through the dashboard. Credits receipt ID `dfd101f2-0a54-46c3-8f88-d0f34d0f4ce5`.
- Billing tool window: 2026-11-25 inclusive to 2026-12-06 exclusive, Atlas project Run applicability. **Recorded deductions**, not requested credits or savings: database 4.273152744, functions 0.232849250 (worker days + requests), network 0.001154009 (egress + cached egress), storage 0.000815958, Realtime 0.000018750; total **4.507990711**. Recorded at 2026-12-06T11:56:30.460Z. No active-hour figure was supplied.
- Snapshot button recorded a second genuine database-only point at 2026-12-06T11:57:19.566Z. Credits remain null, not zero. Both points carry verified actor ID, email and timestamp; readback confirmed through UI and database.
- The real socket was closed. Private rejoin produced one recovery and one recovery refresh. A new measurement delivered one notification and one notification refresh.
- Visibility was explicitly emulated (headless tabs do not physically become hidden). Eleven seconds hidden produced **zero server-function reads**. Returning visible recorded one focus fetch and connected again; background read counter remained zero.
- Anonymous UI shows the sign-in boundary. Direct anonymous function call returned an HTTP **401 Response**, no measurements. TanStack resolves this response instead of throwing; verified the transport status rather than mistakenly treating promise resolution as permission.
- Historical receipts remain requested credits; newer recorded-deduction points are marked separately. Overlapping/different windows do not establish savings. Counter deltas leave gaps when missing, decreasing or reset identity changes.

## Limits held

No publishing, deployment, CI invocation, IAM change, rollout expansion or continuous measurement automation. Billing records are supplied by an authorized measurement pass, not a runtime billing connector. Database statistics include all activity, and the feed statement text match is approximate.

Shared AppShell top-bar controls already exceed mobile viewport width; that unrelated header was left unchanged. The new dashboard itself fits the viewport and the receipt table scrolls locally. Browser screenshots are temporary verification artifacts, not library exports.