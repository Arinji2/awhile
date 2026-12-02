# Awhile

A calm, local-first focus timer for Android, iOS, and the web. You pick a planned time; Awhile counts it down, sometimes adds a small hidden extension, and only cues you when the block truly ends. Local sessions remain private and require no account. Optional shared timers use the Go service only for room coordination.

## Run it

This is an Expo development build (not Expo Go). Run the app from `app/`:

```bash
cd app
pnpm i
cp .env.example .env
npx expo run:android
```

For day-to-day development you can also use `pnpm start`. Portrait phones only on native.

## Native builds and releases

Awhile does not use EAS. Native packages are built on GitHub-hosted runners by
`.github/workflows/build.yml`:

- A push to `main` (or the current `master` branch) builds both platforms.
- The workflow can also be started manually from **Actions → Native release
  builds → Run workflow**.
- Every successful run publishes a GitHub Release tagged
  `v<version>-build.<run>` with the Android APK and iOS IPA attached. The same
  files are kept as workflow artifacts for 14 days.

| Platform | Release asset | Type |
| --- | --- | --- |
| Android | `awhile-<version>-build.<n>-android.apk` | Release APK, debug-signed |
| iOS | `awhile-<version>-build.<n>-ios-unsigned.ipa` | Unsigned device build |

Set the API endpoints used in packaged builds under **Settings → Secrets and
variables → Actions → Variables**: `AWHILE_API_URL` and `AWHILE_JOIN_URL`.
The workflow falls back to `https://api-awhile.arinji.com` and
`https://awhile.arinji.com/join`.

### Versioning

- `app/app.json` (`expo.version`) is the marketing version. Bump it, together
  with `package.json`, from `app/`:

  ```bash
  pnpm version:bump 1.1.0
  ```

- CI sets `expo.ios.buildNumber` and `expo.android.versionCode` from the GitHub
  Actions run number before running `expo prebuild`, so every push gets a higher
  native build number. Do not edit those values by hand.
- Release tags use `v<version>-build.<run>` (for example
  `v1.0.0-build.42`). Commit and push the version bump to `main` to start the
  next version line.

### Install a release

1. Open the repository's **Releases** page and pick the build you want.
2. **Android:** download the `.apk`, allow "Install unknown apps" for your file
   manager or browser, and open the file. If a previous build used a different
   signature, uninstall the old app first.
3. **iOS:** download the `.ipa`. It is built for a physical device, not the
   simulator, and it is **unsigned**, so iOS will not install it directly.
   Re-sign it with your own Apple ID or development team using Sideloadly,
   AltStore, SideStore, or Xcode, then install. A free Apple ID signature
   expires after seven days; reload it with the same tool.

### Signing

Production signing is intentionally not configured for either platform.

- **Android:** the release APK uses the throwaway debug keystore that Expo's
  generated Gradle project creates on the CI runner. It is sideloadable, but it
  cannot be uploaded to Google Play or used to update a Play-signed install. No
  keystore or signing secrets are stored in this repository.
- **iOS:** `xcodebuild` runs with `CODE_SIGNING_ALLOWED=NO`, so the IPA is fully
  unsigned. No certificates, provisioning profiles, or Apple developer
  credentials are stored in this repository.

If you need store-ready artifacts later, add your own signing credentials as
GitHub Actions secrets and extend the workflow. The current pipeline is meant
for development and sideloaded test builds.

To build the same packages locally (macOS and Xcode are required for iOS):

```bash
cd app
pnpm i
pnpm build:android   # APK in android/app/build/outputs/apk/release/
pnpm build:ios       # unsigned .app under ios/build/Build/Products/Release-iphoneos/
```

### Environment

Expo loads `EXPO_PUBLIC_*` values from `app/.env`. Copy `app/.env.example` to `app/.env` and set:

- `EXPO_PUBLIC_AWHILE_API_URL` — URL of the Go backend.
- `EXPO_PUBLIC_AWHILE_JOIN_URL` — public base URL used in shared links and QR codes.

Production builds use:

- API: `https://api-awhile.arinji.com`
- Join links: `https://awhile.arinji.com/join`

For local development, keep `EXPO_PUBLIC_AWHILE_API_URL=http://localhost:8080`. On a physical Android device, `localhost` points to the phone; use the development computer's LAN address instead, such as `http://192.168.1.10:8080`, or a deployed HTTPS service.

### Multiplayer backend

The backend is a small Go HTTP service backed by SQLite. It stores shared rooms, participants, immutable timer rules, and ordered room events. No login is required; invite URLs are opaque bearer tokens and each installation creates a local random client ID.

