# Awhile — Design Reference

This document is a description of the app that exists in this repository, not a proposal. Product framing comes from `README.md`; behaviour, labels, values and visual identity come from the source files named in each section. Where `README.md` and `implementation.md` disagree with shipped code, **the code wins** and the conflict is called out explicitly.

## 1. Product purpose and goals

**Product name:** `awhile` (`app.json` → `expo.name`, package `app.awhile.focus`).

**Lead copy (README.md):** “A calm, private focus timer for Android. You pick a planned time; Awhile counts it down, sometimes adds a small hidden extension, and only cues you when the block truly ends. Everything stays on the device — there is no account, analytics, activity monitoring, or network access.”

**Footer copy (SettingsScreen.tsx):** “Stay a little longer.”

**Goals encoded in the repo**

1. **One cue, at the true end.** No alert, sound, haptic or toast at the planned end when a block may continue (`src/services/notifications.ts`, `src/controller/focusController.ts`). Notification copy is deliberately constant so it cannot reveal a hidden extension boundary.
2. **The extension is a surprise.** The chosen amount is never shown during the block; it is revealed only on the Result screen (`src/core/extension.ts`, `src/features/focus/ResultScreen.tsx`).
3. **Timestamp-based, not tick-accumulated.** Backgrounding or killing the app must not drift time; ended blocks are finalised on relaunch without a duplicate cue (`src/core/timer.ts`, `src/controller/lifecycle.ts`).
4. **Local-first and private.** History, preferences and learning state live in AsyncStorage. Export/import is JSON via the share sheet/document picker. No network calls, no accounts, no analytics (`src/services/dataIO.ts`, `src/store/persistence.ts`).
5. **Gentle adaptation, bounded.** Ratings can move the effective extension level by at most one notch in either direction (`src/core/profile.ts`, `src/core/extension.ts`).
6. **Portrait phones only.** `app.json` sets `orientation: "portrait"` and `ios.supportsTablet: false`.

### Source-of-truth note

`README.md` still describes an earlier product state: “Surprise Extension is off by default”, a “25% of the planned time” cap, and a `+mm:ss` “overtime” count-up. The current repository implements the opposite on all three points:

| Topic | README / implementation.md | Current code |
| --- | --- | --- |
| Default extension | Off until opt-in | `extensionEnabled: true` in `src/store/defaults.ts` |
| Cap | 25% of planned time | Per-level fractions/maxima in `src/core/extension.ts` (`EXTENSION_LEVELS`) |
| After planned time | `+mm:ss` overtime count-up | Normal countdown; hidden slices are added silently; removed from `src/core/timer.ts` and `src/features/focus/TimerScreen.tsx` |
| Reveal | Never shown | Result screen line + `Extra` metric (`ResultScreen.tsx`) |

Design decisions below follow the current code.

## 2. Native shape of the product

The data model (`src/core/types.ts`) is a **timeline**, not a task list:

- A `Session` contains one or more focus `FocusBlockRecord`s and optional `BreakRecord`s.
- A block has `plannedMs` and a secretly chosen `extensionMs`; `activeMs` is the tracked total, and `endReason` is `completed | early | hard_stop`.
- `Runtime.flow` is a discriminated union: `idle | block | result | break | ready | summary`. This union drives navigation; there is no router.
- `Insights` reads the same records through `dailySummaries`, `weekSeries`, `records`, `sessionTotals` and `shortBlockSuggestion` (`src/core/stats.ts`).

This shape determines the screen structure: **set a block → run the block → reveal the ledger → optionally rest → review the week**. The Result screen is the point where the hidden ledger becomes visible.

## 3. Critical files

