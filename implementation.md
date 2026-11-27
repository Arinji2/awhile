# Awhile — Implementation Plan (for DeepSeek)

> **You are the engineer.** Build the complete app described here, phase by phase, committing after each phase. This file is the single source of truth. Read all of it once before writing code. Where this file gives code, use it as written (it has been designed for correctness). Where it gives a spec, implement it fully — no stubs, no TODOs, no placeholder screens.

---

## 0. Operating rules (read first)

1. **Work in the 9 phases in §14, in order.** After each phase: run the gates, fix every error, then `git commit` with the given message. Do **not** stop between phases to ask questions. Only stop at the end, or if genuinely blocked (then say exactly what blocked you).
2. **Gates before every commit** (all must pass):
   ```bash
   pnpm typecheck      # tsc --noEmit, zero errors
   pnpm lint           # eslint + prettier check; run `pnpm format` first to auto-fix
   ```
   From Phase 1 onward also run `pnpm check:core` (pure-logic self-check, §6.7).
3. **Write complete files.** Never output "…rest unchanged". Keep every file under ~250 lines; split if larger.
4. **Never guess a library API.** Dependencies are newer than your training data (Expo SDK 56, React Native 0.85, React 19.2, Reanimated 4, TypeScript 6). Before using any Expo/RN library API for the first time, open its types in `node_modules/<pkg>/build/*.d.ts` (or `lib/typescript`) and match them exactly. If a call in this document disagrees with the installed types, **the installed types win** — adapt silently and keep the behaviour.
5. **Install dependencies only with** `npx expo install <pkgs>` (it picks SDK-compatible versions). Use `pnpm add` only for pure-JS packages (`zustand`, `zod`) and `pnpm add -D` for dev tools. Never hardcode versions by hand. Do not touch the pinned `react`, `react-native`, `expo`, `react-native-reanimated`, `react-native-worklets` versions.
6. **Strict TypeScript.** No `any`, no `@ts-ignore` (the one existing in `nativewind-env.d.ts` stays), no non-null `!` unless a comment proves safety. Use discriminated unions, `readonly` where natural, exhaustive `switch` with a `never` check. Path alias `@/*` → `src/*` for everything under `src/`; inside `src/core/**` use **relative imports only** (so the self-check can run under plain Node).
7. **Layering is law** (imports flow downward only):
   `core` (pure TS) ← `store` ← `services` ← `controller` ← `features`/`ui`/`app`.
   `core` imports nothing from React/Expo. `ui` (primitives) never imports `store`.
8. **Styling rule.** NativeWind `className` for static **layout/spacing/radius/size** (e.g. `flex-1 px-5 rounded-2xl`). **All theme colours come from the theme tokens through the `style` prop** — never use `dark:` variants, never build class names dynamically (use full literal strings in ternaries). Animated (Reanimated) views take `style`, not `className`.
9. **No telemetry, no network calls, no accounts, no analytics.** The app makes zero network requests.
10. **Commit style:** Conventional Commits exactly as listed per phase. Use `git add -A && git commit -m "…"`. If `.git` doesn't exist, run `git init` first and commit the existing repo as `chore: initial scaffold` before Phase 0.

---

## 1. Product in one paragraph

**Awhile** is a local-first focus timer for Android + iOS (Android is the primary test target). The user picks a duration and presses Start. If **Surprise Extension** is on, the app privately picks a small bounded extra time for that block. At the planned end it emits **no sound, haptic, notification, or toast** — the display quietly flips to a count-up `+mm:ss` ("overtime"). The only completion cue is at the real end. Pause and Finish are always available. After extra time, the user rates it (Liked it / It was okay / Too much / Skip) and a small deterministic on-device rules engine gently adapts future extensions. Everything is private, on-device; export/import JSON for backup. Tone: calm, warm, precise, never preachy. Feel: snappy, tactile, satisfying, minimal.

**Locked product decisions (do not revisit):**

- No auth, no accounts, no cloud, no sync. Import/Export JSON only.
- Navigation: 3 bottom tabs (**Focus, Insights, Settings**). The Focus tab is a _flow_ that takes over the screen (tab bar hidden) while a block/result/break/summary is active.
- Surprise Extension is **off until the user opts in** (during onboarding or via the Home toggle).
- Portrait only, phones only (`supportsTablet: false`).
- Custom lightweight navigation (state-driven), **not** expo-router / react-navigation — fewer moving parts, faster transitions.
- Development build, **not Expo Go** (custom notification sound + native modules). Run with `npx expo run:android`.

---

## 2. Tech stack

Existing (keep): Expo ~56, React Native 0.85.3, React 19.2.3, TypeScript, NativeWind **4.2.7** (Tailwind 3.4), Reanimated 4.3.1, react-native-worklets, safe-area-context, expo-status-bar, expo-splash-screen, ESLint 9 flat config, Prettier (printWidth 100, single quotes, tailwind plugin), pnpm.

Add via `npx expo install`:
`expo-notifications expo-haptics expo-audio expo-file-system expo-sharing expo-document-picker expo-keep-awake expo-system-ui expo-font expo-constants @react-native-async-storage/async-storage react-native-svg @expo/vector-icons`

Add via pnpm: `pnpm add zustand zod` and `pnpm add -D tsx`.

**Pin NativeWind:** in `package.json` change `"nativewind": "latest"` → `"^4.2.7"` (the config is v4/Tailwind 3; `latest` could jump to an incompatible major).

Icons: Feather set from `@expo/vector-icons` (rounded line style). Fonts must be loaded before first render (§9.1) so icons never flash blank.

---

## 3. Existing repo fixes (Phase 0 does all of these)

