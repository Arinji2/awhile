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
| Native config | `app.json` | Portrait, adaptive icon colour `#477B63`, splash colours `#F7F8F5` / `#090C0B`, notification colour `#477B63`, sound `chime.wav`, permissions `POST_NOTIFICATIONS`, `USE_EXACT_ALARM`, `VIBRATE` |

## 4. Visual identity

### 4.1 Colour tokens (`src/theme/tokens.ts`)

`ThemeName` is `light | dark | colorful`; `ThemeChoice` is `system | light | dark | colorful`.

| Token | Light | Dark | Colorful |
| --- | --- | --- | --- |
| `background` | `#F7F8F5` | `#090C0B` | `#F4F1FA` |
| `surface` | `#FFFFFF` | `#141A17` | `#FFFFFF` |
| `surfaceSubtle` | `#EEF1ED` | `#1D2521` | `#EBE5F5` |
| `text` | `#17201B` | `#F1F5F1` | `#28243A` |
| `textSecondary` | `#5B675F` | `#A3AFA7` | `#6A647D` |
| `border` | `#DCE3DD` | `#2C3831` | `#DCD5E9` |
| `accent` | `#477B63` | `#9BC7A8` | `#7767C9` |
| `accentSoft` | `#E4EEE7` | `#1E3327` | `#EAE5F8` |
| `onAccent` | `#FFFFFF` | `#0A1410` | `#FFFFFF` |
| `accentSecondary` | `#477B63` | `#9BC7A8` | `#E49A78` |
| `success` | `#477B63` | `#9BC7A8` | `#53866B` |
| `danger` | `#B84C48` | `#F08B82` | `#B84C48` |
| `scrim` | `rgba(23,32,27,.40)` | `rgba(0,0,0,.62)` | `rgba(40,36,58,.40)` |

High contrast (`applyHighContrast`) blends `textSecondary` 75% toward `text` and uses that blended value for `border`.

The icon/app accent `#477B63` is repeated in `app.json` for the adaptive icon and notification colour. The generated icon is an **open ring** with a gap at upper-right (`implementation.md` §5; `scripts/generate-assets.js`). That ring is the visual signature; screen rings and the onboarding hero echo it.

### 4.2 Type scale (`src/ui/Text.tsx`)

| Variant | Size | Weight | Letter spacing | Default colour |
| --- | --- | --- | --- | --- |
| `timer` | 64 | 500 | -1 | `t.text` |
| `title` | 28 | 600 | -0.4 | `t.text` |
| `heading` | 19 | 600 | -0.2 | `t.text` |
| `body` | 16 | 400 | — | `t.text` |
| `label` | 15 | 600 | — | `t.text` |
| `meta` | 13 | 500 | — | `t.textSecondary` |
| `micro` | 11 | 500 | 1 | `t.text` |

`numeric` applies `fontVariant: ['tabular-nums']`; `uppercase` applies `textTransform: 'uppercase'`. `maxFontSizeMultiplier` is 1.15 for `timer`, 1.4 otherwise. Timer numerals bypass this variant and use fixed-width character slots in `TimerText.tsx` so digits do not move.

### 4.3 Spacing, radius, layout

NativeWind `className` carries static layout/spacing/radius/size; all colour comes from tokens via `style` (`implementation.md` §8). Common values observed in `src/ui` and `src/features`:

- Screen horizontal padding: `px-5` (20 px) for tab screens; onboarding pages use `px-6` (24 px).
- Section gaps: `gap-2` (8), `gap-3` (12), `gap-4` (16), `gap-5` (20), `gap-6` (24).
- Card padding: `p-3` (12), `p-4` (16), `p-5` (20).
- Radii: `rounded-2xl` (16), `rounded-3xl` (24), `rounded-full` (pill), sheet top corners 24.
- Controls: `Button` `h-14` (56) / `min-h-12`, `Chip` `h-12`, `ToggleRow` `min-h-14`, `Segmented` `h-14` with 4 px inset.
- `Screen` applies `insets.top` / `insets.bottom` per `edges`; tab screens use `['top']` because `TabBar` owns the bottom inset. Flow screens use the default `['top','bottom']`.
- Scroll content on Insights/Settings reserves `64 + insets.bottom + 24` so the tab bar never covers History/Accessibility.

### 4.4 Motion (`src/theme/motion.ts`)

- `DUR = { instant: 90, fast: 150, base: 200, slow: 320 }`
- `SPRING_PRESS = { damping: 18, stiffness: 320, mass: 0.6 }`
- `SPRING_SHEET = { damping: 26, stiffness: 300, mass: 0.8 }`
- `EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1)`

Patterns in code: press scale 0.97 / opacity 0.88 (`PressableScale`), keyed-screen `FadeIn` (`Shell`, `FocusFlow`), sheet slide 220 ms + scrim fade (`Sheet`), toast fade 200 ms (`Toast`), staggered metric fade-up 60 ms (`SummaryScreen`, `ResultScreen`), toggle pill spring (`ToggleRow`, `Segmented`), chart bar delay 35 ms per day (`WeekChart`), onboarding hero breathing/orbit and staggered entrances (`OnboardingScreen`). Every animation is gated by `useReducedMotionPref()`.

### 4.5 Component patterns (`src/ui`)

- `PressableScale` is a plain RN `Pressable` that forwards `className` to nativewind interop; haptic on press-in only.
- `Button` variants: `primary` (accent fill/onAccent text), `secondary` (accentSoft fill), `outline` (border), `text`, `danger`.
- `Chip` is a pill; selected = accent fill, check icon mounted only when selected.
- `ToggleRow` is a row with label/sublabel left and a 52×32 track right.
- `Segmented` is a pill container with a measured accent slide pill.
- `Sheet` is root-hosted, bottom-anchored, self-measuring, scrollable, max height `windowHeight * 0.9`, keyboard lift via translateY; `centered` variant for the Finish confirm.
- `TimerRing` is `react-native-svg` with an animated stroke-dash arc; `TimerText` supplies fixed-width digits.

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
