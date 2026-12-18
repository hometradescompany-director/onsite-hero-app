# Atlas Living Field Interface: next Android slice (plan only)

Nothing here is built. Each slice below needs Jarrod's explicit approval before it starts. Everything stays in the existing phone app folder inside this project; no second project, no Play Store, no upload, no paid service.

## What inspection found

1. **Slice 0 is not complete.** The fourth check (recording with the screen off) is still open, and the roadmap still records it as open.
2. **The current check is weaker than its label.** It passes as soon as any samples arrive while the app is hidden, including switching apps with the screen on. It does not prove screen-off recording.
3. **Screen-off recording may not hold as built.** The sensor listener lives in the screen-side reader, the background session only shows the notification, and nothing asks the phone to keep its processor awake. On many phones ordinary sensors stop delivering once the screen is off. This is a likely cause, not a confirmed one: it has not been tried on the Fold.
4. **Only one sensor can stream at a time.** Starting a sensor stops the previous one. Field mode needs four or more together, so the reader must change before any visual work.
5. **Samples are not kept.** They pass through a 512-sample window on the screen and are dropped. Witness mode has nothing to replay yet.
6. **"0 ms jitter" needs a second measurement.** A perfectly even hardware timestamp with a 20 ms longest gap suggests the sensor hub stamps on an ideal grid. Arrival time must be recorded beside it, so delivery delay and gaps are shown truthfully.
7. **The Witness protocol fits, with two limits.** Its record shapes (immutable originals, separate derivatives, typed absence, hash chain) suit sensor sessions. But it has no "sensor stream" kind (only photo, audio, video, document, note), and it signs with a browser feature the phone runtime lacks. Both are solved by an adapter on the phone, without changing Atlas.
8. **No drawing engine for the scene is installed.** The app has only a basic vector library, too slow for nested animated wireframes.

## Slices and gates

### Slice 0b: close the screen-off gate
- First, no build: on the installed app, start recording, turn the screen off for two minutes, return. Report what "Collected off screen" shows.
- Then tighten the check so it counts only samples taken while the screen was actually off, measured by the reader itself.
- If it fails: move the sensor listener into the background session, hold the processor awake only while the notification is showing, with a hard time limit, and stop cleanly on low battery.
- **Gate:** on the Fold, two minutes screen-off yields samples at close to the requested rate, the longest gap is reported, the notification stays visible, and stopping ends everything. Only then is Slice 0 marked complete.

### Slice L1: one acquisition pipeline, and Instrument mode
- One shared, timestamped pipeline feeding every mode: several sensors at once, each with its own bounded buffer, hardware time and arrival time, unit, coordinate frame, calibrated or uncalibrated label, and continuous or on-change label.
- Each sensor is requested individually and may be refused; a refusal is shown as a typed absence, never a blank or a guess.
- Instrument mode: raw X, Y, Z, magnitude, timestamps, units, a waveform, a frequency view limited to half the achieved rate with its resolution stated, accuracy, calibrated beside uncalibrated with the bias estimate, and gaps drawn as gaps.
- Stale data is labelled with its age; nothing is animated to look alive.
- **Gate:** four streams run together on the Fold for ten minutes with no buffer growth; a deliberately covered or refused sensor shows as absent; the frequency view refuses to show anything above the real limit.

### Slice L2: Witness mode
- Explicit "Record session" writes original samples to private storage on the phone, in bounded chunks, directly from the reader so it survives the screen sleeping.
- Explicit "Seal" fixes the original with a fingerprint and a chained record. No edit path exists afterwards.
- Replay plays a sealed session through the same pipeline, permanently labelled as replay, never as live.
- Derived views (filtered, resampled, spectrum) are stored as separate records naming their original and their transform.
- Export is a manual share of a sealed bundle. No automatic upload, no Atlas sync in this slice.
- **Gate:** replaying a sealed session twice gives identical results; changing one byte of an original is detected; a session interrupted by the phone killing the app is kept and marked incomplete, not repaired.

### Slice L3: Field mode
- Midnight blue and gold: nested wireframe tori, a luminous core, a vertical time spine, spiral trails, golden knots, and rounded sensor pills that expand into the instrument readings.
- Mappings, each visible in a legend: magnitude drives the core; the X, Y, Z vector orients the geometry; rotation drives the pose; change in magnitude sends ripples; hinge angle folds the form where the phone reports one; active streams orbit as nodes.
- A missing or stale stream dims and freezes its element with a label. No invented pulse.
- A standing line states the geometry is an illustration driven by this phone's sensors, not a reconstruction of a field in space and not a reading of a body or brain.
- Reduced motion: a still composition with numbers, no ripples or orbiting.
- Drawing runs at the screen's rate from the latest buffered values, independent of sensor rate, and pauses when hidden.
- **Gate:** smooth on the Fold folded and unfolded for five minutes without the phone heating noticeably; pulling a stream freezes only its element; reduced motion honoured.

The game tab is untouched in all slices and never receives sensor values.

## Tests