| File                 | Change                                                                                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`       | Pin nativewind `^4.2.7`. Add scripts: `"typecheck": "tsc --noEmit"`, `"check:core": "tsx scripts/check-core.ts"`, `"assets": "node scripts/generate-assets.js"`. Keep everything else. |
| `tsconfig.json`      | Keep as is; add `"noFallthroughCasesInSwitch": true, "noUnusedLocals": true` to `compilerOptions`.                                                                                     |
| `tailwind.config.js` | `content: ['./App.tsx', './src/**/*.{ts,tsx}']` (the current globs miss `src/`).                                                                                                       |
| `app.json`           | See §4.                                                                                                                                                                                |
| `App.tsx`            | Replace with thin entry (§9.1).                                                                                                                                                        |
| `components/`        | **Delete** the template folder (`ScreenContent`, `EditScreenInfo`).                                                                                                                    |
| `.gitignore`         | Append `.env*`, `*.log`, `coverage/`.                                                                                                                                                  |
| `assets/`            | **Does not exist yet** but `app.json` references it → generate with `scripts/generate-assets.js` (§5).                                                                                 |

Entry stays `"main": "node_modules/expo/AppEntry.js"`. Only if Metro fails to resolve `../../App`, switch to `index.ts` with `registerRootComponent(App)` and `"main": "index.ts"`.

---

## 4. `app.json` (final)

```json
{
  "expo": {
    "name": "awhile",
    "slug": "awhile",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "automatic",
    "assetBundlePatterns": ["**/*"],
    "experiments": { "tsconfigPaths": true },
    "web": { "favicon": "./assets/favicon.png" },
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "app.awhile.focus"
    },
    "android": {
      "package": "app.awhile.focus",
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#477B63"
      },
      "permissions": ["USE_EXACT_ALARM", "VIBRATE"]
    },
    "plugins": [
      [
        "expo-splash-screen",
        {
          "image": "./assets/splash.png",
          "backgroundColor": "#F7F8F5",
          "imageWidth": 160,
          "dark": { "image": "./assets/splash-dark.png", "backgroundColor": "#090C0B" }
        }
      ],
      [
        "expo-notifications",
        {
          "icon": "./assets/notification-icon.png",
          "color": "#477B63",
          "sounds": ["./assets/sounds/chime.wav"]
        }
      ],
      "expo-sharing",
      "expo-document-picker",
      "expo-audio"
    ]
  }
}
```

If any plugin option above is rejected by the installed plugin schema (check each plugin's `plugin/build/*.d.ts`), drop only that option, keep the rest. After `npx expo prebuild --clean` verify `android/app/src/main/AndroidManifest.xml` contains `POST_NOTIFICATIONS` and `USE_EXACT_ALARM`; add `"POST_NOTIFICATIONS"` to `android.permissions` if missing.

---

## 5. Generated assets — `scripts/generate-assets.js` (pure Node, zero deps)

Write a Node script (uses only `fs`, `path`, `zlib`) that writes:

| File                           | Spec                                                                                                                                                                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/icon.png`              | 1024×1024. Background `#477B63`. An **open ring** (stroke 84px, radius 270px, centred) in `#F7F8F5`, 300° arc, the 60° gap centred at upper-right (angle −45° from +x, y up). Round ends.                                                               |
| `assets/adaptive-icon.png`     | 1024×1024 **transparent** background, same ring but radius 230, stroke 72 (inside Android's 66% safe zone). Ring colour `#F7F8F5`.                                                                                                                      |
| `assets/splash.png`            | 1024×1024 transparent, ring radius 300 stroke 64, colour `#477B63`.                                                                                                                                                                                     |
| `assets/splash-dark.png`       | same, colour `#9BC7A8`.                                                                                                                                                                                                                                 |
| `assets/favicon.png`           | 48×48, `icon` design scaled.                                                                                                                                                                                                                            |
| `assets/notification-icon.png` | 96×96 **white (#FFFFFF) on transparent**, ring radius 34 stroke 10, same gap. (Android requires monochrome.)                                                                                                                                            |
| `assets/sounds/chime.wav`      | 44.1 kHz, 16-bit, mono, ~1.1 s. Two soft sine notes (E5 659.25 Hz at t=0, A5 880 Hz at t=0.22 s), each with 8 ms attack and exponential decay (τ≈0.25 s), amplitude ≈0.35, 2nd partial at 0.15 amplitude for warmth. Standard 44-byte RIFF/WAVE header. |

Implementation notes: PNG encoder = signature + IHDR + IDAT (`zlib.deflateSync` of scanlines with filter byte 0) + IEND, with a CRC32 table implemented locally. Rasterise with **4×4 supersampling** for anti-aliasing: for each pixel compute coverage of "annulus ∩ angular range" using distance from centre and `atan2`; draw round end caps as filled circles at the two arc endpoints. Run `pnpm assets` and commit the generated files.

---

## 6. Core domain (`src/core/*`, pure TypeScript, relative imports only)

### 6.1 Folder tree (entire `src/`)

```
src/
  app/            Root.tsx  AppGate.tsx  Shell.tsx  TabBar.tsx  useBackHandler.ts
  core/           types.ts  constants.ts  time.ts  extension.ts  profile.ts  timer.ts  stats.ts  schema.ts  format.ts
  store/          useAppStore.ts  persistence.ts  defaults.ts  selectors.ts  uiStore.ts
  services/       notifications.ts  sound.ts  haptics.ts  dataIO.ts
  controller/     focusController.ts  lifecycle.ts
  theme/          tokens.ts  ThemeProvider.tsx  motion.ts  useReducedMotionPref.ts
  ui/             Screen.tsx  Text.tsx  Button.tsx  PressableScale.tsx  Chip.tsx  ToggleRow.tsx
                  Segmented.tsx  Sheet.tsx  Icon.tsx  TimerRing.tsx  MetricPair.tsx  Stepper.tsx
                  Banner.tsx  useKeyboardHeight.ts
  features/
    onboarding/   OnboardingScreen.tsx
    focus/        FocusFlow.tsx  HomeScreen.tsx  TimerScreen.tsx  ResultScreen.tsx
                  BreakScreen.tsx  ReadyScreen.tsx  SummaryScreen.tsx
                  CustomDurationSheet.tsx  ExtensionInfoSheet.tsx  FinishSheet.tsx
                  BreakSheet.tsx  LabelSheet.tsx
    insights/     InsightsScreen.tsx  WeekChart.tsx  HistoryList.tsx  RecordsCard.tsx
    settings/     SettingsScreen.tsx  HardStopSheet.tsx  ConfirmSheet.tsx  ImportSheet.tsx
scripts/          generate-assets.js  check-core.ts
assets/           (generated)
```

### 6.2 `core/types.ts`

```ts
export type Rating = 'liked' | 'okay' | 'too_much';
export type EndReason = 'completed' | 'early' | 'hard_stop';
export type ThemeChoice = 'system' | 'light' | 'dark' | 'colorful';
export type ThemeName = 'light' | 'dark' | 'colorful';
export type ExtensionStyle = 'gentle' | 'standard' | 'more';
export type HardStop =
  | { readonly mode: 'off' }
  | { readonly mode: 'noExtend' }
  | { readonly mode: 'time'; readonly minutesOfDay: number }; // 0..1439

export interface Prefs {
  onboarded: boolean;
  theme: ThemeChoice;
  extensionEnabled: boolean; // default false until user opts in
  extensionStyle: ExtensionStyle; // default 'standard'
  extensionCapMin: number; // user cap, default 20 (also global max)
  hardStop: HardStop; // default { mode: 'off' }
  sound: boolean; // default true
  haptics: boolean; // default true
  keepAwake: boolean; // default true
  reduceMotion: boolean; // app-level override, ORed with system setting
  highContrast: boolean;
  lastDurationMin: number; // default 25
}

export interface RatingEvent {
  readonly rating: Rating;
  readonly at: number;
} // newest first in profile
export interface LearningProfile {
  step: number;
  ratings: RatingEvent[];
} // step ∈ [-3, 2]

export interface Session {
  id: string;
  startedAt: number;
  endedAt: number | null;
  label: string;
}

export interface FocusBlockRecord {
  id: string;
  sessionId: string;
  plannedMs: number;
  startedAt: number;
  endedAt: number;
  activeMs: number; // tracked focus time (excludes pauses/breaks)
  pausedMs: number;
  extensionEnabled: boolean;
  extensionSelectedMs: number; // hidden during block; stored for export only, never shown in UI
  endReason: EndReason;
  rating: Rating | null;
  ratedAt: number | null;
}

export interface BreakRecord {
  id: string;
  sessionId: string;
  startedAt: number;
  endedAt: number;
  plannedMs: number | null; // null = untimed
  durationMs: number;
}

export interface PauseInterval {
  start: number;
  end: number | null;
}

export interface ActiveBlock {
  id: string;
  sessionId: string;
  plannedMs: number;
  extensionMs: number; // HIDDEN. Never render, never log, never put in a notification.
  ceilingMs: number; // max possible extension for this block — display only ("up to X min")
  extensionEnabled: boolean;
  startedAt: number;
  status: 'running' | 'paused';
  activeMsAccrued: number; // active time banked before lastResumedAt
  lastResumedAt: number | null; // wall-clock start of current running segment; null when paused
  pauses: PauseInterval[];
  hardStopAt: number | null; // absolute wall-clock ms
}

export interface ActiveBreak {
  id: string;
  sessionId: string;
  startedAt: number;
  plannedMs: number | null;
}

export type Flow =
  | { kind: 'idle' }
  | { kind: 'block' }
  | { kind: 'result'; blockId: string }
  | { kind: 'break' }
  | { kind: 'ready' }
  | { kind: 'summary'; sessionId: string };

export interface Runtime {
  flow: Flow;
  sessionId: string | null;
  block: ActiveBlock | null; // non-null ⇔ flow.kind === 'block'
  breakState: ActiveBreak | null; // non-null ⇔ flow.kind === 'break'
}
```

### 6.3 `core/constants.ts`

```ts
export const SCHEMA_VERSION = 1;
export const MS = { second: 1000, minute: 60_000, hour: 3_600_000, day: 86_400_000 } as const;
export const DURATION_PRESETS_MIN = [15, 25, 45, 60] as const;
export const MIN_DURATION_MIN = 1;
export const MAX_DURATION_MIN = 240;
export const BREAK_PRESETS_MIN = [5, 10, 15] as const; // plus "Untimed"; none preselected
export const EXTENSION_CAP_OPTIONS_MIN = [3, 5, 10, 15, 20] as const;
export const GLOBAL_MAX_EXTENSION_MIN = 20;
export const EXTENSION_FRACTION_OF_PLANNED = 0.25;
export const MIN_TRACKED_MS_TO_KEEP = 5_000; // shorter early-finished blocks are discarded
export const LABEL_MAX_LENGTH = 40;
export const STEP_MIN = -3;
export const STEP_MAX = 2;
```

### 6.4 `core/extension.ts` — reference implementation (use as written)

```ts
import type { ExtensionStyle, HardStop, LearningProfile, Prefs } from './types';
import {
  EXTENSION_FRACTION_OF_PLANNED,
  GLOBAL_MAX_EXTENSION_MIN,
  MS,
  STEP_MAX,
  STEP_MIN,
} from './constants';

export const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Duration-based ceiling: min(25% of planned, 20 min), rounded down to whole minutes. */
export function baseCeilingMin(plannedMin: number): number {
  return Math.floor(Math.min(plannedMin * EXTENSION_FRACTION_OF_PLANNED, GLOBAL_MAX_EXTENSION_MIN));
}

export interface CeilingInput {
  plannedMs: number;
  userCapMin: number;
  hardStop: HardStop;
  hardStopAt: number | null; // resolved absolute time when hardStop.mode === 'time'
  startedAt: number;
}

/** Final ceiling in whole minutes. Never negative. */
export function computeCeilingMin(i: CeilingInput): number {
  if (i.hardStop.mode === 'noExtend') return 0;
  let c = Math.min(baseCeilingMin(i.plannedMs / MS.minute), i.userCapMin);
  if (i.hardStop.mode === 'time' && i.hardStopAt !== null) {
    const roomMin = Math.floor((i.hardStopAt - i.startedAt - i.plannedMs) / MS.minute);
    c = Math.min(c, roomMin);
  }
  return Math.max(0, c);
}

