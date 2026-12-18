# Aether Genesis: private Android APK

Status on 2026-12-18: the build path is written and its first two stages were run here. **No APK has been compiled yet**, so there is no file, size or SHA-256 to quote. Do not treat any APK as coming from this project unless it carries the receipt described below.

| Fact | Value | How it is known |
| --- | --- | --- |
| Package ID | `app.atlasproject.bjdpjq` | `expo/app.json`, confirmed in the generated `android/app/build.gradle` |
| Version | `0.1.0` (version code 1) | `expo/app.json` |
| Minimum Android | 8.0 (API 26) | generated `gradle.properties` |
| Signing | Android debug key from the generated project, no secrets | generated `build.gradle`: release and debug both use `signingConfigs.debug` |
| Sensor reader linked | yes | `expo-modules-autolinking resolve` lists `expo.modules.aethersensors.AetherSensorsModule` |

## What was run, and what was not

- Run here: phone app logic tests (19 pass), type check, lint, `expo prebuild --platform android`, module autolinking.
- Not run anywhere yet: the Gradle compile. This workspace has no Java and no Android SDK. The Kotlin sensor reader has therefore never been compiled, and a first compile may fail and need fixes.
- Not run anywhere yet: install, launch and the four sensor checks on a physical phone.

## Build path A: GitHub Actions

Workflow: `.github/workflows/aether-android-apk.yml`. It runs when a change under `expo/` reaches `main`, or by hand from the Actions tab ("Aether Genesis private Android APK" then "Run workflow"). It needs no secrets and uploads nothing to a store.

Output: an artifact named `aether-genesis-private-apk`, kept 30 days, holding

- `aether-genesis-<version>-<commit>-standalone-private.apk`
- the matching `.sha256`
- `receipt.txt`: package ID, version, SDK levels, permissions, signing certificate, test results and the run link. The same receipt is printed on the run's summary page.

## Build path B: any computer with JDK 17 and the Android SDK

```sh
cd expo
bun install --frozen-lockfile
bun test lib
bunx expo prebuild --platform android --no-install --clean
cd android
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
sha256sum app/build/outputs/apk/release/app-release.apk
```

`assembleDebug` also works, but for this app it produces a developer shell that only opens while a computer serves the code, so it is not the file to hand to a tester.

## Installing on the phone

1. Download the artifact zip from the run and unzip it. Compare the APK's SHA-256 with the receipt.
2. Copy the `.apk` to the phone (USB, or your own private storage), open it from the Files app, and allow that app to install unknown apps when Android asks. Play Protect may ask to scan a debug-signed app; that is expected.
3. With a cable instead: `adb install -r aether-genesis-*.apk`.

A later build installs over an earlier one because the debug key is the same. An install from a different source with the same package ID (for example Lovable's own Install button) is signed differently: uninstall one before installing the other.

## What the app contains

- Node: lists this phone's real sensors and reads the magnetic field through the native reader. Where the reader is missing it says so; nothing is simulated.
- Game: a seeded text trading game that works with no sensors, connection or personal data, saved on the phone.
- Not included: device identity, sealed evidence chain, sending receipts to Atlas, external Bluetooth sensors.