```bash
cd backend
cp .env.example .env
go run .
```

The backend reads `AWHILE_DB` and `AWHILE_ADDR` from `backend/.env`. The default development address is `0.0.0.0:8080`, which allows devices on the same LAN to connect.

## Web / PWA

```bash
pnpm web                         # dev server
npx expo export --platform web   # production bundle in dist/
```

The web app is a full-screen, installable PWA (manifest, icons, service worker). At widths of 1024 px and above it uses a laptop layout with a persistent side navigation; narrower windows keep the mobile phone layout. On web, background notifications are unavailable — completion still plays the in-app chime and haptics while the tab is open.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm check:core
```

`pnpm check:core` runs the pure-domain self-check (extension distribution, timer math, rating bounds, stats, export parsing) and exits non-zero on failure.

Generated assets can be rebuilt with `pnpm assets`. A native config sanity check is available with `pnpm prebuild` (the generated `android/` directory is git-ignored).

## How it works

- **Sessions** contain one or more focus blocks and optional breaks. Breaks never count as focus time.
- **Surprise Extension** is off by default. When on, one small extension is drawn at block start, bounded by your cap, 25% of the planned time, and any hard stop. The chosen amount is never shown.
- There is **no alert at the planned end** when a block may continue. One completion cue (sound + haptics in the app, one local notification in the background) happens at the true end.
- Timers are timestamp-based, so backgrounding or killing the app does not drift time. A block that ended while the app was closed is finalised on relaunch without a duplicate cue.
- History, preferences, and learning state live in AsyncStorage. Export writes a JSON file to the share sheet; import can merge or replace it.

## Shared timers

From the Focus screen, **Start shared timer** creates and starts a room using the host's selected rules. Awhile displays the invite URL, opens the native share sheet, and renders a QR code. Other devices can paste the URL, scan it with the Android camera, or open it directly. Android deep-link handling is configured for `/join/<token>` links; a native rebuild is required after changing the link configuration.

The server chooses one canonical start and end timestamp. Clients convert server time to their local clock and continue using the existing timestamp-based timer math, so backgrounding or short network interruptions do not make the countdown drift. Joined rooms are cached locally, and waiting rooms are polled until the host starts them.

Multiplayer currently supports room creation, joining, host-only start, shared rules, QR/link sharing, reconnect-friendly snapshots, and ordered start events. It does not yet synchronize pause, resume, or finish commands, and a brand-new join still requires network access. The in-app QR camera scanner is not included; the Android system camera/browser handles QR links.

## Android testing notes

1. Enable USB debugging, then run `pnpm i && npx expo run:android`.
2. The first **Start focus** prompts for notification permission (Android 13+). Allow it.
3. In Settings, use **Send test alert in 5 seconds**, then lock the phone. If it arrives late or never: Settings → Apps → Awhile → Battery → **Unrestricted**, and ensure _Alarms & reminders_ is allowed. Aggressive OEM battery savers (Xiaomi, Oppo, Samsung "sleeping apps") can delay alerts; force-stopped apps never receive scheduled alerts — that is an OS rule.
4. Background test: start a 1-minute block with extension on and lock the screen. Verify there is **no alert at 1:00**, one cue at the true end, and that unlocking shows the Result screen with correct times.
5. Kill test: start a block, swipe the app away, wait past the end, reopen. You should see the Result screen with correct times and no duplicate cue.
6. Rotate the phone and check large-font settings on the Timer screen. The app is portrait-only and layouts must not clip.
7. For multiplayer, start the backend, configure `app/.env` with the host computer's LAN IP, build the Android app, then join the displayed QR/link from a second device.

## Project structure

```
.github/workflows/build.yml   GitHub-hosted Android/iOS release builds
app/
  app.json         Expo config; marketing version lives here
  src/
    app/           root, boot gate, shell, tab bar, Android back handling
    core/          pure TypeScript: types, time, timer math, extension, stats, schema
    store/         zustand stores, selectors, transactional AsyncStorage persistence
    services/      notifications, audio, haptics, import/export side effects
    controller/    the only place that mixes store and services
    shared/        multiplayer API, room cache, client identity, and shared timer adapter
    theme/         tokens, theme provider, motion presets
    ui/            reusable themed primitives
    features/      onboarding, focus flow, insights, settings
  scripts/         asset generation, the core self-check, and CI version stamping

backend/
  main.go        Go HTTP API, SQLite schema, room lifecycle, and event log
  main_test.go   backend room and HTTP lifecycle tests
```