export interface WeightedOutcome {
  readonly minutes: number;
  readonly pct: number;
}

const BASE_TIER_FRACTIONS = [0.2, 1 / 3, 8 / 15, 0.8] as const; // 3,5,8,12 min at a 15 min ceiling
const BASE_TIER_WEIGHTS = [25, 20, 15, 5] as const;
const ZERO_PCT_BY_STEP = [60, 50, 42, 35, 30, 25] as const; // index = step + 3

const STYLE_OFFSET: Record<ExtensionStyle, number> = { gentle: -1, standard: 0, more: 1 };

export function effectiveStep(profile: LearningProfile, style: ExtensionStyle): number {
  return clamp(profile.step + STYLE_OFFSET[style], STEP_MIN, STEP_MAX);
}

/** Distribution always contains {minutes: 0}. Percentages sum to 100. */
export function buildDistribution(ceilingMin: number, step: number): WeightedOutcome[] {
  if (ceilingMin < 1) return [{ minutes: 0, pct: 100 }];
  const s = clamp(Math.round(step), STEP_MIN, STEP_MAX);
  const zeroPct = ZERO_PCT_BY_STEP[s + 3] ?? 35;
  const tierCount = s <= -3 ? 2 : s === -2 ? 3 : 4;
  const weights = BASE_TIER_WEIGHTS.slice(0, tierCount);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const merged = new Map<number, number>();
  weights.forEach((w, idx) => {
    const frac = BASE_TIER_FRACTIONS[idx] ?? 0.2;
    const minutes = Math.min(ceilingMin, Math.max(1, Math.round(ceilingMin * frac)));
    merged.set(minutes, (merged.get(minutes) ?? 0) + ((100 - zeroPct) * w) / weightSum);
  });
  const out: WeightedOutcome[] = [{ minutes: 0, pct: zeroPct }];
  [...merged.entries()]
    .sort((a, b) => a[0] - b[0])
    .forEach(([minutes, pct]) => out.push({ minutes, pct }));
  return out;
}

/** One draw, once per block, at block start. `rng` returns [0,1). */
export function pickExtensionMs(dist: readonly WeightedOutcome[], rng: () => number): number {
  const total = dist.reduce((s, o) => s + o.pct, 0);
  let r = rng() * total;
  for (const o of dist) {
    if (r < o.pct) return o.minutes * MS.minute;
    r -= o.pct;
  }
  return 0;
}

export interface Selection {
  extensionMs: number;
  ceilingMs: number;
}

export function selectExtension(args: {
  plannedMs: number;
  prefs: Pick<Prefs, 'extensionEnabled' | 'extensionStyle' | 'extensionCapMin' | 'hardStop'>;
  profile: LearningProfile;
  hardStopAt: number | null;
  startedAt: number;
  rng: () => number;
}): Selection {
  if (!args.prefs.extensionEnabled) return { extensionMs: 0, ceilingMs: 0 };
  const ceilingMin = computeCeilingMin({
    plannedMs: args.plannedMs,
    userCapMin: args.prefs.extensionCapMin,
    hardStop: args.prefs.hardStop,
    hardStopAt: args.hardStopAt,
    startedAt: args.startedAt,
  });
  const dist = buildDistribution(
    ceilingMin,
    effectiveStep(args.profile, args.prefs.extensionStyle)
  );
  return { extensionMs: pickExtensionMs(dist, args.rng), ceilingMs: ceilingMin * MS.minute };
}
```

### 6.5 `core/profile.ts` — adaptation (use as written)

```ts
import type { LearningProfile, Rating } from './types';
import { STEP_MAX, STEP_MIN } from './constants';
import { clamp } from './extension';

export const DEFAULT_PROFILE: LearningProfile = { step: 0, ratings: [] };
const WINDOW = 10; // recent-history window
const DECAY = 0.85; // older ratings matter less
const MIN_RATINGS = 3; // no change until this many explicit ratings
const VALUE: Record<Rating, number> = { liked: 1, okay: 0, too_much: -1.5 }; // "too much" weighs more (safety)

/** Newest-first ratings. Moves `step` by at most 1 per event. "Skip" never calls this. */
export function applyRating(profile: LearningProfile, rating: Rating, at: number): LearningProfile {
  const ratings = [{ rating, at }, ...profile.ratings].slice(0, 30);
  if (ratings.length < MIN_RATINGS || rating === 'okay') return { step: profile.step, ratings };
  const score = ratings.slice(0, WINDOW).reduce((s, r, i) => s + VALUE[r.rating] * DECAY ** i, 0);
  const target = clamp(Math.trunc(score / 1.5), STEP_MIN, STEP_MAX);
  return { step: profile.step + clamp(target - profile.step, -1, 1), ratings };
}
```

Rules enforced: block sequence number is never an input; early finishes never change the profile; skip = no update; "Reset learning" restores `DEFAULT_PROFILE`.

### 6.6 `core/timer.ts` — timestamp-based timer math (use as written)

The source of truth is **persisted timestamps**, never an in-memory countdown. Active time = `activeMsAccrued` + (now − `lastResumedAt`) while running.

```ts
import type { ActiveBlock, EndReason } from './types';

export type Phase = 'focus' | 'overtime' | 'done';
export interface TimerSnapshot {
  phase: Phase;
  activeMs: number;
  remainingMs: number; // time left until planned end (0 in overtime)
  overtimeMs: number; // time past planned end
  progress: number; // 0..1 of planned duration
  endReason: Exclude<EndReason, 'early'> | null; // set only when phase === 'done'
  endedAt: number | null;
}

export const targetMs = (b: ActiveBlock): number => b.plannedMs + b.extensionMs;

export function activeMsAt(b: ActiveBlock, now: number): number {
  const live =
    b.status === 'running' && b.lastResumedAt !== null ? Math.max(0, now - b.lastResumedAt) : 0;
  return Math.min(targetMs(b), b.activeMsAccrued + live);
}

function done(
  b: ActiveBlock,
  active: number,
  reason: 'completed' | 'hard_stop',
  at: number
): TimerSnapshot {
  return {
    phase: 'done',
    activeMs: active,
    remainingMs: 0,
    overtimeMs: Math.max(0, active - b.plannedMs),
    progress: 1,
    endReason: reason,
    endedAt: at,
  };
}

export function snapshot(b: ActiveBlock, now: number): TimerSnapshot {
  const target = targetMs(b);
  const hs = b.hardStopAt;
  if (b.status === 'running' && b.lastResumedAt !== null) {
    const naturalEnd = b.lastResumedAt + (target - b.activeMsAccrued);
    const end = hs !== null ? Math.min(naturalEnd, hs) : naturalEnd;
    if (now >= end) {
      const hitHardStop = hs !== null && hs < naturalEnd;
      const active = hitHardStop
        ? Math.min(target, b.activeMsAccrued + Math.max(0, hs - b.lastResumedAt))
        : target;
      return done(b, active, hitHardStop ? 'hard_stop' : 'completed', end);
    }
  } else if (hs !== null && now >= hs) {
    return done(b, b.activeMsAccrued, 'hard_stop', hs); // paused past the hard stop
  }
  const activeMs = activeMsAt(b, now);
  return {
    phase: activeMs < b.plannedMs ? 'focus' : 'overtime',
    activeMs,
    remainingMs: Math.max(0, b.plannedMs - activeMs),
    overtimeMs: Math.max(0, activeMs - b.plannedMs),
    progress: Math.min(1, activeMs / b.plannedMs),
    endReason: null,
    endedAt: null,
  };
}

/** Wall-clock time the completion cue should fire, or null when paused. */
export function scheduledEndAt(b: ActiveBlock): number | null {
  if (b.status !== 'running' || b.lastResumedAt === null) return null;
  const natural = b.lastResumedAt + (targetMs(b) - b.activeMsAccrued);
  return b.hardStopAt !== null ? Math.min(natural, b.hardStopAt) : natural;
}

export function pauseBlock(b: ActiveBlock, now: number): ActiveBlock {
  if (b.status !== 'running') return b;
  return {
    ...b,
    status: 'paused',
    activeMsAccrued: activeMsAt(b, now),
    lastResumedAt: null,
    pauses: [...b.pauses, { start: now, end: null }],
  };
}

export function resumeBlock(b: ActiveBlock, now: number): ActiveBlock {
  if (b.status !== 'paused') return b;
  const pauses = b.pauses.map((p) => (p.end === null ? { ...p, end: now } : p));
  return { ...b, status: 'running', lastResumedAt: now, pauses };
}