- **Known vectors:** magnitude of (3, 4, 12) is 13; a pure 5 Hz test tone sampled at 50 Hz peaks at 5 Hz and anything above 25 Hz is refused; fixed rotations give fixed poses; a field along one axis gives a fixed orientation.
- **Deterministic replay:** the same sealed session always yields the same derived values and the same scene inputs, frame by frame.
- **Invariants:** originals never change; a derivative always names one original; absence is always typed; replay and test tones can never be labelled live (checked by a test that fails if a screen imports a fixture).
- **On the phone, by Jarrod:** screen-off test, simultaneous streams, a magnet brought near (interference label), fold and unfold, notification denied, app killed mid-session, restart.
- Test tones exist only inside tests. They are not shipped in the app.

## Cost-aware approach

- Order is 0b, L1, L2, L3: the cheap, risky plumbing first, the expensive visuals last, so a failed gate stops spending early.
- All calculations are plain, testable code checked here without a phone. Each slice needs exactly one new private APK and one session on the Fold.
- I am not quoting credit figures: I have no reliable basis for them. Relative size: 0b small, L1 medium, L2 medium, L3 largest.
- L3 adds a drawing engine, which makes every later APK build slower. That is why it comes last.

## APK path

Unchanged: the existing private build recipe, release variant with a generated debug key, no secrets, receipt with SHA-256, installed by sideloading. This workspace still cannot compile Android itself, so each APK comes from that recipe.

## Risks and unknowns

- Screen-off sensor delivery on this Samsung is unproven; some sensors may only deliver with the screen on. If so, that is reported per sensor, not hidden.
- Which half of the Fold carries the magnetometer is unknown, so the frame may shift when folding. Shown as unknown until measured.
- Whether the hinge angle sensor is among the 54 is not visible in the screenshots.
- Long sessions at several streams cost battery; limits are fixed in L1 from measured drain, not assumed.
- Signing sealed records with a key held by the phone's secure hardware is desirable but unproven here; until proven, records carry a typed "signature absent" finding rather than a weaker substitute.

## Technical details

**Slice 0b**
- `expo/modules/aether-sensors/android/.../AetherSessionService.kt`: own the `SensorEventListener`; `PARTIAL_WAKE_LOCK` with timeout; battery-low stop.
- `.../AetherSensorsModule.kt`: delegate to the service; tally samples while `PowerManager.isInteractive` is false; add arrival `elapsedRealtimeNanos`.
- `.../AndroidManifest.xml`: add `WAKE_LOCK`.
- `expo/lib/aether/sample-stats.ts` (+ test): gate uses `collectedWhileScreenOff`; delivery-latency stats.
- `expo/app/(tabs)/index.tsx`, `roadmap.md`.

**Slice L1**
- Reader: multi-stream `start(streams[])` returning a per-stream outcome; per-stream ring buffers; types 1, 2, 4, 6, 9, 11, 14, 15, 16, 5 and hinge angle (36) where listed.
- New pure modules in `expo/lib/aether/`: `stream.ts` (`SensorDescriptor/v1`, `SensorSample/v1`, frame, mode, calibration), `ring-buffer.ts`, `pipeline.ts` (one source interface: live or replay), `spectrum.ts` (windowed FFT, Nyquist guard), `gaps.ts`, `frames.ts` (device to world via rotation vector), each with tests.
- Screens: `expo/app/(tabs)/index.tsx` becomes a three-mode shell using the existing `SegmentedControl`; `expo/components/aether/InstrumentView.tsx`, `Waveform.tsx`, `SpectrumView.tsx`, `SensorPill.tsx`, `StaleBadge.tsx`.

**Slice L2**
- Reader: chunked append-only binary writer in app-private files.
- `expo/lib/witness-adapter/v0_1/` (`canonical.ts`, `entry.ts`, `chain.ts`, `absence.ts`, `session.ts`): reproduces the `witness/0.1` wire format; samples carried as kind `document` with a dedicated media type, so `src/witness` is unchanged. SHA-256 via `expo-crypto`.
- Conformance test in the Atlas test suite comparing adapter output with `src/witness` on shared vectors (test-time only; no runtime import of `src/`).
- `expo/lib/aether/replay-source.ts`, `derivatives.ts`; `expo/components/aether/WitnessView.tsx`, `SessionRow.tsx`; `expo-sharing` for manual export.
- No Atlas table, route or event in this slice.

**Slice L3**
- `@shopify/react-native-skia` through the app's standard installer (chosen over a 3D engine: lighter, lower battery, and the projection maths stays plain testable code).
- `expo/lib/aether/scene-model.ts` (pure: stream state to scene parameters) and `torus-projection.ts`, with tests.
- `expo/components/aether/FieldScene.tsx`, `FieldLegend.tsx`, `TimeSpine.tsx`; colours added to `expo/global.css` and `expo/lib/theme.ts`; motion gated by `expo/lib/motion.ts`.

**Project rules:** two AGENTS.md lines when built (one acquisition pipeline for all modes; the witness adapter never imports `src/`).
