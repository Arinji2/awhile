# Awhile

A calm, private focus timer for Android. You pick a planned time; Awhile counts it down, sometimes adds a small hidden extension, and only cues you when the block truly ends. Everything stays on the device — there is no account, analytics, activity monitoring, or network access.

## Run it

This is an Expo development build (not Expo Go).

```bash
pnpm i
npx expo run:android
```

For day-to-day development you can also use `pnpm start`. Portrait phones only on native.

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

## Android testing notes

1. Enable USB debugging, then run `pnpm i && npx expo run:android`.
2. The first **Start focus** prompts for notification permission (Android 13+). Allow it.
3. In Settings, use **Send test alert in 5 seconds**, then lock the phone. If it arrives late or never: Settings → Apps → Awhile → Battery → **Unrestricted**, and ensure _Alarms & reminders_ is allowed. Aggressive OEM battery savers (Xiaomi, Oppo, Samsung "sleeping apps") can delay alerts; force-stopped apps never receive scheduled alerts — that is an OS rule.
4. Background test: start a 1-minute block with extension on and lock the screen. Verify there is **no alert at 1:00**, one cue at the true end, and that unlocking shows the Result screen with correct times.
5. Kill test: start a block, swipe the app away, wait past the end, reopen. You should see the Result screen with correct times and no duplicate cue.
6. Rotate the phone and check large-font settings on the Timer screen. The app is portrait-only and layouts must not clip.

## Project structure

```
src/
  app/           root, boot gate, shell, tab bar, Android back handling
  core/          pure TypeScript: types, time, timer math, extension, stats, schema
  store/         zustand stores, selectors, transactional AsyncStorage persistence
  services/      notifications, audio, haptics, import/export side effects
  controller/    the only place that mixes store and services
  theme/         tokens, theme provider, motion presets
  ui/            reusable themed primitives
  features/      onboarding, focus flow, insights, settings
scripts/         asset generation and the core self-check
```