export function pausedMsTotal(b: ActiveBlock, until: number): number {
  return b.pauses.reduce((s, p) => s + Math.max(0, (p.end ?? until) - p.start), 0);
}
```

### 6.7 Other core modules + `scripts/check-core.ts`

- `core/time.ts`: `dayKey(ts)` (local `YYYY-MM-DD` from local getters), `startOfDay(ts)`, `startOfWeek(ts)` (**Monday** start), `nextOccurrence(minutesOfDay, now)` (next local clock time strictly after `now`; today if still ahead else tomorrow), `minutesOfDay(ts)`, `formatClockTime(minutesOfDay)` (uses device 12/24h? → just `HH:MM` 24-hour).
- `core/format.ts`: `formatClock(ms)` → `mm:ss`, or `h:mm:ss` if ≥ 1 h; for a **countdown pass `Math.ceil(ms/1000)`** seconds; overtime `formatOvertime(ms)` → `+mm:ss` (floor). `formatDuration(ms)` → `2h 21m`, `45m`, `0m`, `<1m` for 1–59 s. `formatMinutes(n)`. `spokenDuration(ms)` → "42 minutes 18 seconds" for screen readers.
- `core/stats.ts` (all pure, take arrays): `dailySummaries(blocks, sessions)` → `Map<dayKey, {focusMs, plannedMs, extraMs, blockCount, sessionCount}>` where a block belongs to the day of its `startedAt`; `weekSeries(daily, weekStart)` → 7 entries; `typicalBlockMs(blocks)` (median `activeMs`); `plannedVsActual(blocks)`; `records(blocks, daily)` → `{longestBlockMs, bestDayMs, totalBlocks, totalFocusMs}`; `sessionTotals(session, blocks, breaks)` → `{actualMs, plannedMs, extraMs, breakMs, blockCount}`; `shortBlockSuggestion(blocks)` → `number | null`: look at the last 5 finished blocks; if ≥ 3 have `endReason === 'early'` **and** `activeMs < 0.9 * plannedMs`, return median `activeMs` in minutes rounded **down** to a multiple of 5 (min 5), only if it is less than the median planned minutes; else `null`. **extraMs per block = max(0, activeMs − plannedMs).**
- `core/schema.ts`: **zod** schemas for `ExportFile` (below) + `parseExport(raw: unknown): { ok: true; data: ExportFile } | { ok: false; error: string }`. Use only basic zod APIs (`object, string, number, boolean, enum, literal, array, union, nullable, optional, safeParse`). Reject files where `app !== 'awhile'`, `schemaVersion > SCHEMA_VERSION`, or any block references a missing session (drop those blocks and report count instead of failing; fail only if shape is wrong).
  ```ts
  interface ExportFile {
    app: 'awhile';
    schemaVersion: 1;
    exportedAt: number;
    prefs: Prefs;
    profile: LearningProfile;
    sessions: Session[];
    blocks: FocusBlockRecord[];
    breaks: BreakRecord[];
  }
  ```
  (This realises the PRD's `ExtensionFeedback` as `blocks[].rating/ratedAt`.) Runtime/active timers are never exported.

**`scripts/check-core.ts`** (run with `tsx`, uses `node:assert/strict`, imports from `../src/core/*` with relative paths). Must assert **at least**:

1. `baseCeilingMin`: 25→6, 45→11, 60→15, 90→20, 120→20, 3→0.
2. For ceilings {1,3,6,15,20} × steps {−3..2}: distribution percentages sum to 100 (±0.001), contains `minutes: 0`, no outcome > ceiling.
3. 60 min block, ceiling 15, step 0 → exactly `0:35, 3:25, 5:20, 8:15, 12:5`.
4. `computeCeilingMin` honours user cap, `noExtend` (→0), and time hard stop (room smaller than cap).
5. `pickExtensionMs` with rng 0 → 0 outcome; rng 0.9999 → largest outcome.
6. Timer: block planned 25 min, ext 5 min: running 10 min → `focus`; pause 7 min then resume → active excludes pause; at planned+1 min → `overtime` with `overtimeMs` 60 000; at target → `done/completed`; with hard stop before target → `done/hard_stop` with active == time to hard stop; paused past hard stop → `done/hard_stop`, active == accrued.
7. `applyRating`: first 2 ratings never change `step`; 3 `liked` → step 1; then `too_much` → step ≤ previous; `okay` never changes step; step stays within [−3, 2]; one event moves step by ≤ 1.
8. `shortBlockSuggestion` returns `null` for healthy history and a multiple of 5 for a short-finishing history.
9. `parseExport` rejects garbage, accepts a round-tripped sample.
   Exit non-zero on failure; print `core checks passed` on success.

---

## 7. State, persistence, services, controller

### 7.1 Store (`store/useAppStore.ts`, zustand)

State shape (all JSON-serialisable):

```ts
interface AppState {
  hydrated: boolean;
  prefs: Prefs;
  profile: LearningProfile;
  sessions: Session[]; // newest last
  blocks: FocusBlockRecord[];
  breaks: BreakRecord[];
  runtime: Runtime;
  // actions are plain state transitions (no side effects); see controller for side effects
}
```

Actions (pure transitions on state, each in its own small function, unit-simple):
`hydrate(snapshot)`, `patchPrefs(partial)`, `setProfile`, `beginBlock(block, session?)`, `replaceBlock(block)`, `finalizeBlock(record)`, `discardBlock()`, `rateBlock(blockId, rating|null)`, `beginBreak(b)`, `endBreak(record)`, `setFlow(flow)`, `finishSession(sessionId, now)`, `importMerge(file)`, `importReplace(file)`, `resetProfile()`, `wipeAll()`.

Zustand v5 pitfall: **a selector returning a new object/array each call causes infinite renders** — use `useShallow` from `zustand/react/shallow` or select primitives; derive heavy things in `useMemo`.

`store/uiStore.ts` (non-persisted, zustand): `tab: 'focus'|'insights'|'settings'`, `draftLabel: string`, `draftDurationMin` (initialised from `prefs.lastDurationMin` at hydrate), `setTab`, `setDraftLabel`, `setDraftDuration`.

### 7.2 Persistence (`store/persistence.ts`) — transactional + corruption-safe

- Two AsyncStorage keys: `awhile.v1.core` = `{ schemaVersion, prefs, profile, runtime }`, `awhile.v1.history` = `{ schemaVersion, sessions, blocks, breaks }`.
- `loadAll()`: `multiGet`, `JSON.parse` in try/catch, validate shape loosely (field presence/types), merge over `defaults.ts`. If a key is unreadable/corrupt: copy the raw string to `awhile.v1.corrupt.<timestamp>`, fall back to defaults, **never crash**.
- `saveAll(state)`: `multiSet` both keys in **one call** (atomic enough for transitions touching both).
- Subscribe to the store; coalesce writes through a **serial promise queue** (latest snapshot wins). Only state changes trigger writes (never ticks), so cost is negligible. Expose `flushPersist(): Promise<void>` that resolves when the queue is empty.
- Android: AsyncStorage rows have ~2 MB read limit; records are compact (no pretty-printing) — fine for years of use.
- Migration stub: `migrate(raw)` switch on `schemaVersion` (only v1 now).

### 7.3 Services (`src/services/*`) — side effects only

**`notifications.ts`**

- `setNotificationHandler`: `shouldShowBanner:false, shouldShowList:false, shouldPlaySound:false, shouldSetBadge:false` (verify the exact field names in installed types). In-app cues are handled by `sound.ts`/`haptics.ts`; the OS notification is only for background.
- `ensurePermission(): Promise<'granted'|'denied'>` — requests only if undetermined; called contextually on the first Start.
- Android channels, created lazily and keyed by prefs: id `complete-s${sound?1:0}-h${haptics?1:0}`; importance HIGH; sound `'chime.wav'` only when `sound`; `vibrationPattern` `[0, 220, 120, 220]` only when `haptics`; `lockscreenVisibility` PUBLIC. (Channel settings are immutable after creation, hence one channel per combo.)
- `scheduleCompletion(endAt: number, prefs)`: **always** `cancelAllScheduledNotificationsAsync()` first (only one pending notification ever exists ⇒ no duplicates), then schedule a DATE trigger at `endAt`. If `endAt <= Date.now() + 1000` don't schedule. **Content is constant and generic** — title `Focus block complete`, body `Nice work. Open Awhile to wrap up.` — identical whether or not an extension happened, so it can never leak the hidden boundary. `sound: prefs.sound ? 'chime.wav' : false`.
- `scheduleBreakEnd(endAt, prefs)`: same mechanics; title `Break's over`, body `Ready when you are.`
- `cancelPending()`: cancel all scheduled **and** `dismissAllNotificationsAsync()`.
- `scheduleTest(prefs)`: fires in 5 s (title `Test alert`, body `If you can see this, completion alerts work on this device.`).
- **No notification at planned expiry, ever.**

**`sound.ts`** (expo-audio): lazily create one player from `assets/sounds/chime.wav`; `playChime(prefs)` no-ops when `!prefs.sound`; `seekTo(0)` before `play()`; audio mode must **respect the system silent switch / not play in silent mode** and duck others (use `setAudioModeAsync` with the installed option names). Catch and swallow errors.

**`haptics.ts`**: `tap()` (selection), `light()`, `medium()`, `success()` — each takes/reads `prefs.haptics` via `useAppStore.getState()` and swallows errors. Haptics are used for: Start (medium), Pause/Resume (light), chip/toggle selection (selection), actual completion (success). **Never** at planned expiry.

**`dataIO.ts`** (use the **new** `expo-file-system` object API — `File`, `Paths` — verify in types; do not use the `/legacy` import)

- `exportData(state)`: build `ExportFile`, write to `new File(Paths.cache, 'awhile-export-YYYY-MM-DD.json')` (delete first if exists, then `create()`/`write(JSON.stringify(obj))`), then `Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Export Awhile data', UTI: 'public.json' })`. If sharing unavailable, return an error string for a Banner.
- `pickImportFile()`: `DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/*', '*/*'], copyToCacheDirectory: true })` → read text via `new File(uri).text()` → `JSON.parse` (try/catch) → `parseExport`. Return `{ok, data, summary:{sessions, blocks, breaks}}` or `{ok:false,error}`. (Android pickers often label `.json` oddly — hence the permissive type list.)
- Import runs only when `flow.kind === 'idle'`.

