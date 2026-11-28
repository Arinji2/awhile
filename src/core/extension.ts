import type { ExtensionLevel, HardStop, LearningProfile, Prefs } from './types';
import { MS, STEP_MAX, STEP_MIN } from './constants';

export const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

export interface LevelConfig {
  /** Ceiling as a fraction of the planned duration. */
  readonly fraction: number;
  /** Hard absolute ceiling in minutes. */
  readonly maxMin: number;
  /** Probability of no extension at all, in percent. */
  readonly zeroPct: number;
  /** Relative weights for the five tier outcomes. */
  readonly weights: readonly number[];
}

export const EXTENSION_LEVELS: Record<ExtensionLevel, LevelConfig> = {
  standard: { fraction: 0.5, maxMin: 30, zeroPct: 15, weights: [25, 30, 25, 15, 5] },
  intense: { fraction: 1, maxMin: 60, zeroPct: 5, weights: [10, 20, 30, 25, 15] },
  extreme: { fraction: 1.5, maxMin: 90, zeroPct: 0, weights: [5, 15, 30, 30, 20] },
};

export const EXTENSION_LEVEL_ORDER: readonly ExtensionLevel[] = ['standard', 'intense', 'extreme'];

export const EXTENSION_TIER_FRACTIONS = [0.15, 0.3, 0.5, 0.75, 1] as const;

/** Duration-based ceiling for a level, rounded down to whole minutes. */
export function baseCeilingMin(plannedMin: number, level: ExtensionLevel): number {
  const config = EXTENSION_LEVELS[level];
  return Math.floor(Math.min(plannedMin * config.fraction, config.maxMin));
}

export interface CeilingInput {
  plannedMs: number;
  level: ExtensionLevel;
  maxMin: number | null;
  hardStop: HardStop;
  hardStopAt: number | null;
  startedAt: number;
}

/** Final ceiling in whole minutes. Never negative. */
export function computeCeilingMin(i: CeilingInput): number {
  if (i.hardStop.mode === 'noExtend') return 0;
  let c = baseCeilingMin(i.plannedMs / MS.minute, i.level);
  if (i.maxMin !== null) c = Math.min(c, i.maxMin);
  if (i.hardStop.mode === 'time' && i.hardStopAt !== null) {
    const roomMin = Math.floor((i.hardStopAt - i.startedAt - i.plannedMs) / MS.minute);
    c = Math.min(c, roomMin);
  }
  return Math.max(0, c);
}

export interface ExtensionStep {
  /** Active time at which this slice becomes part of the visible countdown. */
  readonly atMs: number;
  readonly amountMs: number;
}

function seedFrom(id: string): number {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Splits the secretly chosen extension into small slices at random points
 * during the planned block. Derived from the block id so it survives restarts
 * without changing the stored model.
 */
export function extensionSchedule(
  blockId: string,
  plannedMs: number,
  extensionMs: number
): ExtensionStep[] {
  if (extensionMs <= 0 || plannedMs <= 0) return [];

  const totalSeconds = Math.max(1, Math.round(extensionMs / MS.second));
  // Five-second slices, roughly ten seconds apart. Very long extensions use
  // fewer, larger slices so the schedule stays bounded at 240 entries.
  const count = Math.min(240, Math.ceil(totalSeconds / 5));
  const rng = seededRng(seedFrom(blockId));
  const weights = Array.from({ length: count }, () => 0.9 + rng() * 0.2);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);

  let remainingSeconds = totalSeconds;
  const amounts = weights.map((weight, index) => {
    if (index === count - 1) return remainingSeconds;
    const share = Math.max(
      1,
      Math.min(
        remainingSeconds - (count - index - 1),
        Math.round((totalSeconds * weight) / weightSum)
      )
    );
    remainingSeconds -= share;
    return share;
  });

  // Random moments across the block, with a minimum gap so they never spam
  // the same stretch of the countdown.
  const windowStart = Math.round(plannedMs * 0.05);
  const span = Math.max(1, Math.round(plannedMs * 0.9));
  const windowEnd = windowStart + span;
  const minGap = Math.min(10 * MS.second, Math.floor(span / Math.max(1, count - 1)));
  let times = weights.map(() => windowStart + Math.round(rng() * span));
  times.sort((a, b) => a - b);
  for (let index = 1; index < times.length; index += 1) {
    times[index] = Math.max(times[index] ?? 0, (times[index - 1] ?? 0) + minGap);
  }
  if ((times[count - 1] ?? 0) > windowEnd) {
    const shift = (times[count - 1] ?? windowEnd) - windowEnd;
    times = times.map((at) => Math.max(windowStart, at - shift));
    for (let index = 1; index < times.length; index += 1) {
      times[index] = Math.max(times[index] ?? 0, (times[index - 1] ?? 0) + minGap);
    }
  }
  // Dense schedules fall back to even spacing rather than clustering.
  if ((times[count - 1] ?? 0) > windowEnd) {
    times = weights.map((_, index) => windowStart + Math.round(((index + 0.5) / count) * span));
  }

  return times.map((atMs, index) => ({
    atMs,
    amountMs: (amounts[index] ?? 0) * MS.second,
  }));
}