| Area | Files | Responsibility |
| --- | --- | --- |
| Root / boot | `src/app/Root.tsx`, `src/app/AppGate.tsx` | Safe-area + theme providers, font loading, AsyncStorage hydration, splash hide, `onboarded ? Shell : OnboardingScreen`, root `SheetHost` above everything |
| Navigation | `src/app/Shell.tsx`, `src/app/TabBar.tsx`, `src/app/useBackHandler.ts` | Three tabs (`Focus`, `Insights`, `Settings`), full-screen `FocusFlow` takeover, single LIFO Android back stack |
| Pure domain | `src/core/types.ts`, `constants.ts`, `time.ts`, `timer.ts`, `extension.ts`, `profile.ts`, `stats.ts`, `schema.ts`, `format.ts` | Types, constants, timestamp math, extension selection/schedule, learning, statistics, export validation, formatting. No React/Expo imports. |
| State | `src/store/useAppStore.ts`, `selectors.ts`, `defaults.ts`, `persistence.ts`, `uiStore.ts`, `sheetStore.ts` | Zustand stores, transactional serialised AsyncStorage, runtime normalisation, draft label/duration/tab, one-sheet-at-a-time store |
| Side effects | `src/services/notifications.ts`, `sound.ts`, `haptics.ts`, `dataIO.ts` | Local notifications/channel, chime, haptics, JSON export/import |
| Orchestration | `src/controller/focusController.ts`, `lifecycle.ts` | The only place mixing store and services: start/pause/resume/finish, reconcile, cues, persistence ordering |
| Theme | `src/theme/tokens.ts`, `ThemeProvider.tsx`, `motion.ts`, `useReducedMotionPref.ts` | Colour tokens, theme choice + high contrast, motion durations/springs |
| Primitives | `src/ui/*` | `Screen`, `Text`, `Button`, `Chip`, `ToggleRow`, `Segmented`, `Stepper`, `TimerRing`, `TimerText`, `Sheet`, `SheetHost`, `Toast`, `Banner`, `MetricPair`, `PressableScale`, `Icon` |
| Features | `src/features/onboarding`, `src/features/focus`, `src/features/insights`, `src/features/settings` | Screens and sheet contents |
| Self-check | `scripts/check-core.ts` | Pure-domain assertions; run with `pnpm check:core` |
| Native config | `app.json` | Portrait, adaptive icon colour `#00513D`, splash colours `#F8FAF6` / `#111412`, notification colour `#00513D`, sound `chime.wav`, permissions `POST_NOTIFICATIONS`, `USE_EXACT_ALARM`, `VIBRATE` |

## 4. Visual identity

### 4.1 Colour tokens (`src/theme/tokens.ts`)

`ThemeName` is `light | dark | colorful`; `ThemeChoice` is `system | light | dark | colorful`.

| Token | Light | Dark | Colorful |
| --- | --- | --- | --- |
| `background` | `#F8FAF6` | `#111412` | `#FFF8F4` |
| `surface` | `#FFFFFF` | `#0B0F0D` | `#FFFCFA` |
| `surfaceSubtle` | `#F2F4F1` | `#1D201E` | `#FCE4D8` |
| `text` | `#191C1A` | `#E0E3E0` | `#191C1A` |
| `textSecondary` | `#3F4944` | `#BFC9C3` | `#6A2600` |
| `border` | `#BFC9C3` | `#3F4944` | `#F3C5AE` |
| `accent` | `#00513D` | `#90D4B9` | `#A14005` |
| `accentSoft` | `#DBE5DE` | `#272B29` | `#FCE0CF` |
| `onAccent` | `#FFFFFF` | `#003829` | `#FFFFFF` |
| `accentSecondary` | `#A14005` | `#FFB596` | `#00513D` |
| `success` | `#00513D` | `#90D4B9` | `#00513D` |
| `danger` / `error` | `#BA1A1A` | `#FFB4AB` | `#BA1A1A` |
| `scrim` | `rgba(0,0,0,.40)` | `rgba(0,0,0,.62)` | `rgba(40,36,58,.40)` |

The tokens follow `new-design-system/awhile_design_system.md`: Botanical Pine primary, Warm Apricot secondary, Terracotta tertiary and Muted Coral error, on warm mineral surfaces. Additional semantic fields (`surfaceLowest`, `surfaceLow`, `surfaceContainer`, `surfaceHigh`, `surfaceHighest`, `surfaceVariant`, `outline`, `outlineVariant`, `secondary*`, `tertiary*`, `error*`, `inverse*`, `brandPine`, `brandApricot`) are defined in `src/theme/tokens.ts`. High contrast blends `textSecondary` 75% toward `text` and reuses it for borders/outlines.

The icon/app accent is `#00513D` with apricot `#E8743B`. The generated icon is an **open ring** with a gap at upper-right. That ring is the visual signature; `TimerRing` and the onboarding hero echo it with a 13.5% upper-right gap and an apricot spark dot.

### 4.2 Type scale (`src/ui/Text.tsx`)

Fonts are bundled in `assets/fonts` and loaded in `AppGate.tsx`: **Alatsi** (display/headline), **Instrument Sans** (UI copy and controls), **Spline Sans Mono** (timer numerals and ledger metrics).

| Variant | Font | Size / line height | Weight | Letter spacing |
| --- | --- | --- | --- | --- |
| `timer` | Spline Sans Mono | 56 / 64 | 600 | -1.5 |
| `display` | Alatsi | 30 / 36 | 400 | -0.3 |
| `title` | Alatsi | 26 / 32 | 400 | -0.2 |
| `heading` | Instrument Sans | 20 / 26 | 600 | -0.2 |
| `body` | Instrument Sans | 16 / 24 | 400 | — |
| `label` | Instrument Sans | 15 / 20 | 600 | — |
| `meta` | Instrument Sans | 13 / 18 | 500 | 0.1 |
| `micro` | Instrument Sans | 11 / 14 | 600 | 0.8 |
| `mono` | Spline Sans Mono | 14 / 20 | 500 | — |
| `monoLarge` | Spline Sans Mono | 20 / 26 | 600 | -0.2 |

