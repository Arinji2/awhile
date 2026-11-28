# Awhile — Discrete Pacing, Psychological Flow & Burnout Guard (`implementation.md`)

> **Purpose:** Upgrade Awhile's timer extension mechanic so time additions are completely imperceptible (never ticking backwards or exceeding the user's planned duration), pace the countdown using psychological motivation windows across all three intensity levels (`standard`, `intense`, `extreme`), and protect against burnout using deterministic thresholds.
>
> **Operating rules:**
>
> 1. Work through the 3 phases in §10 in order, committing after each phase.
> 2. Gates before every commit: `pnpm typecheck && pnpm lint && pnpm check:core` (run `pnpm format` first to auto-fix formatting).
> 3. Write complete files (no stubs or `// TODO`s). Keep every file under ~250 lines.
> 4. Strict TypeScript (`no any`, no `@ts-ignore`, relative imports only inside `src/core/**`).
> 5. Layering is law: `core` (pure TS, zero React/Expo imports) ← `store` ← `services` ← `controller` ← `features` / `ui` / `app`.

---

## 0. Architectural Invariants

1. **Strictly monotonic countdown:** For any active block, `remainingMs` at `t2 > t1` must always satisfy `0 <= remainingMs(t2) <= remainingMs(t1) <= plannedMs`. The displayed clock must **never** jump upward (e.g., `00:55 → 01:03` is mathematically impossible) and **never** exceed `plannedMs`.
2. **Real-time honesty in the ledger:** `activeMs`, `endedAt`, `pausedMs`, and `extraMs = Math.max(0, activeMs - plannedMs)` stored in `FocusBlockRecord` and shown on `ResultScreen`, `SummaryScreen`, and `InsightsScreen` are always **real active milliseconds**, never warped time.
3. **Secret extension invariant:** `extensionMs`, `ceilingMs`, and exact burnout reductions are **never** shown in UI, notifications, logs, or accessibility labels during an active block.
4. **Deterministic across restarts:** The pacing curve is derived deterministically from `(block.id, block.plannedMs, block.extensionMs, block.extensionLevel ?? 'intense')`. Killing and relaunching the app mid-block lands on the exact same smoothed second without drifting or resetting.
5. **Ring & numeral unity:** `TimerRing` `progress` equals the displayed progress `d(activeMs)` (`0 → 1` across `0 → plannedMs + extensionMs`), so the arc position and `mm:ss` numerals stay 100% aligned.

---

## 1. Domain Types & Constants

### 1.1 `src/core/types.ts`

Add `burnoutGuard` to `Prefs`, `extensionLevel` to `ActiveBlock`, and the burnout assessment types:

```ts
export interface Prefs {
  onboarded: boolean;
  theme: ThemeChoice;
  extensionEnabled: boolean;
  extensionLevel: ExtensionLevel;
  extensionMaxMin: number | null; // "Never go past"; null means off
  hardStop: HardStop;
  burnoutGuard: boolean; // NEW: default true
  sound: boolean;
  haptics: boolean;
  keepAwake: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  lastDurationMin: number;
}

export interface ActiveBlock {
  id: string;
  sessionId: string;
  plannedMs: number;
  extensionMs: number;
  ceilingMs: number;
  extensionEnabled: boolean;
  extensionLevel?: ExtensionLevel; // NEW: effective level locked at block start
  startedAt: number;
  status: 'running' | 'paused';
  activeMsAccrued: number;
  lastResumedAt: number | null;
  pauses: PauseInterval[];
  hardStopAt: number | null;
}

export type BurnoutLevel = 'none' | 'mild' | 'high' | 'cooldown';

export type BurnoutReason =
  'none' | 'session_streak' | 'daily_load' | 'recent_friction' | 'overload';

export interface BurnoutMetrics {
  readonly todayFocusMs: number;
  readonly todayExtraMs: number;
  readonly sessionBlocksSinceBreak: number;
  readonly sessionFocusMsSinceBreak: number;
  readonly recentEarlyCount: number;
  readonly recentTooMuchCount: number;
}

export interface BurnoutAssessment {
  readonly level: BurnoutLevel;
  readonly reason: BurnoutReason;
  readonly ceilingMultiplier: number; // 1.0 | 0.65 | 0.35 | 0
  readonly extraZeroPct: number; // 0..100 added to base zeroPct
  readonly preferLowerTiers: boolean; // shifts draw weights toward shorter tiers
  readonly suggestBreak: boolean;
  readonly suggestLighter: boolean;
  readonly metrics: BurnoutMetrics;
}
```

### 1.2 `src/core/constants.ts`

1. Bump `SCHEMA_VERSION` from `2` to `3`.
2. Add short-block & burnout threshold constants:

```ts
export const SCHEMA_VERSION = 3;

export const SHORT_BLOCK_MAX_MIN = 3; // <= 3 min blocks draw in 15s steps
export const SHORT_BLOCK_STEP_MS = 15_000;
export const PACING_SHORT_BLOCK_MS = 5 * MS.minute;

export interface BurnoutLevelThresholds {
  readonly dailyFocusMs: number;
  readonly dailyExtraMs: number;
  readonly sessionBlocksWithoutBreak: number;
  readonly sessionFocusWithoutBreakMs: number;
  readonly earlyFrictionCount: number; // out of last 3 blocks within 24h
  readonly tooMuchSoftCount: number; // out of last 4 ratings within 24h -> high
  readonly tooMuchHardCount: number; // out of last 4 ratings within 24h -> cooldown
}

export const BURNOUT_THRESHOLDS: Record<ExtensionLevel, BurnoutLevelThresholds> = {
  standard: {
    dailyFocusMs: 180 * MS.minute, // 3h
    dailyExtraMs: 45 * MS.minute,
    sessionBlocksWithoutBreak: 2,
    sessionFocusWithoutBreakMs: 75 * MS.minute,
    earlyFrictionCount: 2,
    tooMuchSoftCount: 1,
    tooMuchHardCount: 2,
  },
  intense: {
    dailyFocusMs: 240 * MS.minute, // 4h
    dailyExtraMs: 75 * MS.minute,
    sessionBlocksWithoutBreak: 3,
    sessionFocusWithoutBreakMs: 105 * MS.minute,
    earlyFrictionCount: 2,
    tooMuchSoftCount: 2,
    tooMuchHardCount: 3,
  },
  extreme: {
    dailyFocusMs: 300 * MS.minute, // 5h
    dailyExtraMs: 120 * MS.minute,
    sessionBlocksWithoutBreak: 4,
    sessionFocusWithoutBreakMs: 150 * MS.minute,
    earlyFrictionCount: 3,
    tooMuchSoftCount: 2,
    tooMuchHardCount: 3,
  },
};
```

---

## 2. Continuous Psychological Pacing Engine (`src/core/pacing.ts` — NEW)

### 2.1 Mathematical Formulation

Let:

- $P = \text{plannedMs} > 0$
- $E = \text{extensionMs} \ge 0$
- $T = P + E = \text{targetMs}$

Instead of adding discrete `+5s` chunks during countdown, we parameterize real active time $a \in [0, T]$ as a strictly increasing function of **displayed progress** $d \in [0, 1]$:

$$a(d) = P \cdot d + E \cdot B(d)$$

where $b(d) \ge 0$ is a normalized stretch-density curve ($\int_0^1 b(x)\,dx = 1$) and $B(d) = \int_0^d b(x)\,dx$ ($B(0) = 0$, $B(1) = 1$).

The instantaneous displayed clock speed (displayed seconds per real second) at displayed progress $d$ is:

$$\text{rate}(d) = \frac{1}{1 + \frac{E}{P} \cdot b(d)} \in (0, 1]$$

And the displayed remaining time at active time $a$ is:

$$\text{remainingMs}(a) = \max\big(0,\, P \cdot (1 - d(a))\big)$$

where $d(a) = a^{-1}(a)$.

**Why this fixes every bug:**

- At $a = 0$: $d = 0 \implies \text{remainingMs} = P$ (e.g., exact `01:00` or `25:00`).
- At $a = T$: $d = 1 \implies \text{remainingMs} = 0$ (`00:00`).
- Because $a'(d) = P + E \cdot b(d) \ge P > 0$ everywhere, $d(a)$ is strictly increasing and $\text{remainingMs}(a)$ is strictly decreasing.
- If $E = 0$, $a(d) = P \cdot d$, so $\text{rate} = 1.0$ everywhere.

### 2.2 Four Psychological Zones Across the 3 Intensity Levels

The density $b(d)$ shapes **where** extra time is absorbed based on user attention & motivation:

1. **Entry Zone (`d ∈ [0, entryEnd]`):**
   The user just pressed Start and is watching the timer settle. Keep `b(d)` low (`entryWeight`) so ticks feel immediate (`~1.0x`) and build trust.
2. **Halfway / Deep-Flow Bridge (`d ∈ [entryEnd, halfwayEnd]`):**
   Crosses the `50%` midpoint milestone where initial novelty dips but seeing "halfway there" restores momentum and flow takes over. Raises `b(d)` smoothly (`flowWeight`) to quietly absorb extra focus time.