export interface WeightedOutcome {
  readonly minutes: number;
  readonly pct: number;
}

/** Learning can move the chosen level by one notch in either direction. */
export function effectiveLevel(profile: LearningProfile, level: ExtensionLevel): ExtensionLevel {
  const chosen = EXTENSION_LEVEL_ORDER.indexOf(level);
  const step = clamp(Math.round(profile.step), STEP_MIN, STEP_MAX);
  const index = clamp(chosen + step, 0, EXTENSION_LEVEL_ORDER.length - 1);
  return EXTENSION_LEVEL_ORDER[index] ?? level;
}

/** Distribution always contains {minutes: 0}. Percentages sum to 100. */
export function buildDistribution(ceilingMin: number, level: ExtensionLevel): WeightedOutcome[] {
  if (ceilingMin < 1) return [{ minutes: 0, pct: 100 }];
  const config = EXTENSION_LEVELS[level];
  const weightSum = config.weights.reduce((sum, weight) => sum + weight, 0);
  const merged = new Map<number, number>();
  config.weights.forEach((weight, index) => {
    const fraction = EXTENSION_TIER_FRACTIONS[index] ?? 0.15;
    const minutes = Math.min(ceilingMin, Math.max(1, Math.round(ceilingMin * fraction)));
    merged.set(minutes, (merged.get(minutes) ?? 0) + ((100 - config.zeroPct) * weight) / weightSum);
  });
  const out: WeightedOutcome[] = [{ minutes: 0, pct: config.zeroPct }];
  [...merged.entries()]
    .sort((a, b) => a[0] - b[0])
    .forEach(([minutes, pct]) => out.push({ minutes, pct }));
  return out;
}

/** One draw, once per block, at block start. `rng` returns [0,1). */
export function pickExtensionMs(dist: readonly WeightedOutcome[], rng: () => number): number {
  const total = dist.reduce((sum, outcome) => sum + outcome.pct, 0);
  let r = rng() * total;
  for (const outcome of dist) {
    if (r < outcome.pct) return outcome.minutes * MS.minute;
    r -= outcome.pct;
  }
  return 0;
}

export interface Selection {
  extensionMs: number;
  ceilingMs: number;
}

export function selectExtension(args: {
  plannedMs: number;
  prefs: Pick<Prefs, 'extensionEnabled' | 'extensionLevel' | 'extensionMaxMin' | 'hardStop'>;
  profile: LearningProfile;
  hardStopAt: number | null;
  startedAt: number;
  rng: () => number;
}): Selection {
  if (!args.prefs.extensionEnabled) return { extensionMs: 0, ceilingMs: 0 };
  const level = effectiveLevel(args.profile, args.prefs.extensionLevel);
  const ceilingMin = computeCeilingMin({
    plannedMs: args.plannedMs,
    level,
    maxMin: args.prefs.extensionMaxMin,
    hardStop: args.prefs.hardStop,
    hardStopAt: args.hardStopAt,
    startedAt: args.startedAt,
  });
  const dist = buildDistribution(ceilingMin, level);
  return { extensionMs: pickExtensionMs(dist, args.rng), ceilingMs: ceilingMin * MS.minute };
}