`numeric` applies `fontVariant: ['tabular-nums']`; `uppercase` applies `textTransform: 'uppercase'`. `maxFontSizeMultiplier` is 1.15 for `timer`, 1.4 otherwise. Timer numerals use fixed-width character slots in `TimerText.tsx` so digits do not move.

### 4.3 Spacing, radius, layout

NativeWind `className` carries static layout/spacing/radius/size; all colour comes from tokens via `style` (`implementation.md` §8). Common values observed in `src/ui` and `src/features`:

- Screen horizontal padding: `px-5` (20 px) for tab screens; onboarding pages use `px-6` (24 px).
- Section gaps: `gap-2` (8), `gap-3` (12), `gap-4` (16), `gap-5` (20), `gap-6` (24).
- Card padding: `p-3` (12), `p-4` (16), `p-5` (20).
- Radii: `rounded-2xl` (16), `rounded-3xl` (24), `rounded-full` (pill), sheet top corners 24.
- Controls: `Button` `h-14` (56) with a 2 px darker bottom lip on primary; `Chip` `h-11` (44); `ToggleRow` `min-h-14` card; `Segmented` `h-12` (48) with 4 px inset and outline border.
- `Screen` applies `insets.top` / `insets.bottom` per `edges`; tab screens use `['top']` because `TabBar` owns the bottom inset. Flow screens use the default `['top','bottom']`.
- Scroll content on Insights/Settings reserves `64 + insets.bottom + 24` so the tab bar never covers History/Accessibility.

### 4.4 Motion (`src/theme/motion.ts`)

- `DUR = { instant: 90, fast: 150, base: 200, slow: 320 }`
- `EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1)` — press 90 ms, ring sweep 400 ms, surface enter 220 ms
- Surface exit 150 ms uses `cubic-bezier(0.3, 0, 1, 1)`; breathe loops are 3 s ease-in-out.

Patterns in code: press scale 0.97 / opacity 0.88 (`PressableScale`), keyed-screen `FadeIn` (`Shell`, `FocusFlow`), sheet slide 220 ms + scrim fade (`Sheet`), toast fade 200 ms (`Toast`), staggered metric fade-up 60–80 ms (`SummaryScreen`, `ResultScreen`), ring `ZoomIn` 550 ms (`ResultScreen`), toggle pill spring (`ToggleRow`, `Segmented`), chart bar delay 35 ms per day (`WeekChart`), onboarding orbit/breathe/float loops and staggered entrances (`OnboardingScreen`). Every animation is gated by `useReducedMotionPref()`.

### 4.5 Component patterns (`src/ui`)

- `PressableScale` is a plain RN `Pressable` that forwards `className` to nativewind interop; haptic on press-in only.
- `Button` variants: `primary` (accent fill, `inversePrimary` bottom lip), `secondary` (surfaceVariant fill + outline border), `outline`, `text`, `danger` (error fill).
- `Chip` is a pill; selected = accent fill, `inversePrimary` bottom lip and check icon mounted only when selected.
- `ToggleRow` is a bordered card row with label/sublabel left and a 52×32 track right.
- `Segmented` is a bordered pill container with a measured accent slide pill.
- `Sheet` is root-hosted, bottom-anchored, self-measuring, scrollable, max height `windowHeight * 0.9`, keyboard lift via translateY; `centered` variant for the Finish confirm.
- `TimerRing` is `react-native-svg` with a 13.5% upper-right gap, round caps, thick stroke and an apricot spark dot; `TimerText` supplies fixed-width Spline Sans Mono digits.

### 4.6 Icons and typography details

Icons are Feather from `@expo/vector-icons`, loaded before first render in `AppGate.tsx` so they never flash blank. Observed labels include `clock`, `plus-circle`, `shuffle`, `shield`, `star`, `check`, `chevron-right`, `more-horizontal`, `info`, `bar-chart-2`, `sliders`, `lock`, `heart`, `monitor`, `sun`, `moon`, `share`, `alert-circle`, `play`, `pause`, `x`, `minus`, `plus`.

## 5. Product rules, labels and values

### 5.1 Defaults (`src/store/defaults.ts`)

`onboarded: false`, `theme: 'system'`, `extensionEnabled: true`, `extensionLevel: 'intense'`, `extensionMaxMin: null` (“Off”), `hardStop: { mode: 'off' }`, `sound: true`, `haptics: true`, `keepAwake: true`, `reduceMotion: false`, `highContrast: false`, `lastDurationMin: 25`.

### 5.2 Durations (`src/core/constants.ts`)