### 7.4 Controller (`controller/focusController.ts`) — the only place that mixes store + services

All functions use `Date.now()` once at the top and pass `now` down. Each mutating function: **(1) reconcile first** (so a block that already ended in the background is finalised instead of acted on), **(2) update store, (3) `await flushPersist()`, (4) apply side effects**.

```
startBlock({durationMin, label, continueSession}):
  now = Date.now()
  perm = await ensurePermission()            // only prompts when undetermined; denial never blocks start
  prefs, profile = store
  hardStopAt = prefs.hardStop.mode==='time' ? nextOccurrence(minutesOfDay, now) : null
  { extensionMs, ceilingMs } = selectExtension({ plannedMs, prefs, profile, hardStopAt, startedAt: now, rng: Math.random })
  session = continueSession && runtime.sessionId ? existing : new Session{ id, startedAt: now, endedAt: null, label }
  block = { id, sessionId, plannedMs, extensionMs, ceilingMs, extensionEnabled: prefs.extensionEnabled && ceilingMs > 0,
            startedAt: now, status:'running', activeMsAccrued:0, lastResumedAt: now, pauses:[], hardStopAt }
  store.beginBlock(block, session); prefs.lastDurationMin = durationMin; flow = {kind:'block'}
  await flushPersist(); scheduleCompletion(scheduledEndAt(block)!, prefs); haptics.medium()
pauseBlock():  reconcile; store.replaceBlock(pauseBlock(b, now)); await flush; cancelPending(); haptics.light()
resumeBlock(): reconcile; b2 = resumeBlock(b, now); store.replaceBlock(b2); await flush; scheduleCompletion(scheduledEndAt(b2)!, prefs); haptics.light()
finishBlock(): reconcile; if block gone return; snap = snapshot(b, now);
  if snap.phase==='done' → finalize with snap values (cue:false)
  else finalize { reason:'early', activeMs: activeMsAt(b, now), endedAt: now }
  → see finalize below
finalize(block, {reason, activeMs, endedAt, cue}):
  idempotent: return if runtime.block?.id !== block.id
  if reason==='early' && activeMs < MIN_TRACKED_MS_TO_KEEP: store.discardBlock(); drop session if it has no blocks → flow idle; else flow ready/idle accordingly
  else record = {…, pausedMs: pausedMsTotal(block, endedAt), rating:null}; store.finalizeBlock(record); flow = {kind:'result', blockId}
  await flush; cancelPending(); if (cue) { sound.playChime; haptics.success; AccessibilityInfo.announceForAccessibility('Block complete') }
rateBlock(blockId, rating|null): if rating → profile = applyRating(profile, rating, now); store.rateBlock; (null = skip, no profile change). One rating per block; ignore if already rated.
startBreak(durationMin|null): endBlockFlow → store.beginBreak({id, sessionId, startedAt: now, plannedMs}); flow 'break'; if timed scheduleBreakEnd(now+plannedMs)
endBreak(opts:{cue, endedAt}): record BreakRecord{durationMs = min(endedAt - startedAt, plannedMs ?? ∞)}; cancelPending(); flow = {kind:'ready'}; if cue playChime+success
finishSession(): session.endedAt = now; flow = {kind:'summary', sessionId}; cancelPending()
startAnotherBlock(): startBlock with the same duration (last block's planned) and continueSession=true
startAnotherSession(): flow idle → startBlock with prefs.lastDurationMin, empty label, continueSession=false
leaveSummary(tab: 'focus'|'insights'): flow idle; ui.setTab(tab); runtime.sessionId = null
updateLabel(text): update the session label (sessions[] entry) — works during block
reconcile(now, source: 'launch'|'foreground'|'tick'):
  if runtime.block: snap = snapshot(...); if snap.phase==='done' → finalize(block,{reason:snap.endReason, activeMs:snap.activeMs, endedAt:snap.endedAt, cue: source==='tick'})
  if runtime.breakState?.plannedMs != null && now >= startedAt + plannedMs → endBreak({cue: source==='tick', endedAt: startedAt+plannedMs})
```

Duplicate-cue protection comes from: idempotent `finalize` (keyed by block id), cancel-all before schedule, and the foreground notification handler suppressing banners/sound.

**`controller/lifecycle.ts`**: `initLifecycle()` — after hydration: `reconcile(now,'launch')`; if a running block exists re-`scheduleCompletion` (covers device restart / cleared alarms); subscribe to `AppState` → on `active` run `reconcile(now,'foreground')` then re-schedule if running. Returns unsubscribe.

---

## 8. Theme, motion, primitives

### 8.1 `theme/tokens.ts` (use exact values from the design spec)

```ts
export interface Tokens {
  name: ThemeName;
  isDark: boolean;
  background: string;
  surface: string;
  surfaceSubtle: string;
  text: string;
  textSecondary: string;
  border: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  accentSecondary: string;
  success: string;
  danger: string;
  scrim: string;
}
```

| token           | light              | dark            | colorful           |
| --------------- | ------------------ | --------------- | ------------------ |
| background      | #F7F8F5            | #090C0B         | #F4F1FA            |
| surface         | #FFFFFF            | #141A17         | #FFFFFF            |
| surfaceSubtle   | #EEF1ED            | #1D2521         | #EBE5F5            |
| text            | #17201B            | #F1F5F1         | #28243A            |
| textSecondary   | #69756E            | #A3AFA7         | #77718A            |
| border          | #DCE3DD            | #2C3831         | #DCD5E9            |
| accent          | #477B63            | #9BC7A8         | #7767C9            |
| accentSoft      | #E4EEE7            | #1E3327         | #EAE5F8            |
| onAccent        | #FFFFFF            | #0A1410         | #FFFFFF            |
| accentSecondary | #477B63            | #9BC7A8         | #E49A78            |
| success         | #477B63            | #9BC7A8         | #53866B            |
| danger          | #B84C48            | #F08B82         | #B84C48            |
| scrim           | rgba(23,32,27,.40) | rgba(0,0,0,.62) | rgba(40,36,58,.40) |

`applyHighContrast(t: Tokens): Tokens` — `textSecondary` → 75% blend toward `text`; `border` → `textSecondary` (original). Used when `prefs.highContrast`.

### 8.2 `ThemeProvider`

Resolves `prefs.theme` (`system` → `useColorScheme()`: dark→dark else light). Provides `{ t: Tokens, themeName }` via context and `useTheme()`. Switching is instant and **does not touch timer/nav state** (theme lives in prefs only). Also: `StatusBar style` = `isDark ? 'light' : 'dark'`; `SystemUI.setBackgroundColorAsync(t.background)` on change (prevents white flashes on Android).

### 8.3 `theme/motion.ts` + reduced motion

```ts
export const DUR = { instant: 90, fast: 150, base: 200, slow: 320 } as const; // ms
export const SPRING_PRESS = { damping: 18, stiffness: 320, mass: 0.6 } as const;
export const SPRING_SHEET = { damping: 26, stiffness: 300, mass: 0.8 } as const;
export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
```

`useReducedMotionPref()` = `prefs.reduceMotion || useReducedMotion()` (Reanimated). When true: no springs/translations — use opacity-only (≤120 ms) or instant changes; ring jumps to value.

### 8.4 UI primitives (all themed, all ≥48 dp touch targets, all with accessibility role/label/state)

