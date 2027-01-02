# Aether Genesis — Node 26 + Hermes local runtime (incubation)
 
Incubate → Strategise → Plan → Change → Verify.

Base Hero commit: `eb7981e2c3a8c95491c1daef3815ca46107ad644`.
Hermes is the actual Python-based read-only Atlas CLI from
`hometradescompany-director/atlas@495016551eddc12ebf252964ee008563c76c6451`,
`scripts/hermes/`. The bridge checks SHA-256 for the three required upstream
files before using them. It does not vendor or rewrite Hermes, preserve cloud
credentials in the APK, or import Atlas web/runtime internals.

## What this slice does

The Android **Runtime** tab calls a Node.js 26 sidecar running on the user's own
Termux or WSL environment. Node is not embedded in the APK. The sidecar
is intentionally a separate process so the operator controls its lifecycle.
It binds only to `127.0.0.1:18787`, uses an ephemeral 256-bit session token
entered locally, and allows three fixed observations: Node version/platform/
uptime and SHA-256 self-test; Atlas doctor; Hermes documentation/tool map.
No freeform commands, arbitrary destinations, provider requests, credentials,
automatic escalation, device enrolment, cloud dispatch or Atlas spine writes.
The app refuses redirects, limits responses, never polls and does not persist
the token. HTTP is permitted only for loopback on Android. This is a local
development/testing bridge, not a multi-user network authentication service.
Do not expose its port outside loopback or share the session token.

Local Witness observations are appended to
`~/.local/state/aether-genesis/witness.jsonl`, mode 0600, synced to disk.
They contain an opaque receipt ID, timestamp, operation, actual Node version,
outcome and SHA-256 of the payload; no token or raw observation is stored.
A receipt failure blocks a successful observation response. These are local
receipts, not canonical Atlas spine events or independent attestations.

## Termux / WSL commissioning

Use an existing trusted local checkout of Hero and the pinned Atlas source.
Keep private machine observations local. From Hero, confirm the runtime first:

```sh
node --version                 # must be v26.x.y
python3 --version              # required only for Hermes
export AETHER_TEST_HERMES_ROOT=/path/to/pinned/atlas/scripts/hermes
node --test expo/runtime/aether-node/bridge.test.mjs
node expo/runtime/aether-node/bridge.mjs "$AETHER_TEST_HERMES_ROOT"
```

The path is an operator-supplied trusted checkout, not an APK or HTTP argument.
For WSL, an authorized connected Android device may use
`adb reverse tcp:18787 tcp:18787` from the ADB host that can reach the sidecar's
loopback. Verify forwarding and remove it at the end of the session using
`adb reverse --remove tcp:18787`. Termux on the phone requires no ADB
forwarding. If Python or the pinned Hermes source is missing, start without
the path and only the local Node observation will be available. Start the
sidecar directly, copy its token locally into Aether's Runtime tab, and stop
the process to revoke the session.

## APK and device acceptance

Use the existing `.github/workflows/aether-android-apk.yml` standalone
release-variant private-build workflow on the exact reviewed branch. The
documented local JDK/SDK prebuild path may be used for an engineering compile
check, but do not claim an official test APK without the workflow receipt.
Do not add signing secrets, deploy to a store, or merge unverified code.

Acceptance gates:
- Run the Node sidecar tests under actual Node 26 with authentic Hermes files.
- Expo typecheck/lint, prebuild, verify both native modules in autolinking,
  and compile the standalone APK; preserve artifact hash and signing receipt.
- On the Fold verify installation, original sensor/Game tabs, runtime tab,
  correct Node version, Atlas doctor and Hermes map with local receipt IDs,
  wrong-token refusal, disconnected/unavailable state, and receipt-file entries.
- Keep all observations local; no promotion until the exact-head build and
  physical-device acceptance are confirmed.

## Initial engineering evidence

The initial development sandbox reported Node 24.24.0, not Node 26; WSL and
Termux could not be contacted via Desktop Commander. A compatibility test
against the pinned authentic Hermes files is not proof of Node 26 or Android
commissioning. No APK was compiled in this sandbox. The prior APK artifact
is not a build of these changes.

Compatibility evidence, 2027-01-02:
- Node 24.24.0: bridge tests 7 passed, 0 failed, 0 skipped, using the exact
  three SHA-256-pinned upstream Hermes files (real Python doctor and map).
- Node 24 TypeScript stripping: three equivalent parser checks passed, covering
  valid responses, rejected malformed responses, and explicit unavailability.
  The committed Bun tests have not been run here.
- Production startup on Node 24 exited 1 as designed.
- Plugin JavaScript syntax checked. Android prebuild, Kotlin compilation, Expo
  typecheck/lint, Node 26 execution, WSL/Termux execution and phone acceptance
  remain unverified. No Lovable build credits used.