`DURATION_PRESETS_MIN = [15, 25, 45, 60]`; `MIN_DURATION_MIN = 1`; `MAX_DURATION_MIN = 720`. `BREAK_PRESETS_MIN = [5, 10, 15]`. `EXTENSION_MAX_OPTIONS_MIN = [15, 30, 60, 90]`. `LABEL_MAX_LENGTH = 40`. `MIN_TRACKED_MS_TO_KEEP = 5_000`.

Custom duration sheet (`src/features/focus/CustomDurationSheet.tsx`) uses quick-add `[+5, +10, +15, +30]`, quick-set `[10, 20, 30, 50, 90, 120]`, live `formatDuration` preview, and buttons **Set** / **Set & Start**.

### 5.3 Extension engine (`src/core/extension.ts`)

| Level | Fraction of planned | Absolute max | No-extension chance | Tier weights |
| --- | --- | --- | --- | --- |
| Standard | 0.5 | 30 min | 15% | 25 / 30 / 25 / 15 / 5 |
| Intense (default) | 1.0 | 60 min | 5% | 10 / 20 / 30 / 25 / 15 |
| Extreme | 1.5 | 90 min | 0% | 5 / 15 / 30 / 30 / 20 |

Tier fractions of the ceiling: `[0.15, 0.30, 0.50, 0.75, 1.00]`; minutes = `max(1, round(ceiling × fraction))`, duplicates merged. Ceiling is clamped by `extensionMaxMin` (default `null`) and by a time-based hard stop. `hardStop: { mode: 'noExtend' }` forces the ceiling to zero.

The chosen total is split by `extensionSchedule()` into **five-second slices** placed at pseudo-random points between 5% and 95% of the planned block, with a minimum gap of up to 10 s so reveals do not cluster; schedules are capped at 240 slices. The schedule is derived deterministically from `block.id`, so it survives restarts. The visible countdown is `plannedMs - activeMs + revealedSlices`; it never switches to a `+` display.

### 5.4 Learning (`src/core/profile.ts`)

`VALUE = { liked: 1, okay: 0, too_much: -1.5 }`, `WINDOW = 10`, `DECAY = 0.85`, `MIN_RATINGS = 3`. `step` is clamped to `[-1, 1]` (`STEP_MIN`, `STEP_MAX`). “Skip” records `rating: null` and never calls `applyRating`. Settings row: **Reset personalisation** → “This restores the default extension learning. Your history stays.”

### 5.5 Alerts (`src/services/notifications.ts`)

- Completion: title `Focus block complete`, body `Nice work. Open Awhile to wrap up.`
- Break end: title `Break's over`, body `Ready when you are.`
- Test: title `Test alert`, body `If you can see this, completion alerts work on this device.`, scheduled 5 s out.
- Android channel `Focus complete`, importance HIGH, sound `chime.wav` when `prefs.sound`, vibration `[0, 220, 120, 220]` when `prefs.haptics`.
- Permission is requested at the end of onboarding and from **Send test alert in 5 seconds**, never from Start.

### 5.6 Import/export (`src/services/dataIO.ts`, `src/core/schema.ts`)

Export filename `awhile-export-YYYY-MM-DD.json`, MIME `application/json`, dialog title `Export Awhile data`. Schema version `2`.

Exact messages: `This file is not a valid Awhile backup.`, `This backup was made by a newer version of Awhile.`, `This file could not be read.`, `No file was selected.`, `Import cancelled.`, `Sharing is not available on this device.`, `Could not export your data. Please try again.`

Import sheet copy: `Found {sessions} sessions, {blocks} blocks and {breaks} breaks.` and, when applicable, `{droppedBlocks} blocks were skipped because their session was missing.` Actions: **Merge with current data**, **Replace current data**, **Cancel**.

### 5.7 Persistence (`src/store/persistence.ts`)

Keys: `awhile.v1.core`, `awhile.v1.history`, corrupt quarantine prefix `awhile.v1.corrupt.`. Writes are queued and serialised; `flushPersist()` forces the pending snapshot. Migration v1→v2 forces `extensionEnabled: true` once and ignores the old cap.

## 6. Design principles derived from the code

1. **The ring is the hero.** On Home it sweeps to a full circle on mount/duration change; on Timer it fills as `activeMs / target`. Numerals sit in a fixed-width inner box (`size * 0.72`) with stable per-character slots.
2. **Rest before motion.** Calm backgrounds, generous pill radii and token-derived surfaces; motion is short, eased and always optional.
3. **Ledger, not countdown.** The Result screen is where `Planned`, `Tracked focus` and `Extra` are reconciled. Insights extends that ledger across a week.
4. **One surface at a time.** Sheets are root-hosted and modal; Android Back closes the top sheet before the screen.
5. **Never reveal the boundary early.** No `up to X` copy, no planned-end cue, and constant notification text.
6. **Phones, portrait, safe-area aware.** Single-column layouts, bottom-pinned primary actions, scroll reserved for tab bars.
