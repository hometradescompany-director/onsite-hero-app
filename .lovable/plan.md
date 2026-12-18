# Ātman / Aether: Genesis — Android architecture plan (plan only, nothing built)

Read-only inspection of Atlas at commit `f5587c55`. Nothing was edited, scaffolded, deployed or spent.

## 1. Findings that change the brief

1. **Toolchain is Expo (React Native), not Capacitor.** The only phone-app path this platform offers is an Expo app. Capacitor would wrap the web app in a WebView and is the wrong base for a sensor node. Fully native Kotlin is the strongest technical fit for Yin but cannot be built or previewed here.
2. **A raw downloadable APK is not confirmed.** Documented delivery is the in-editor phone preview, link-installed device builds and Google Play builds. Whether a sideloadable `.apk` file is handed over is unverified; slice 0 settles it.
3. **Custom Kotlin is plausible but unproven for our needs.** Lovable's own guidance builds a local Android module from `<app>/modules/` on native rebuild, so the mechanism exists. Foreground service, WorkManager, BLE, hardware-backed keys and raw sensor access through that mechanism are all unverified.
4. **"In this project" conflicts with "independent, no changes to Atlas main".** A phone app added here lands in an `expo/` folder inside the Atlas repository. Independence needs a separate project, which only you can create. This is the one decision the plan turns on (section 9).
5. **Atlas is in declared `incubation` posture** (`src/modules/incubation/state.ts`, since 2026-08-05): new modules, routes, tables and registries are forbidden without explicit human override. Slice 1 is therefore designed to need zero Atlas code changes.
6. **None of the new names exist in Atlas source** (Aether, Ātman, Ichinen, Kairos: 0 files; Holoñata: 4 doc mentions, no code). Every faculty, spoke and the 10×10×10×3 model is proposed, not observed.
7. **Physics limit, stated up front:** a phone magnetometer resolves roughly microtesla; neural magnetic fields are many orders of magnitude smaller. Yin measures the ambient field and device motion. The app must say so in its UI.
8. **I cannot verify credit cost per slice.** I will not invent numbers; section 8 uses gates instead.

## 2. Reuse inventory (observed in source)

| Need | Existing Atlas asset | How to reuse |
|---|---|---|
| Tamper-evident evidence, device identity, typed absence | `src/witness/` (`protocol/`, `core/chain.ts`, `core/identity.ts`, `core/bundle.ts`, `sdk.ts`): append-only SHA-256 chain, ECDSA P-256 device key, device id derived from public key, eight absence kinds | Strongest reuse. Protocol + core are pure; storage (`indexeddb-store.ts`) is replaced by an encrypted SQLite store behind the same `store.ts` interface |
| Read-only observation boundary, real vs synthetic | `src/modules/eyes/contracts/observation-adapter.v1.ts` (no write verb; `synthetic_fixture` is a distinct method), `standing.ts` (`observed/derived/asserted/inferred/unknown`) | Reuse standing as-is. Sensor methods are **not** in the v1 union, so define `SensorObservation/v1` beside it, not by widening v1 |
| Event transport, idempotency, privacy | `src/modules/gateway/lib/event-ingest.ts` (`atlas-event/v1`: consumer-owned UUID idempotency, `occurred_at` ≠ arrival order, forbidden location/PII fields), route `src/routes/api/public/v1/events.ts`, token + capability checks in `pipeline.server.ts` / `capability.ts` | Use unchanged for session receipts. Never for raw samples |
| Swarm node hand-off | `src/contracts/atlas-swarm-handoff/v1` (`atlas.work.requested` / `swarm.work.result`, result is evidence not command) | Node may answer bounded work requests later; not slice 1 |
| Heartbeat ladder | `src/modules/auditability/lib/heartbeat.ts` (pure, clock passed in: live/idle/stale/silent/never_seen) | Copy the pure derivation for on-device self-reporting |
| Device registry, revocation | `public.devices` (`public_key`, `capabilities[]`, status `registered/trusted/revoked/lost`), `src/modules/devices/lib/` | Registration is admin-only and done by you in Atlas by hand. `recordDeviceHeartbeat` is a server function and unusable from a phone |
| Deterministic simulation | `src/modules/halo/simulation.ts` (`seededRandom`, mulberry32, pure) | Pattern reuse for the game kernel |
| Replay without rewriting history | `src/modules/epistemic-middleware/lib/replay.ts` | Pattern for Echo comparison |
| Product independence | `src/contracts/atlas-host-contract.v1.ts` (guest runs with no Atlas present), `src/contracts/product-federation/v0`, `src/library/boundary.ts` (default-deny barrel) | Aether is declared as a guest/federation entry with edge state `declared` |

Not found: any "Repeatability" module (only incidental mentions), BLE, sensor or mobile code.

## 3. Module graph

```text
                 kernel (pure TypeScript, no I/O, no clock, no random)
   ┌──────────────┬───────────────┬──────────────┬─────────────┐
   │ semantic     │ signal graph  │ witness      │ game sim    │
   │ invariants   │ (Altar/Loom)  │ (chain, sign)│ (Yang)      │
   └──────┬───────┴───────┬───────┴──────┬───────┴──────┬──────┘
          │               │              │              │
   ┌──────┴───────────────┴──────┐  ┌────┴──────┐  ┌────┴──────┐
   │ Yin ports: Eyes, Pulse,     │  │ evidence  │  │ save/     │
   │ Anchor, session lifecycle   │  │ store     │  │ replay    │
   └──────┬──────────────────────┘  └────┬──────┘  └───────────┘
   Kotlin sensor module (thin)      encrypted SQLite
          │                              │
          └──────── sync outbox ─────────┴──► atlas-event/v1 (receipts only)
```

