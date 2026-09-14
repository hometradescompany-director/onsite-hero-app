---
name: atlas-heartbeat
description: Keep the Atlas memory suite live by pulsing its members at meaningful transitions, detecting stalled, orphaned and unresolved handoffs, and recording attributable liveness receipts without inventing background agency.
---

# Atlas Heartbeat

Use when the memory suite must remain coordinated across a long task, connector interruption, pause, handoff, compaction, resumption or closure.

Heartbeat is the pulse across the suite. It does not own a second event stream, memory store, scheduler, permission system or consciousness claim. Derive liveness from the newest witnessed transition already present in episodic memory or the provider's observable event history.

## Liveness contract

Use Atlas's canonical ladder:

- **live** — a required member completed or acknowledged its current transition;
- **idle** — no transition is due, but the member remains addressable;
- **stale** — an expected handoff is overdue;
- **silent** — repeated opportunities to acknowledge or recover produced no observable pulse;
- **never_seen** — no attributable pulse exists.

A missing interval or unavailable telemetry is **unobserved**, never healthy. Human silence is not decay.

## Pulse cycle

1. Resolve the current objective, authorised actor and participating suite members.
2. Read each member's last meaningful event and expected next handoff.
3. Derive liveness without creating a parallel timestamp or status store.
4. Pulse at task start, meaningful transition, handoff, blockage, resumption and closure. Do not manufacture activity merely to refresh a clock.
5. Detect stalled handoffs, orphaned outputs, unresolved event chains, dropped decisions and connector state changes.
6. Name the smallest next transition and its owner. Heartbeat may request work; it cannot grant permission or perform an unauthorised mutation.
7. Ask Memory Witness to record pulse identity, source event, prior and current rung, expected recipient, blockage, connector standing, cost when observable and reconstruction route.
8. Append outcomes through Episodic Memory; let Working Memory refresh the active projection and Continuity coordinate the next cycle.

## Connector liveness

Keep these states distinct: available, unavailable, authorisation required, permission expired, denied, rate-limited and standing unknown. Never interpret a repeated permission prompt as proof that the connector or its data ceased to exist. Never silently reauthorise. Surface the smallest current human action only when the task actually needs the connector.

## Incubation

Incubation is a governed state, not a separate memory store or duplicate worker. When a pulse finds unresolved architecture, premature work, an orphaned candidate or a required pause:

1. preserve the item as a candidate with provenance and a wake condition;
2. consult the target's canonical Incubation Protocol before permitting new work;
3. distinguish deliberate incubation from stalled or silent execution;
4. do no hidden external work while waiting;
5. pulse again only on an observable event, authorised schedule or explicit resumption.

For Atlas, the canonical incubation owner remains `src/modules/incubation`. Heartbeat observes its declared judgement; it does not rewrite or infer that state.

## Stop conditions

Stop and expose the standing when authority is missing, a connector requires renewed permission, the next owner cannot be resolved, the source event is unavailable, or continued pulsing would only simulate activity.

## Suite contract

- Working memory owns the bounded active projection.
- Episodic memory owns immutable experience records.
- Semantic memory owns qualified reusable meaning derived from evidence.
- Procedural memory owns executable methods and their validation state.
- Memory Witness records every promotion, retrieval, compaction, supersession, omission and pulse.
- Atlas Heartbeat owns suite liveness projection and handoff pulses, not source memory.
- Semantic Gravity compresses task context into stable relational coordinates without erasing source events.
- Atlas Continuity coordinates the cycle without rewriting history.

Preserve identity, event time, observation time, source, authority, permission, confidence, supersession and typed absence. Liveness proves only an observed transition under the declared policy. It does not prove factual truth, consciousness or personality-level agency.

## Atlas Windows embodiment

This installed embodiment runs inside Atlas.

- Use Windows-safe paths and commands when operating on the user's Atlas checkout.
- Use local files, repositories and approved connectors; never read credentials into memory receipts.
- Treat local files and caches as observations unless Atlas explicitly declares them canonical.
- Preserve platform paths, offline export and reconstruction.
- Derive liveness from Atlas events and the canonical auditability heartbeat; use local or authorised scheduled triggers only.
- Defer incubation judgement to `src/modules/incubation`; distinguish deliberate incubation from stalled execution.
- Keep provider telemetry typed as unavailable when it cannot be observed.
- Preserve the suite doctrine exactly; target mechanics may not alter ownership, authority or evidence standing.

Source of truth remains Skills Foundry. Do not edit this installed copy independently; replace it through a versioned Foundry export.
