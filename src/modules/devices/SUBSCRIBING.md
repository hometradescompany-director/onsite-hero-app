# Subscribing to `device.stale` / `device.silent`

How any module in the Hub consumes device decay from the event spine without
double-acting, dropping, or hammering.

Reference implementation: `lib/decay-subscription.ts`
Worked example: `examples/decay-subscriber.example.ts`

---

## 1. What the spine promises

| Property | Guarantee |
| --- | --- |
| Emission | **Idempotent per decay cycle.** `sweepDeviceLiveness` writes with `dedup_key = device.liveness:<deviceId>:<liveness>:<last_seen_at>`, and a unique partial index on `system_events.dedup_key` rejects the repeat. A quiet device produces one `device.stale` and one `device.silent`, no matter how often the sweep runs. |
| Re-arming | A fresh heartbeat changes `last_seen_at`, which changes the key, so the *next* decay through the same rung emits again. Exactly once per decay cycle, not once per device lifetime. |
| Delivery | **At-least-once.** Overlapping polls, a retried handler, or a replayed cursor window can all show a consumer the same event twice. |
| Ordering | Newest-first from the read API; the runner re-sorts to oldest-first before delivery so causal order (`stale` then `silent`) is preserved. |

The spine will not deliver an effect exactly once for you. Point 3 is your job.

## 2. The events

Both carry `pillar: operations`, `cellKind: device`, `cellId: <device row id>`.

```jsonc
{
  "name": "device.stale",          // or device.silent
  "cell_id": "…",                  // devices.id
  "dedup_key": "device.liveness:<id>:stale:<last_seen_at>",
  "occurred_at": "2026-08-04T12:00:00.000Z",
  "payload": {
    "device_id": "…",              // the human-facing key
    "from": "idle",                // rung it decayed out of
    "age_seconds": 4200,
    "overdue_factor": 14.0,
    "last_seen_at": "2026-08-04T10:50:00.000Z",
    "expected_interval_seconds": 300
  }
}
```

`stale` means *stop assuming presence*. `silent` means *stop relying on it*.
Thresholds are policy, configurable per device kind in the Devices Console —
never hard-code a duration in a subscriber; read the payload.

## 3. The four rules

### Rule 1 — Register the subscription

Add a row to `registry_subscriptions` for your registry, with an
`event_pattern` of `device.stale`, `device.silent`, or `device.*`. This does
not deliver anything by itself; it is what makes your module *visible* in the
decay audit log as a listener. An unregistered subscriber is invisible
coupling.

### Rule 2 — Key your effect, not your poll

Derive the consumer identity with `idempotencyKeyOf(event)` — the `dedup_key`,
falling back to `event:<id>`. Never use the row id alone.

Then make the effect itself idempotent, so a duplicate is a no-op even if your
dedupe state is lost:

```ts
await supabaseAdmin
  .from("your_table")
  .upsert({ idempotency_key: key, /* … */ }, { onConflict: "idempotency_key" });
```

Dedupe is a cost optimisation. An idempotent write is the actual guarantee.

### Rule 3 — Cursor with overlap

`occurred_at` is not strictly monotonic across concurrent writers, so a cursor
set to the newest timestamp can skip a late insert forever. `advanceCursor`
rewinds by 30s by default. The overlap is only safe because dedupe runs on
every batch — keep both or neither.

Persist the cursor and the seen-set in **your own table**. A module-level
variable does not survive a serverless invocation.

Advance the cursor only past events you actually handled:

```ts
const safeToAdvance = report.failed.length === 0 ? events : report.handled;
```

### Rule 4 — Bounded retry, then stop

`DEFAULT_RETRY`: 5 attempts, 1s base, doubling, 60s ceiling, ±20% jitter.

- `isRetryable` refuses to retry authorisation, validation and not-found
  errors — those are contract breaks, and retrying them only burns budget.
- On `exhausted` or `rejected` the key is **not** marked seen, so a later
  replay can still deliver it. Surface it to a human; do not swallow it.
- Jitter is not decoration: every subscriber polling the same sweep interval
  would otherwise retry in lockstep.

## 4. Minimal subscriber

```ts
import {
  consumeDecayEvents,
  advanceCursor,
} from "@/modules/devices";

const { cursor, seen } = await myCheckpoint.load();
const { entries } = await listDeviceDecayAudit({
  data: { rung: "silent", limit: 100, since: cursor ?? undefined },
});

const events = entries.map((e) => ({
  id: e.eventId,
  name: e.name,
  occurredAt: e.occurredAt,
  dedupKey: e.dedupKey,
  deviceCellId: e.deviceCellId,
  entry: e,
}));

const report = await consumeDecayEvents({
  events,
  seen,
  handler: async (event) => {
    // idempotent write, keyed on event.dedupKey
  },
});

await myCheckpoint.save({
  cursor: advanceCursor(cursor, report.failed.length ? report.handled : events),
  seen: [...report.seen],
});

if (report.failed.length) {
  // needs a human — do not mark these handled
}
```

`report` gives you `handled`, `duplicates`, `failed`, and the full `attempts`
trail for your own audit surface.

## 5. Triggers

Correctness comes from the dedupe and the cursor, never from the trigger, so
any of these are valid:

| Trigger | Use when |
| --- | --- |
| Cron route under `src/routes/api/public/*` | Background modules with no UI. Verify the caller in the handler. |
| React Query `refetchInterval` | A console that is already open and watching. |
| After your own `sweepDeviceLiveness` call | You want reaction in the same cycle as detection. |

Poll no faster than the shortest configured expected interval; below that you
are only re-reading rows that cannot have changed.

## 6. Things that break the contract

- Using `occurred_at` as an exact cursor with no overlap — silently drops late inserts.
- Marking an event seen *before* the handler succeeds — silently drops on crash.
- Unbounded retries — one poison event stalls the whole subscriber.
- An unbounded seen-set — memory grows forever; use `trimSeen`.
- Hard-coded staleness durations — thresholds are per-kind policy and change.
- Reacting to `device.stale` with a destructive action — stale means *doubt*,
  not *gone*. Destructive reactions belong on `device.silent`, behind human
  approval.