- `Screen` — safe-area aware container with background; props `scroll?`, `padded?` (gutter 20 → `px-5`).
- `Text` — variants: `timer`, `title`(28 semibold), `heading`(19 semibold), `body`(16), `label`(15 semibold), `meta`(13 medium, secondary), `micro`(11 medium, letterSpacing 1, UPPERCASE only for state labels). `maxFontSizeMultiplier` 1.4 (timer 1.15). Tabular numerals via `fontVariant: ['tabular-nums']` where `numeric` prop is set.
- `PressableScale` — wraps `Pressable`; Reanimated scale to 0.97 (spring) + opacity .92 on press; optional `haptic` (selection); disabled → 0.45 opacity. All buttons, chips, rows use it. Android ripple is **not** used (consistent look).
- `Button` — variants `primary` (accent fill, onAccent text, h-14 rounded-full), `secondary` (accentSoft/surfaceSubtle fill), `outline`, `text`, `danger`. Loading state shows a small spinner. One primary per screen.
- `Chip` — duration/option chip; selected = accent fill + `onAccent` text + animated check; unselected = `surfaceSubtle`. Animates fill with `interpolateColor` over 150 ms.
- `ToggleRow` — full row tappable; label, optional sublabel, custom animated switch (track 52×32, thumb slides with spring, colours from tokens). Not the native Switch (identical look both platforms, snappier).
- `Segmented` — 2–4 options, animated sliding pill (translateX), equal widths.
- `Stepper` — `−` value `+` with press-and-hold repeat (accelerating 350 ms → 60 ms), min/max/step props.
- `Sheet` — **in-tree overlay, not RN `Modal`** (avoids Android edge-to-edge/status-bar bugs): absolute-fill scrim (fade 150 ms, tap to dismiss) + bottom panel (radius 24 top, surface colour, slides with `SPRING_SHEET`; reduced motion → fade). Handles bottom safe-area inset; lifts by keyboard height via `useKeyboardHeight()` (listens to `keyboardWillShow/Hide` on iOS, `keyboardDidShow/Hide` on Android and returns `endCoordinates.height`; when keyboard is visible, drop the bottom inset and add the keyboard height). Registers `useBackHandler(visible, onClose)`. Unmounts content after exit animation.
- `Banner` — subtle inline notice (info/warn) with optional action.
- `Icon` — thin wrapper over Feather with theme colour + size.
- `MetricPair` — label (meta) + value; variants `primary` (big), `secondary`, `delta` (prefixed `+`, accent colour **and** a "+" sign so colour is never the only cue).

### 8.5 `TimerRing` (the signature component)

Props: `size`, `progress` (0–1 shared value or number), `phase` (`idle|focus|paused|overtime|complete`), `children` (centre content).

- `react-native-svg`: track circle (stroke `border`, width = clamp(size·0.03, 6, 8)), progress arc `Circle` with `strokeLinecap="round"`, `strokeDasharray = C`, `strokeDashoffset = C·(1−progress)`, rotated −90° via `rotation`/`origin`. Animate `strokeDashoffset` with `Animated.createAnimatedComponent(Circle)` + `useAnimatedProps`.
- Driving the arc: on each 1 s UI tick set `progress.value = withTiming(target, { duration: 1000, easing: Easing.linear })`; on pause/resume/hydrate set directly (no animation); reduced motion → direct set.
- **Overtime halo:** a second, larger, static circle (r + stroke·1.6, stroke width 2, `accentSecondary`, opacity fades 0→0.45 over 400 ms). No pulsing, no sound, no haptic. Ring stays full.
- Paused: arc opacity 0.5. Complete (result screen): arc colour crossfades to `success` over 300 ms.
- Centre content is a flex-centred `View` (so the numerals never clip); the timer `Text` uses `adjustsFontSizeToFit`, `numberOfLines={1}`, font size ≈ `size·0.24` (≈64–80 sp), weight 500, tabular nums, letterSpacing −1.
- Ring diameter = `min(screenWidth·0.72, availableHeight·0.42, 320)`.
- Accessibility: container `accessible`, `accessibilityRole="timer"`, `accessibilityLabel` per state: `"{spoken} remaining"`, `"Paused, {spoken} remaining"`, `"Overtime, {spoken}"`. `accessibilityLiveRegion="none"` (no per-second chatter).

---

## 9. App shell & navigation

### 9.1 Entry and gate

`App.tsx`:

```tsx
import './global.css';
import * as SplashScreen from 'expo-splash-screen';
import { Root } from '@/app/Root';
SplashScreen.preventAutoHideAsync();
export default function App() {
  return <Root />;
}
```

`Root`: `SafeAreaProvider` > `ThemeProvider` > `AppGate`. `AppGate`: `useFonts(Feather.font)`; kicks off `loadAll()` → `store.hydrate`; once `fontsLoaded && hydrated`, run `initLifecycle()`, then hide the splash on the first layout (`onLayout`). While loading render nothing (splash is visible).

- `prefs.onboarded === false` → `OnboardingScreen`; else `Shell`.

### 9.2 `Shell`

- Reads `runtime.flow` and `uiStore.tab`.
- `flow.kind !== 'idle'` → render `FocusFlow` **full-screen, no tab bar** (regardless of tab).
- Otherwise render the active tab's screen + `TabBar`.
- Transitions: keyed container with `entering={FadeIn.duration(DUR.base)}` / `exiting={FadeOut.duration(DUR.fast)}` (omit under reduced motion). Tabs: only the active screen is mounted; each screen keeps its state in stores so switching is instant.
- `TabBar`: 3 items (Feather `clock`, `bar-chart-2`, `sliders`) with labels (never icon-only), height 64 + bottom inset, an animated pill indicator (translateX + width) behind the selected item, selection haptic. Surface colour with a 1 px top border; no shadows.

### 9.3 Back button (Android) — `useBackHandler(enabled, handler)`

Root-level default handler: sheet open → close it (sheets register their own, newer handlers fire first); `flow !== idle` → consume the press (do nothing; on `block` open the Finish sheet instead); tab ≠ focus → go to focus tab; else let the OS exit.

### 9.4 `OnboardingScreen` — 3 pages in one component (horizontal paging via Reanimated `translateX` + page dots, swipe **and** Continue button; no scrolling lib)