Rules: Yang never imports Yin. Yin never imports Yang. The only crossing is an explicit, labelled, bounded `SensorToGameMapping` that the player switches on, and it produces game input only, never rewards.

## 4. Typed contracts (proposed, versioned, owned by Aether)

- `SensorDescriptor/v1`: type, vendor, range, resolution, min/max delay, wake-up flag, reporting mode, `provenance: "hardware" | "synthetic_fixture"`.
- `SensorSample/v1`: sensor id, values + SI unit, `elapsedRealtimeNanos`, wall time (advisory), accuracy, device-frame orientation, calibration ref or typed absence, uncertainty, provenance.
- `ObservationSession/v1`: consent record, sensors, requested vs achieved rate, dropped count, gaps (typed), battery/thermal at start/stop, stop reason.
- `SessionReceipt/v1`: session id, Witness chain head, sample count, content digest. This is the only thing synced upstream in slice 1.
- `SignalGraph/v1`: nodes typed as observation / transform / interpretation / expression / verification; a transform must declare bounds; an interpretation carries standing, never `observed`.
- `GameCommand/v1` and `GameState/v1`: seed, turn, ledger of commands, state hash.
- Events (via existing ingest, namespaced `aether.*`): `aether.node.registered`, `aether.node.heartbeat`, `aether.session.sealed`, `aether.session.revoked`. Opaque refs only.

## 5. Deterministic simulation (Yang slice 1)

Pure reducer `step(state, command) -> state`; one seeded generator; integer arithmetic only; no wall clock; content tables versioned. A save is `seed + content version + command log`; replay must reproduce the identical state hash on phone and in tests. Turn loop borrows the structure of classic trading games (travel, market, encounter, risk), with original fantasy/educational content. State composition starts small: a handful of modes with weighted co-presence, not 3,000 materialised states.

## 6. Storage, sync, security

- Local-first encrypted SQLite; key in Android Keystore. Raw samples stay on the device by default.
- Bounded ring buffer per sensor with explicit overflow recorded as a typed gap.
- Outbox with consumer-owned UUIDs, so retries are idempotent against the existing ingest.
- Device key signs every Witness entry; revocation is `devices.status = revoked` in Atlas, checked on sync.
- Connection grants nothing: the gateway token carries one narrow capability (write own `aether.*` events).

## 7. Android lifecycle and permissions

| Capability | Permission | Denied behaviour |
|---|---|---|
| Motion, field, pressure, light | none at ordinary rates; `HIGH_SAMPLING_RATE_SENSORS` above 200 Hz | n/a |
| Active session | `FOREGROUND_SERVICE` (+ typed variant), `POST_NOTIFICATIONS` | no notification allowed means no background session; screen-on only |
| Deferred sync | WorkManager, network constraint | stays queued |
| BLE EEG/EMG/HRV | `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT` | adapter listed as unavailable |
| Acoustic features | `RECORD_AUDIO`, off by default, features only, no raw audio stored | feature absent, typed |

Process death: session marked `interrupted`, gap typed, never back-filled. Reboot: no auto-resume; user restarts. Battery/thermal ceilings stop the session with a recorded reason.

## 8. Slices, acceptance and gates

**Slice 0 — feasibility spike (gate before anything else).** Empty app with one Kotlin module that lists sensors and streams the magnetometer with hardware timestamps under a foreground notification. Pass only if it installs and runs on your physical phone. If it fails, stop and choose between a reduced Yin on stock Expo sensors or fully native Kotlin outside Lovable.

**Slice 1 — real end-to-end loop.** Node identity + sensor discovery + one consented session + sealed Witness chain + receipt delivered to Atlas + playable text game with save/replay, sensors optional. No BLE, no audio, no Altar editor.

**Slice 2 — Anchor calibration, Echo/replay, Altar graph (read-only presets), offline replay, WorkManager.** Then BLE adapters and interactive gameplay, after you supply precise references for "Tulsa Turtles" and "VR Defender"; I found neither in the source and will not guess.

Executable invariants (run in tests, no device needed): synthetic samples can never carry `hardware` provenance; an interpretation can never be stored as `observed`; a halt is recorded distinctly from convergence; unknown vocabulary stays unresolved rather than mapped; conflicting evidence is retained, not overwritten; permission without execution emits no effect; a sensor mapping cannot change rewards; same seed + commands gives the same hash; a broken chain link is detected; replayed sync creates no duplicate.

Physical-device checks (you, on a phone; I cannot do these): sensor list matches the handset, notification visible throughout, session survives screen-off, kill and reboot produce typed gaps, permission denial degrades cleanly, airplane-mode session syncs once later.

**Credit gates:** approve slice 0 alone; I report actual spend when it ends; you approve slice 1 against the remaining budget. No slice starts on an estimate.

## 9. Decision needed from you

- **A. Separate project (recommended).** True independence; contracts shared as pinned, hash-checked copies with a conformance test. You create the project; Atlas is untouched.
- **B. `expo/` folder inside this project.** Fastest start, but it lives in the Atlas repository and needs your explicit incubation override.

## 10. Risks and challenges to the brief

- "One APK, two halves" doubles review surface; a store reviewer may treat sensor + wellbeing language as a health app. Keep claims observational.
- The vocabulary is large relative to slice 1. Only Eyes, Pulse, Witness, Admin and the game need to exist first; naming the rest in code before it works is the overgrowth failure mode.
- Sensor "synchronisation" on Android means a shared monotonic clock, not simultaneous sampling; the contract must say so.
- Unknown: handset model, Android version, BLE device models, Google Play intent, and whether Swarm-Home-Hub accepts node registration (not readable from here).