3. **Goal-Gradient / "Almost Done" Zone (`d ∈ [halfwayEnd, landingStart]`):**
   Motivation and persistence peak as the countdown approaches the end (Hull's Goal-Gradient Hypothesis). `b(d)` peaks here (`goalWeight`) so extra time is absorbed while intrinsic motivation is highest—without any upward tick jumps.
4. **Final Landing Zone (`d ∈ [landingStart, 1.0]`):**
   Users often glance back during the final seconds (`00:10 → 00:00`). Taper `b(d)` smoothly down (`landingWeight`) so the finish feels crisp and natural, never stalling on `00:01` or `00:02`.

**Per-level zone profiles:**

| Level      | `entryEnd` | `halfwayEnd` | `landingStart` | `entryWeight` | `flowWeight` | `goalWeight` | `landingWeight` | Peak Cap (`maxRatio`) |
| ---------- | ---------- | ------------ | -------------- | ------------- | ------------ | ------------ | --------------- | --------------------- |
| `standard` | `0.22`     | `0.58`       | `0.92`         | `0.10`        | `1.15`       | `1.55`       | `0.10`          | `2.20`                |
| `intense`  | `0.18`     | `0.55`       | `0.92`         | `0.22`        | `1.10`       | `1.50`       | `0.20`          | `1.95`                |
| `extreme`  | `0.12`     | `0.52`       | `0.94`         | `0.55`        | `1.05`       | `1.30`       | `0.40`          | `1.65`                |

- **Why `extreme` raises `entryWeight` and `landingWeight`:** In `extreme` mode, `extensionMs` can reach `1.5 × plannedMs` (`T = 2.5 P`). Distributing a smooth baseline across entry and landing keeps the middle from slowing below ~`0.40x` (`~2.5s` per tick) and avoids any jarring transition wall.
- **Short-block adjustment (`plannedMs <= PACING_SHORT_BLOCK_MS`):** Clamp `entryEnd = Math.min(entryEnd, 0.14)` and `landingStart = Math.min(landingStart, 0.90)` so even a `1 min` block spends the first ~8s near normal speed, stretches smoothly through the middle/goal-gradient, and lands cleanly over the final ~6s.
- **Seeded organic variation:** Use the existing FNV-1a + Mulberry32 PRNG seeded by `blockId` to vary zone boundaries (`±0.025`) and `flowWeight` / `goalWeight` (`±10%`) deterministically per block so pacing never feels mechanical.

### 2.3 Exact `O(1)` Discretized CDF Implementation

Use `SAMPLES = 128` uniform bins over $d \in [0, 1]$:

1. Evaluate smooth raised-cosine transitions (`smoothstep` / `0.5 - 0.5 * cos(pi * t)`) between zone target weights at bin midpoints $m_i = (i + 0.5) / 128$ for $i = 0 \dots 127$.
2. When `extensionMs / plannedMs > 0.75`, apply convex peak clamping (`capWeight = maxRatio` while preserving total sum $= 128$) across bins so no narrow band spikes excessively.
3. Build prefix array `cdf: Float64Array` of length `129` (`cdf[0] = 0`, `cdf[128] = 1`, strictly increasing because every bin weight $> 0$).
4. Because `cdf` is piecewise linear:
   - `activeAtDisplayedProgress(d, plannedMs, extensionMs, profile)`: linear interpolation in `cdf` at index `d * 128`, returning `plannedMs * d + extensionMs * B(d)`.
   - `displayedProgressAtActive(activeMs, plannedMs, extensionMs, profile)`: binary search over the `129` knots `A[i] = plannedMs * (i / 128) + extensionMs * cdf[i]` (takes 7 comparisons!), then exact linear interpolation within the matching bin `i`! Zero approximation drift.
   - `nextDisplayBoundaryActiveMs(activeMs, plannedMs, extensionMs, profile)`:
     - Let `progress = displayedProgressAtActive(...)`, `remainingMs = Math.max(0, plannedMs * (1 - progress))`.
     - If `remainingMs <= 0`, return `null`.
     - Current displayed integer seconds: `currentSec = Math.ceil(remainingMs / 1000)`.
     - Next second flips at `targetRemainingMs = Math.max(0, (currentSec - 1) * 1000)`.
     - Target displayed progress: `nextProgress = 1 - targetRemainingMs / plannedMs`.
     - Return `activeAtDisplayedProgress(nextProgress, plannedMs, extensionMs, profile)`.
   - `localTickDurationMs(activeMs, plannedMs, extensionMs, profile)`:
     - Compute `next = nextDisplayBoundaryActiveMs(...)`, `prev = activeAtDisplayedProgress(1 - (currentSec * 1000) / plannedMs, ...)`, returning `Math.max(400, Math.min(2800, Math.round(next - prev)))` so `TimerRing` can animate smoothly at the local tempo.

---

## 3. Burnout Guard Engine (`src/core/burnout.ts` — NEW)

### 3.1 Pure Assessment Function

```ts
export interface BurnoutInput {
  readonly now: number;
  readonly level: ExtensionLevel;
  readonly enabled: boolean;
  readonly blocks: readonly FocusBlockRecord[];
  readonly breaks: readonly BreakRecord[];
  readonly sessions: readonly Session[];
  readonly activeSessionId: string | null;
  readonly profile: LearningProfile;
}

export function assessBurnout(input: BurnoutInput): BurnoutAssessment;
```

### 3.2 Metric Computation

1. **Daily load (`todayKey = dayKey(now)`):**
   - `todayBlocks = blocks.filter((b) => dayKey(b.startedAt) === todayKey)`
   - `todayFocusMs = sum(b.activeMs)`
   - `todayExtraMs = sum(Math.max(0, b.activeMs - b.plannedMs))`
2. **Current session streak since last break:**
   - If `activeSessionId !== null`:
     - `lastBreakEnd` = max `br.endedAt` for `br` in `breaks` where `br.sessionId === activeSessionId` (or `0` if none).
     - `sinceBreak = blocks.filter((b) => b.sessionId === activeSessionId && b.startedAt >= lastBreakEnd)`.
     - `sessionBlocksSinceBreak = sinceBreak.length`.
     - `sessionFocusMsSinceBreak = sum(b.activeMs for b in sinceBreak)`.
   - Else `0` and `0`.
     _(Taking any `BreakRecord` in the session resets `sessionBlocksSinceBreak` and `sessionFocusMsSinceBreak` back to `0`.)_
3. **Recent friction (scoped to the last 24 hours so yesterday's bad block doesn't haunt tomorrow):**
   - `recentBlocks = blocks.filter((b) => now - b.endedAt <= MS.day).slice(-3)`
   - `recentEarlyCount`: count of `recentBlocks` where `b.endReason === 'early' && b.activeMs < 0.9 * b.plannedMs`.
   - `recentRatings = profile.ratings.filter((r) => now - r.at <= MS.day).slice(0, 4)`
   - `recentTooMuchCount`: count of `recentRatings` where `r.rating === 'too_much'`.
   - `lastRating = recentRatings[0]?.rating ?? null`.

### 3.3 Priority Decision Rules

If `!input.enabled`, return `level: 'none'`, `reason: 'none'`, `ceilingMultiplier: 1`, `extraZeroPct: 0`, `preferLowerTiers: false`, `suggestBreak: false`, `suggestLighter: false`, along with the computed `metrics`.

Otherwise look up `th = BURNOUT_THRESHOLDS[input.level]` and evaluate from highest severity to lowest:

1. **`cooldown`** (`ceilingMultiplier: 0`, `extraZeroPct: 100`, `preferLowerTiers: true`, `suggestBreak: true`, `suggestLighter: true`):
   - `recentTooMuchCount >= th.tooMuchHardCount` → `reason: 'recent_friction'`
   - OR (`todayFocusMs >= th.dailyFocusMs * 1.25 && sessionBlocksSinceBreak >= th.sessionBlocksWithoutBreak`) → `reason: 'overload'`
   - OR (`recentEarlyCount >= th.earlyFrictionCount && todayFocusMs >= th.dailyFocusMs * 0.75`) → `reason: 'overload'`
2. **`high`** (`ceilingMultiplier: 0.35`, `extraZeroPct: 50`, `preferLowerTiers: true`, `suggestBreak: true`, `suggestLighter: true`):
   - `todayFocusMs >= th.dailyFocusMs || todayExtraMs >= th.dailyExtraMs` → `reason: 'daily_load'`
   - OR `recentTooMuchCount >= th.tooMuchSoftCount || recentEarlyCount >= th.earlyFrictionCount` → `reason: 'recent_friction'`
   - OR `sessionBlocksSinceBreak >= th.sessionBlocksWithoutBreak + 1 || sessionFocusMsSinceBreak >= th.sessionFocusWithoutBreakMs * 1.25` → `reason: 'session_streak'`
3. **`mild`** (`ceilingMultiplier: 0.65`, `extraZeroPct: 15`, `preferLowerTiers: true`, `suggestBreak: sessionBlocksSinceBreak >= th.sessionBlocksWithoutBreak`, `suggestLighter: false`):
   - `sessionBlocksSinceBreak >= th.sessionBlocksWithoutBreak || sessionFocusMsSinceBreak >= th.sessionFocusWithoutBreakMs` → `reason: 'session_streak'`
   - OR `lastRating === 'too_much'` → `reason: 'recent_friction'`
   - OR `todayFocusMs >= th.dailyFocusMs * 0.75 || todayExtraMs >= th.dailyExtraMs * 0.75` → `reason: 'daily_load'`
4. **`none`** (`ceilingMultiplier: 1`, `extraZeroPct: 0`, `preferLowerTiers: false`, `suggestBreak: false`, `suggestLighter: false`, `reason: 'none'`).

---

## 4. Extension Selection & Timer Math Updates

### 4.1 `src/core/extension.ts`

1. **Remove** `ExtensionStep`, `seedFrom`, `seededRng`, and `extensionSchedule` (moved/superseded by `src/core/pacing.ts`).
2. **Add optional distribution modifiers** to `buildDistribution`:
   ```ts
   export interface DistributionOptions {
     readonly extraZeroPct?: number;
     readonly preferLowerTiers?: boolean;
   }

   const LOWER_TIER_BIAS = [1.6, 1.3, 1.0, 0.6, 0.3] as const;

   export function buildDistribution(
     ceilingMin: number,
     level: ExtensionLevel,
     options?: DistributionOptions
   ): WeightedOutcome[];
   ```
   - `zeroPct = clamp(config.zeroPct + (options?.extraZeroPct ?? 0), 0, 100)`
   - Multiply `config.weights[index]` by `options?.preferLowerTiers ? (LOWER_TIER_BIAS[index] ?? 1) : 1` before normalizing the remaining `100 - zeroPct` across the 5 tier fractions `[0.15, 0.30, 0.50, 0.75, 1.00]`.
   - When `options` is omitted, behavior is 100% identical to existing tests (`25 min, intense` → `0: 5%, 4: 9.5%, 8: 19%, 13: 28.5%, 19: 23.75%, 25: 14.25%`).
3. **Add sub-minute outcomes for short blocks (`plannedMs < SHORT_BLOCK_MAX_MIN * MS.minute`):**
   - When `plannedMs < SHORT_BLOCK_MAX_MIN * MS.minute` (1–2 min blocks) and `rawCeilingMin >= 1` (or `hardStop` allows room):
     - Compute `rawCeilingMs = Math.min(plannedMs * config.fraction, config.maxMin * MS.minute, prefs.extensionMaxMin !== null ? prefs.extensionMaxMin * MS.minute : Number.POSITIVE_INFINITY, hardStopRoomMs)` multiplied by `burnout?.ceilingMultiplier ?? 1`.
     - Snap `rawCeilingMs` down to a `15s` multiple (`SHORT_BLOCK_STEP_MS = 15_000`). If `< 15_000`, return `{ extensionMs: 0, ceilingMs: 0 }`.
     - Build 5 tier outcomes at `EXTENSION_TIER_FRACTIONS` rounded to nearest `15s` (`Math.max(15_000, Math.round((ceilingMs * frac) / 15_000) * 15_000)`), capped at `ceilingMs`, deduplicated, and drawn with `zeroPct` + `preferLowerTiers`!
     - Example: `1 min` block in `intense` (`fraction = 1.0`) → `ceilingMs = 60s`, outcomes `{ 0s (5%), 15s (28.5%), 30s (28.5%), 45s (23.75%), 60s (14.25%) }`.
4. **Update `selectExtension` signature:**
   ```ts
   export function selectExtension(args: {
     plannedMs: number;
     prefs: Pick<Prefs, 'extensionEnabled' | 'extensionLevel' | 'extensionMaxMin' | 'hardStop'>;
     profile: LearningProfile;
     burnout?: BurnoutAssessment;
     hardStopAt: number | null;
     startedAt: number;
     rng: () => number;
   }): Selection;
   ```
   - Apply `burnout?.ceilingMultiplier ?? 1`:
     - If `<= 0` → `{ extensionMs: 0, ceilingMs: 0 }`.
     - Else `adjustedCeilingMin = ceilingMin < 1 ? 0 : Math.max(1, Math.floor(ceilingMin * multiplier))` (when `multiplier < 1` and `ceilingMin >= 1`, ensures `mild`/`high` scale down smoothly without collapsing unless `multiplier === 0`).
   - Pass `{ extraZeroPct: burnout?.extraZeroPct, preferLowerTiers: burnout?.preferLowerTiers }` to `buildDistribution`.

### 4.2 `src/core/timer.ts`

1. Remove `grantedExtensionMs`.
2. Update `snapshot(b: ActiveBlock, now: number): TimerSnapshot`:
   ```ts
   import { buildPacingProfile, displayedProgressAtActive } from './pacing';
   ```
   Inside the active (`phase === 'focus'`) branch:
   ```ts
   const activeMs = activeMsAt(b, now);
   const level = b.extensionLevel ?? 'intense';
   const pacing = buildPacingProfile(b.id, b.plannedMs, b.extensionMs, level);
   const progress = displayedProgressAtActive(activeMs, b.plannedMs, b.extensionMs, pacing);
   return {
     phase: 'focus',
     activeMs,
     remainingMs: Math.max(0, b.plannedMs * (1 - progress)),
     progress,
     endReason: null,
     endedAt: null,
   };
   ```

### 4.3 `src/core/schema.ts`

Update `prefsSchema` so `burnoutGuard` is validated and defaults to `true` for older v2 backup files:

```ts
const prefsSchema = z.object({
  onboarded: z.boolean(),
  theme: themeChoiceSchema,
  extensionEnabled: z.boolean(),
  extensionLevel: extensionLevelSchema,
  extensionMaxMin: z.number().nullable(),
  hardStop: hardStopSchema,
  burnoutGuard: z.boolean().default(true),
  sound: z.boolean(),
  haptics: z.boolean(),
  keepAwake: z.boolean(),
  reduceMotion: z.boolean(),
  highContrast: z.boolean(),
  lastDurationMin: z.number(),
});
```

---

## 5. Store, Persistence & Controller

### 5.1 `src/store/defaults.ts`

Add `burnoutGuard: true` to `createDefaultPrefs()`.

### 5.2 `src/store/persistence.ts`

1. In `sanitizePrefs`:
   ```ts
   burnoutGuard: asBoolean(raw.burnoutGuard) ?? d.burnoutGuard,
   ```
2. In `sanitizeActiveBlock`:
   ```ts
   const extensionLevel: ExtensionLevel | undefined =
     raw.extensionLevel === 'standard' ||
     raw.extensionLevel === 'intense' ||
     raw.extensionLevel === 'extreme'
       ? raw.extensionLevel
       : undefined;
   ```
   Include `...(extensionLevel ? { extensionLevel } : {})` on the returned `ActiveBlock`.
3. In `migrate(raw)`:
   ```ts
   if (version < 3) {
     if (isRecord(next.prefs) && next.prefs.burnoutGuard === undefined) {
       next.prefs = { ...next.prefs, burnoutGuard: true };
     }
   }
   ```

### 5.3 `src/controller/focusController.ts`

In `startBlock`:

1. Resolve `let session: Session | undefined` first (so we know whether `continueSession` reuses an existing `session.id`).
2. Compute:
   ```ts
   const level = effectiveLevel(profile, prefs.extensionLevel);
   const burnout = assessBurnout({
     now,
     level,
     enabled: prefs.burnoutGuard,
     blocks: current.blocks,
     breaks: current.breaks,
     sessions: current.sessions,
     activeSessionId: args.continueSession && session ? session.id : null,
     profile,
   });
   const { extensionMs, ceilingMs } = selectExtension({
     plannedMs,
     prefs,
     profile,
     burnout,
     hardStopAt,
     startedAt: now,
     rng: Math.random,
   });
   ```
3. Store `extensionLevel: level` on `ActiveBlock`.

---

## 6. Ticker, Ring Sync & UI Updates

### 6.1 `src/features/focus/useTicker.ts`

Replace the `extensionSchedule` loop with exact displayed-second boundary calculation:

```ts
const pacing = buildPacingProfile(
  block.id,
  block.plannedMs,
  block.extensionMs,
  block.extensionLevel ?? 'intense'
);
const nextFlipAtActive = nextDisplayBoundaryActiveMs(
  active,
  block.plannedMs,
  block.extensionMs,
  pacing
);
if (nextFlipAtActive !== null) {
  const untilFlip = nextFlipAtActive - active;
  if (untilFlip > 0) delay = untilFlip;
}
```

Then still clamp `delay` against `scheduledEndAt(block) - current` and `activeBreak` end time, scheduling `setTimeout(tick, Math.max(16, Math.ceil(delay) + 8))`.

### 6.2 `src/ui/TimerRing.tsx` & `src/features/focus/TimerScreen.tsx`

- In `TimerScreen.tsx`:
  - Memoize `pacing = useMemo(() => block ? buildPacingProfile(block.id, block.plannedMs, block.extensionMs, block.extensionLevel ?? 'intense') : null, [block?.id, block?.plannedMs, block?.extensionMs, block?.extensionLevel])`.
  - Compute `tickDurationMs = block && snap && snap.phase === 'focus' && pacing ? localTickDurationMs(snap.activeMs, block.plannedMs, block.extensionMs, pacing) : 1000`.
  - Pass `animationMs={tickDurationMs}` to `<TimerRing />` so the progress arc sweeps continuously across dilated seconds instead of finishing in 1000 ms and pausing.
  - Keep `TimerRing` internal `withTiming(target, { duration: animationMs, easing: Easing.linear })` (no layout changes, respects `useReducedMotionPref()`).

### 6.3 `src/features/focus/HomeScreen.tsx` & `ResultScreen.tsx`

- **`HomeScreen.tsx`:**
  - Read `profile = useProfile()`, `blocks = useBlocks()`, `breaks = useBreaks()`, `sessions = useSessions()`, `prefs = usePrefs()`.
  - Compute `burnout = useMemo(() => assessBurnout({ now, level: effectiveLevel(profile, prefs.extensionLevel), enabled: prefs.burnoutGuard, blocks, breaks, sessions, activeSessionId: null, profile }), [now, profile, prefs.extensionLevel, prefs.burnoutGuard, blocks, breaks, sessions])`.
  - When `prefs.extensionEnabled && prefs.burnoutGuard && (burnout.level === 'high' || burnout.level === 'cooldown')`, render a calm `<Banner />` inside the scroll content:
    - `cooldown`: `"Heavy stretch today — this block will end at your planned time."`
    - `high`: `"Long focus streak today — pacing will stay light."`
- **`ResultScreen.tsx`:**
  - Read `blocks = useBlocks()`, `breaks = useBreaks()`, `sessions = useSessions()`, `profile = useProfile()`, `prefs = usePrefs()`.
  - Compute `burnout = assessBurnout({ now: block.endedAt, level: effectiveLevel(profile, prefs.extensionLevel), enabled: prefs.burnoutGuard, blocks, breaks, sessions, activeSessionId: block.sessionId, profile })`.
  - When `burnout.suggestBreak`, show a calm meta line right above `"Take a break"`:
    `"${burnout.metrics.sessionBlocksSinceBreak} blocks without a break — a short rest helps."`

### 6.4 `src/features/focus/ExtensionInfoSheet.tsx` & `src/features/settings/SettingsScreen.tsx`

- **`ExtensionInfoSheet.tsx`:**
  - Rule 1:
    - `title`: `'Quiet, seamless pacing'`
    - `body`: `"Each block picks a hidden extra amount — sometimes none at all. Instead of jumping the clock, time gently paces itself while you focus."`
  - Rule 4:
    - `title`: `'Adapts & guards against burnout'`
    - `body`: `"Learns from your ratings and watches for heavy stretches without breaks, easing off automatically when you need a lighter finish."`
- **`SettingsScreen.tsx`:**
  - Inside the **Surprise** section card, add above `Hard stop`:
    ```tsx
    <ToggleRow
      label="Burnout protection"
      sublabel="Eases or pauses extensions after heavy stretches."
      value={prefs.burnoutGuard}
      onValueChange={(burnoutGuard) => patch({ burnoutGuard })}
    />
    ```

---

## 7. Pure Core Test Plan (`scripts/check-core.ts`)

Add/update assertions covering all of the following:

1. **Monotonicity & zero-overflow (`pacing.ts` + `timer.ts`):**
   - For `level` in `['standard', 'intense', 'extreme']`, for `plannedMs = 1 * MS.minute` (`extensionMs = 15s, 30s, 60s`) and `plannedMs = 25 * MS.minute` (`extensionMs = max ceiling`):
     - Step `now` from `START` to `START + plannedMs + extensionMs` in `500 ms` increments:
       - `snap.remainingMs <= plannedMs` (never exceeds `01:00` or `25:00`).
       - `snap.remainingMs <= prevRemainingMs` (never jumps upward at `55–59s` or anywhere else).
       - `snap.progress >= prevProgress`.
     - At `START + plannedMs + extensionMs`: `snap.phase === 'done'`, `snap.remainingMs === 0`, `snap.progress === 1`.
2. **Psychological zone curve (`pacing.ts`):**
   - Verify `activeAtDisplayedProgress(0.10, ...)` is closer to `0.10 * plannedMs` (near `1.0x`) than the goal-gradient stretch `activeAtDisplayedProgress(0.85, ...) - activeAtDisplayedProgress(0.65, ...)` on `standard` and `intense`.
   - Verify `nextDisplayBoundaryActiveMs` strictly advances and aligns with `Math.ceil(remainingMs / 1000)` transitions.
3. **Short-block sub-minute draws (`extension.ts`):**
   - On `plannedMs = 1 * MS.minute` (`intense`), sweeping `rng` across `0..1` produces multiple `15s`-step outcomes (`15s, 30s, 45s, 60s`) inside `ceilingMs`.
4. **Burnout thresholds (`burnout.ts`):**
   - Clean history → `level: 'none'`, `ceilingMultiplier: 1`.
   - Session blocks without break reaching `BURNOUT_THRESHOLDS[level].sessionBlocksWithoutBreak` → `level: 'mild'`, `suggestBreak: true`; adding a `BreakRecord` after those blocks restores `sessionBlocksSinceBreak === 0` and `level: 'none'`.
   - Daily focus reaching `dailyFocusMs` → `level: 'high'`, `ceilingMultiplier: 0.35`.
   - `tooMuchHardCount` recent `'too_much'` ratings → `level: 'cooldown'`, `ceilingMultiplier: 0`, `selectExtension` returns `extensionMs === 0`.
   - `enabled: false` (`burnoutGuard: false`) → always returns `level: 'none'`, `ceilingMultiplier: 1`.
5. **v2 → v3 backup compatibility (`schema.ts`):**
   - `parseExport` accepts a v2 export object missing `prefs.burnoutGuard` and fills `burnoutGuard: true`.

---

## 8. File Change Matrix

| File                                        | Action     | Purpose                                                                       |
| ------------------------------------------- | ---------- | ----------------------------------------------------------------------------- |
| `src/core/types.ts`                         | Modify     | `Prefs.burnoutGuard`, `ActiveBlock.extensionLevel`, `BurnoutAssessment` types |
| `src/core/constants.ts`                     | Modify     | `SCHEMA_VERSION = 3`, `SHORT_BLOCK_*`, `BURNOUT_THRESHOLDS`                   |
| `src/core/pacing.ts`                        | **Create** | 4-zone continuous time-dilation curve & `O(1)` boundary solver                |
| `src/core/burnout.ts`                       | **Create** | Daily/session/friction burnout assessment engine                              |
| `src/core/extension.ts`                     | Modify     | Remove `extensionSchedule`, add short-block 15s draws & burnout modifiers     |
| `src/core/timer.ts`                         | Modify     | Replace `grantedExtensionMs` with continuous `displayedProgressAtActive`      |
| `src/core/schema.ts`                        | Modify     | Add `burnoutGuard: z.boolean().default(true)`                                 |
| `src/store/defaults.ts`                     | Modify     | Default `burnoutGuard: true`                                                  |
| `src/store/persistence.ts`                  | Modify     | Sanitize `burnoutGuard` + `ActiveBlock.extensionLevel`; v3 migration          |
| `src/controller/focusController.ts`         | Modify     | Assess burnout at `startBlock`; store `extensionLevel` on `ActiveBlock`       |
| `src/features/focus/useTicker.ts`           | Modify     | Wake on exact `nextDisplayBoundaryActiveMs` flips                             |
| `src/features/focus/TimerScreen.tsx`        | Modify     | Pass dynamic `localTickDurationMs` to `TimerRing`                             |
| `src/features/focus/HomeScreen.tsx`         | Modify     | Show calm `high`/`cooldown` burnout banner when active                        |
| `src/features/focus/ResultScreen.tsx`       | Modify     | Show gentle break nudge when `burnout.suggestBreak`                           |
| `src/features/focus/ExtensionInfoSheet.tsx` | Modify     | Update copy for seamless pacing & burnout protection                          |
| `src/features/settings/SettingsScreen.tsx`  | Modify     | Add `Burnout protection` toggle under **Surprise**                            |
| `scripts/check-core.ts`                     | Modify     | Add monotonicity, 1-min, pacing zone, burnout & v2-import assertions          |

---

## 9. Phased Execution & Commit Plan

1. **Phase 1 — Pure Core (`types.ts`, `constants.ts`, `pacing.ts`, `burnout.ts`, `extension.ts`, `timer.ts`, `schema.ts`, `check-core.ts`):**
   - Run `pnpm typecheck && pnpm lint && pnpm check:core`
   - Commit: `feat(core): continuous psychological pacing and burnout thresholds`
2. **Phase 2 — Store, Persistence & Controller (`defaults.ts`, `persistence.ts`, `focusController.ts`):**
   - Run `pnpm typecheck && pnpm lint && pnpm check:core`
   - Commit: `feat(controller): wire burnout guard and pacing level into focus start`
3. **Phase 3 — Ticker, UI Sync, Nudges & Settings (`useTicker.ts`, `TimerScreen.tsx`, `HomeScreen.tsx`, `ResultScreen.tsx`, `ExtensionInfoSheet.tsx`, `SettingsScreen.tsx`):**
   - Run `pnpm format && pnpm typecheck && pnpm lint && pnpm check:core`
   - Commit: `feat(ui): boundary-aligned ticker, pacing ring sync and burnout nudges`

---

## 10. Device Verification Checklist

1. **1-min block (`Intense` and `Extreme`):** Starts at `01:00`, never displays `> 01:00`, never jumps upward at `55–59s`, and completes smoothly at `00:00`.
2. **25-min block (`Standard`, `Intense`, `Extreme`):** Smooth ticks through opening, halfway, and final-third stretches; clean final 5–10s landing; ring arc matches `mm:ss` progress.
3. **Kill & relaunch mid-block:** Resumes at the exact smoothed second with zero jump.
4. **Burnout protection:** Completing consecutive blocks without a break or logging `Too much` triggers calm nudges and tempers extensions; taking a break resets the session streak; disabling `Burnout protection` in Settings restores full draws.
5. `grep -R "grantedExtensionMs\|extensionSchedule" src` returns zero matches; `pnpm typecheck && pnpm lint && pnpm check:core` all green.