1. **Welcome** — wordmark `awhile`, headline `A little more, when you're in the flow.`, body `Awhile is a personal timer, not a study monitor. Your sessions stay on this device, and it never watches what you do.`, **Continue**.
2. **Surprise Extension** — headline `Some blocks may quietly keep going.`, body `You choose a planned time. If Surprise Extension is on, a small, capped extra time may be added — and you won't hear an alert at your planned time. You'll be notified when the block actually ends. Pause or finish whenever you like, set a hard stop, or switch it off.` Two equal-weight buttons: **Turn it on** / **Keep it off** (sets `extensionEnabled`, advances). No default preselected.
3. **Look** — headline `Pick a look.` 4 theme tiles (System / Light / Dark / Colorful) with mini swatch previews; selection applies live. Button **Start my first block** → `onboarded = true`, tab = focus.
   Never ask for notification permission here (it's requested on the first Start).

---

## 10. Screens (all in `features/*`)

Spacing: 4 pt base, gutter 20, card padding 16–20, radii 10/16/24/pill. One column. Avoid cards around everything.

### 10.1 `FocusFlow`

Switch on `flow.kind` → `TimerScreen | ResultScreen | BreakScreen | ReadyScreen | SummaryScreen`, with keyed fade transitions. `TimerScreen` is the only screen that runs the ticker.

### 10.2 `HomeScreen` (idle Focus tab)

Top → bottom inside a `ScrollView` (`keyboardShouldPersistTaps="handled"`, bottom padding includes keyboard height):

1. Header: wordmark `awhile` (22, semibold, letterSpacing −0.5, lowercase).
2. Prompt: `What would you like to focus on?` (title, 26–28) + optional label `TextInput` (placeholder `Biology, project work…`, max 40 chars, surfaceSubtle fill, radius 16, h-13, `returnKeyType="done"`).
3. **Idle ring** (`TimerRing`, phase `idle`, progress 0) showing the chosen duration as `25:00` (or `1:00:00`). When the duration changes, the numerals do a 140 ms scale/opacity pulse. Tapping the ring does nothing.
4. Duration chips row: `15  25  45  60  Custom` (Custom opens `CustomDurationSheet`; when a custom value is active the chip shows e.g. `35 min` and is selected). One selected state. Default = `prefs.lastDurationMin`.
5. Extension row (`ToggleRow`): `Surprise Extension` + sublabel (live): `On · up to 11 min` (ceiling for the _selected duration_ via `computeCeilingMin`; with hard stop `time`, include `· hard stop 18:00`), `Off`, or `Ends at planned time` when hard stop is `noExtend`. An info button opens `ExtensionInfoSheet`. **Never show a selected extension amount.**
6. **Start focus** primary button (h-16, full width, label `Start focus`). Haptic medium (via controller).
7. Quiet today line: `Today · 1h 05m tracked` (meta). Hidden if 0.
   `Start` must not be disabled by anything; starting never waits on the label.

`ExtensionInfoSheet`: explains in 3 short paragraphs (mechanic, bounds `up to X min`, control: pause/finish/hard stop/off, "Awhile doesn't monitor your activity") + link-style button `Open settings` (switches to the Settings tab only if idle).
`CustomDurationSheet`: big numeral + `Stepper` (±1; hold to repeat) + quick `−5 / +5` buttons, range 1–240 min, **Set** button.

### 10.3 `TimerScreen`

Layout (top→bottom): top bar (left: spacer; right: `more-horizontal` icon button → `LabelSheet` for editing the session label) · state label (`FOCUS` / `PAUSED` / `OVERTIME`, micro, letterSpaced) · session label (truncate, meta) · **ring + numerals centred and dominant** · sublabel (`Time remaining` / `Paused` / `Your focus is still going`) · controls · helper line.

- **Ticker** (`useTicker(enabled)`): 250 ms `setInterval` + `AppState` awareness; computes `now = Date.now()`; only sets state when the displayed second changes; clears on unmount/background. Each tick: `snapshot(block, now)`; if `phase === 'done'` → `reconcile(now,'tick')` (plays the cue once). The ticker never mutates timing state.
- Display: focus → `formatClock(ceil(remainingMs/1000))`; paused → frozen same value; overtime → `formatOvertime(overtimeMs)` e.g. `+02:18`, label `OVERTIME`. The switch at planned end: **no sound, no haptic, no toast, no modal, no accessibility announcement** — just a 200 ms numeral crossfade + halo fade-in.
- Controls: **Pause/Resume** (primary, wide, h-16, label crossfades 150 ms) and **Finish** (outline) side by side/stacked, always visible, ≥48 dp. Finish behaviour: in `focus` phase (ending before planned time) → open `FinishSheet` (`End this block now?` — **End block** / **Keep going**); in `overtime` → finish immediately (it's a normal outcome). Pausing never hides Finish.
- Helper line (meta, bottom): before planned end `Extensions on · up to {X} min` / `Extensions off`; never after the planned end in overtime (use the sublabel instead).
- If notification permission is denied: `Banner` once per block: `Alerts are off, so you won't be notified in the background. You'll still hear the cue if Awhile is open.` + `Open settings` (`Linking.openSettings()`).
- `useKeepAwake` while mounted when `prefs.keepAwake`.
- Android back → opens `FinishSheet` (focus phase) or does nothing special in overtime (also opens a confirm to avoid accidental exit? No — just ignore).
- Light haptic on pause/resume only.

### 10.4 `ResultScreen`

- Headline by outcome (design-spec microcopy): `Focus block complete.` (completed with extra time), `Block complete.` (completed, no extra), `Block ended.` (early / hard_stop).
- Small ring (size ~120) settling to full in `success` colour (400 ms) with a Feather `check`. No confetti.
- `MetricPair` primary: **Tracked focus** (`formatDuration(activeMs)`, large). Secondary: **Planned** and **Extra** (`+4m`, delta style; hidden if 0).
- **Feedback card — only when `extraMs ≥ 1000`:** `How did the extra time feel?` three **equal-weight** buttons `Liked it` · `It was okay` · `Too much`, plus text button `Skip`. No preselection. Tap → selection animation, brief `Noted.` fade-in, buttons lock (one rating per block). Skip → `rateBlock(id, null)`. Tapping any next action without rating counts as skip.
- Next actions (always visible, **three equal-weight tonal buttons**, none styled as "the right one"): `Take a break` (opens `BreakSheet`: chips `5 min · 10 min · 15 min · Untimed`, none preselected, tap starts the break), `Start another block` (shows last duration, e.g. `Another 25 min block`), `Finish session`.

### 10.5 `BreakScreen`

Calmer than the timer: no progress ring, no all-caps labels. A large soft `accentSoft` circle (slow 6 s breathing scale 0.96↔1.0, **disabled under reduced motion**) behind big numerals (56 sp). Timed → countdown `mm:ss` with `Break` label; untimed → count-up with `Resting`. One primary button **End break**. Break never counts as focus. Ticker reconciles timed-break end (cue only if app is foregrounded; background uses `scheduleBreakEnd`). Keep-awake not applied.

### 10.6 `ReadyScreen`

Headline `Ready when you are.`, sub `Take your time.` Two equal-weight tonal buttons: `Start another block` · `Finish session`.

### 10.7 `SummaryScreen`

Headline `Session complete.` Metrics via `MetricPair`: **Actual focus** (primary, e.g. `2h 21m`), **Planned** (secondary), **Extra** (`+21m`, delta), **Breaks** (separate, never folded into focus), **Blocks** (count). Actions: **Done** (primary → Focus tab), `View insights` (→ Insights tab), `Start another session` (immediately starts a fresh session with the last duration). Entrance: staggered fade-up of metric rows (60 ms stagger; instant under reduced motion).

---

## 11. Insights & Settings

### 11.1 `InsightsScreen` (scrollable, calm)

- Title `Insights`. Week selector: `‹  This week  ›` (chevrons move `weekOffset`; label shows date range for other weeks; `›` disabled at current week).
- `WeekChart`: 7 bars Mon–Sun drawn with `react-native-svg` (rounded-top bars, `accent` fill, today outlined, tabular labels beneath, y-scale auto with 3 faint gridlines, tap a bar → shows `Thu · 1h 20m · 3 blocks` caption). Bars grow in with a 250 ms staggered animation. Empty/rest days show a thin stub bar. Caption under chart: `Rest days are part of the rhythm.`
- Summary stats (no cards, just typographic rows): `This week` total tracked · `Typical block` (median) · `Planned vs actual` (`4h 00m planned → 4h 38m tracked`) · `Extra time` total.
- `shortBlockSuggestion` → soft inline note when non-null: `You often wrap up a little before your planned time. A shorter block, like {n} min, might fit.` with a text button `Try {n} min` (sets `draftDurationMin`, switches to Focus tab). Never auto-changes settings.
- `RecordsCard` ("Personal reference", **not** badges): longest block, best day, total blocks, total tracked.
- `HistoryList`: `FlatList` grouped by day (header `Today`, `Yesterday`, or `Mon 24 Nov`), each row = session (label or `Focus session`, start time, tracked total, `+extra` when > 0). Tap a row → inline expand (LayoutAnimation-free: animate height via measured content or simply conditional render with `FadeIn`) listing blocks (`25m planned · 29m tracked · +4m`, end reason text `Completed` / `Ended early` / `Hard stop`) and breaks. Empty state: `Your sessions will show up here.`
- No streaks, no ranks, no "you failed" copy.

### 11.2 `SettingsScreen` (grouped lists, big rows, no nested menus; only two sheets)

Sections:

1. **Appearance** — `Segmented`/tile picker: System · Light · Dark · Colorful (instant, live).
2. **Surprise Extension** — `ToggleRow` on/off; `Segmented` Style: Gentle · Standard · More (helper `Gentle leans toward shorter, rarer extensions. More leans longer. All are capped.`); **Maximum extension** chips `3 · 5 · 10 · 15 · 20 min` (helper: `Also limited to 25% of your planned time.`); **Hard stop** row → `HardStopSheet`: options `Off` · `Never extend past planned time` · `Stop at a set time` (time shown as `HH:MM`, adjusted with two `Stepper`s: hours step 1, minutes step 5). Row shows current value.
3. **Timer** — Completion sound toggle · Haptics toggle · Keep screen on while timing toggle · `Send test alert in 5 seconds` (requests permission if needed; shows `Banner` on denial with `Open settings`).
4. **Accessibility** — Reduce motion toggle (sublabel: `Also follows your system setting.`) · High contrast toggle. (Text size follows the OS.)
5. **Privacy & data** — body text: `Everything stays on this device. Awhile has no account, no analytics, and doesn't monitor what you do.` Buttons: `Export data` · `Import data` (→ `ImportSheet`: shows counts, then `Merge with current data` / `Replace current data` / `Cancel`; blocked with a Banner while a session is active) · `Reset personalisation` (`ConfirmSheet`: restores default extension learning, keeps history) · `Delete all data` (danger `ConfirmSheet`: `This permanently removes every session and setting on this device.` → wipes storage, cancels notifications, resets the store, returns to onboarding).
6. **About** — `awhile` · version (from `expo-constants`) · `Stay a little longer.`
   After any action show a tiny transient confirmation (`Banner`/toast-like fade, 2 s): `Exported`, `Imported 42 blocks`, etc.

---

## 12. Microcopy (use exactly; tone: calm, concise, never preachy)

| Context             | Copy                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| Home prompt         | What would you like to focus on?                                                               |
| Overtime            | OVERTIME · +02:18 · "Your focus is still going"                                                |
| Completed + extra   | Focus block complete.                                                                          |
| Completed, no extra | Block complete.                                                                                |
| Early/hard stop     | Block ended.                                                                                   |
| Feedback            | How did the extra time feel? — Liked it / It was okay / Too much / Skip                        |
| Notification        | Focus block complete — Nice work. Open Awhile to wrap up.                                      |
| Forbidden words     | grind, crush, beat, no excuses, productivity score, you failed, you quit, bonus, "keep going!" |

---

## 13. Accessibility & platform checklist (implement, then verify in Phase 8)

- Min touch target 48×48 dp everywhere (use `hitSlop` for small icon buttons).
- Every interactive element: `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` (selected/disabled/checked). State is never colour-only (selected chips have a check; overtime has the text label + `+` sign; delta has `+`).
- Support font scaling (cap `maxFontSizeMultiplier` ≤ 1.4; timer ≤ 1.15 + `adjustsFontSizeToFit`); layouts must not clip at 1.3×. Test small height (≈640 dp): Home scrolls, Timer fits without scrolling.
- Reduced motion honoured via `useReducedMotionPref`.
- **Status bar / navigation bar (Android edge-to-edge):** content respects `useSafeAreaInsets()` top/bottom; background colour extends under system bars; `StatusBar` style follows theme.
- Contrast: all text/background pairs in all three themes ≥ 4.5:1 (secondary text ≥ 4.5:1 on its surface; if `textSecondary` fails in a theme, darken/lighten it slightly and note it in a code comment).
- Haptics/sound never fire at planned expiry; screen-reader state is available on focus but is **not** auto-announced at planned expiry.

---

## 14. Phases (each ends with gates + commit)

> Run `pnpm typecheck && pnpm lint` at the end of every phase (+ `pnpm check:core` from Phase 1). Fix before committing.

### Phase 0 — Foundation & repo hygiene

- Apply §3 fixes; install §2 dependencies; write §4 `app.json`; create the §6.1 folder skeleton (empty dirs may hold `.gitkeep` only until filled); write `scripts/generate-assets.js` (§5), run `pnpm assets`; delete `components/`; replace `App.tsx` with a temporary screen that renders the text `awhile` using a NativeWind class (proves Tailwind scanning of `src/` works).
- Run `npx expo prebuild --clean --platform android` once to confirm native config resolves (generated `android/` is git-ignored).
- **Commit:** `chore: scaffold project, fix config, add generated assets and deps`

### Phase 1 — Core logic (pure)

- `src/core/*` per §6 (types, constants, time, format, extension, profile, timer, stats, schema) and `scripts/check-core.ts` with every assertion in §6.7.
- Commits (one each, in order): `feat(core): domain types, constants, time and format helpers` · `feat(core): extension engine and adaptive profile` · `feat(core): timestamp-based timer math` · `feat(core): stats selectors, export schema and core self-check`

### Phase 2 — Theme, motion, primitives

- `src/theme/*` (§8.1–8.3) and `src/ui/*` (§8.4–8.5). Build a throwaway preview inside `App.tsx` (not committed in final form) to render each primitive in all three themes once; then restore `App.tsx` to the §9.1 version.
- **Commit:** `feat(ui): theme system, motion presets and UI primitives`

### Phase 3 — State, persistence, services, controller

- `src/store/*` (§7.1–7.2), `src/services/*` (§7.3), `src/controller/*` (§7.4). The controller must typecheck against the real store and services.
- Commits: `feat(store): app store with transactional persistence and recovery` · `feat(services): notifications, sound, haptics and data import/export` · `feat(controller): focus session orchestration and lifecycle reconcile`

### Phase 4 — App shell, navigation, onboarding

- `src/app/*` (§9.1–9.3) and `OnboardingScreen` (§9.4). The three tabs may render a plain `Text` title for now; this is the **only** temporary UI allowed in the project, and Phases 5–7 must replace every one of them.
- **Commit:** `feat(app): shell, tab bar, back handling and onboarding`

### Phase 5 — Focus flow

- `src/features/focus/*` (§10): Home, Timer, Result, Break, Ready, Summary and the five sheets.
- Commits: `feat(focus): home screen with duration, extension row and custom duration` · `feat(focus): timer screen with ring, overtime and pause/finish` · `feat(focus): result, feedback, break, ready and summary screens`

### Phase 6 — Insights

- `src/features/insights/*` (§11.1). **Commit:** `feat(insights): weekly chart, stats, records and history`

### Phase 7 — Settings & data

- `src/features/settings/*` (§11.2) including export/import/reset/delete and the test alert. **Commit:** `feat(settings): preferences, hard stop, data export/import and reset`

### Phase 8 — Hardening & polish

- Walk **§15 acceptance checklist** line by line against the code; fix gaps. Re-verify §13. Ensure no `console.log` left, no unused files, no TODOs. Write `README.md` (what it is, `pnpm i`, `npx expo run:android`, `pnpm check:core`, Android testing notes from §16, project structure). Run the final gates on a fresh `git status` clean tree.
- Commits: `fix: accessibility, reduced motion and android edge-to-edge polish` · `docs: add README with run and test instructions`

---

## 15. Acceptance checklist (map to PRD FR-01…17; verify in Phase 8)

- [ ] **FR-01** Start with preset or custom duration (1–240 min).
- [ ] **FR-02** Extension toggle on Home and in Settings; defaults OFF until opted in.
- [ ] **FR-03** ≤ 1 extension per block, drawn once at start via `selectExtension`; zero outcome always possible.
- [ ] **FR-04** Selected `extensionMs` appears in **no** UI, log, notification, accessibility label, or toast during the block (grep the codebase: it may appear only in store/records/export).
- [ ] **FR-05** At planned expiry: no sound, haptic, notification, toast, modal, or announcement; display flips to `+mm:ss`.
- [ ] **FR-06** Completion cue (sound + haptic + local notification) once, at the true end; zero-extension block cues at planned end.
- [ ] **FR-07** Pause, resume, finish early at any time; Finish never hidden.
- [ ] **FR-08** Pauses excluded from tracked time; pausing in overtime resumes from the same active position.
- [ ] **FR-09** Feedback (Liked/Okay/Too much/Skip) shown only if extra time actually happened.
- [ ] **FR-10** Profile updates only per §6.5 bounds (≥3 ratings, ≤1 step/event, window+decay, reset available).
- [ ] **FR-11** Multiple blocks and breaks per session; breaks optional, untimed allowed, none preselected.
- [ ] **FR-12** Summary separates Planned / Actual / Extra / Breaks / Blocks.
- [ ] **FR-13** History + records stored locally (AsyncStorage), survive restarts.
- [ ] **FR-14** Export JSON (share sheet), import (merge/replace, validated), delete all.
- [ ] **FR-15** Light, Dark, Colorful, System; instant switch; timer unaffected.
- [ ] **FR-16** Kill the app mid-block → relaunch shows correct remaining/overtime; block that ended while closed is finalised to Result with correct active time and **no** duplicate cue.
- [ ] **FR-17** Hard stop (`off` / `noExtend` / `time`) and extension cap honoured; hard stop never exceeded (including while paused).
- [ ] Notification permission denied → timer fully works; banner explains; no crash.
- [ ] No network calls anywhere (`grep -R "fetch(\|axios\|http" src` shows nothing relevant).
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm check:core` all green; `git status` clean; every phase committed.

---

## 16. Android testing notes (for the human; also put in README)

1. USB debugging on, then: `pnpm i && npx expo run:android` (dev build, not Expo Go).
2. First Start prompts for notification permission (Android 13+). Allow it.
3. Settings → **Send test alert in 5 seconds**, then lock the phone. If it arrives late or never: Settings → Apps → Awhile → Battery → **Unrestricted**, and ensure _Alarms & reminders_ is allowed. Aggressive OEM battery savers (Xiaomi, Oppo, Samsung "sleeping apps") can delay alerts; force-stopped apps never receive scheduled alerts — this is an OS rule.
4. Background test: 1-min block with extension on, lock the screen; verify **no alert at 1:00**, the single cue arrives at the true end, and unlocking shows Result with correct times.
5. Kill test: start a block, swipe the app away, wait past the end, reopen → Result screen, no duplicate cue.
6. Rotate/gesture-nav/3-button-nav/large-font checks on the Timer screen.

---

## 17. Known pitfalls (avoid)

- **NativeWind v4:** `className` on third-party components needs interop; stick to RN core components. Don't pass dynamic strings. Don't use `dark:`. Restart Metro with `--clear` after changing `tailwind.config.js`/`global.css`.
- **Reanimated 4 / worklets:** keep `react-native-worklets/plugin` as the **last** babel plugin (already in `babel.config.js`). Don't read `.value` during render; use `useAnimatedStyle`/`useAnimatedProps`. Don't call JS functions from worklets without `scheduleOnRN` (check installed worklets exports) — prefer keeping logic on the JS thread.
- **Android edge-to-edge:** don't use RN `Modal` for sheets; never rely on `adjustResize` — lift sheets by measured keyboard height.
- **expo-notifications:** field names/trigger types change between SDKs — read installed types. Channels are immutable after creation (hence per-combo ids). Never schedule more than one pending completion notification.
- **Timer correctness:** never accumulate time per tick; always derive from timestamps. Guard every `Date.now()` delta with `Math.max(0, …)`. Always `reconcile` before acting on a block.
- **Zustand v5:** no object-returning selectors without `useShallow`.
- **expo-file-system:** use the new `File`/`Paths` API; don't mix with `/legacy`.
- **Splash:** call `preventAutoHideAsync` at module scope and hide only after fonts + hydration.
- **Prettier/Tailwind plugin** reorders classes — run `pnpm format` before committing.

---

_End of plan. Build it exactly in order, commit per phase, and finish with a clean, green tree._
