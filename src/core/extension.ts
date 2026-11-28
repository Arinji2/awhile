import { MS, SHORT_BLOCK_MAX_MIN, SHORT_BLOCK_STEP_MS, STEP_MAX, STEP_MIN } from './constants';
import type { BurnoutAssessment, ExtensionLevel, HardStop, LearningProfile, Prefs } from './types';

export const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

export interface LevelConfig {
  readonly fraction: number;
  readonly maxMin: number;
  readonly zeroPct: number;
  readonly weights: readonly number[];
}

export const EXTENSION_LEVELS: Record<ExtensionLevel, LevelConfig> = {
  standard: { fraction: 0.5, maxMin: 30, zeroPct: 15, weights: [25, 30, 25, 15, 5] },
  intense: { fraction: 1, maxMin: 60, zeroPct: 5, weights: [10, 20, 30, 25, 15] },
  extreme: { fraction: 1.5, maxMin: 90, zeroPct: 0, weights: [5, 15, 30, 30, 20] },
};

export const EXTENSION_LEVEL_ORDER: readonly ExtensionLevel[] = ['standard', 'intense', 'extreme'];

export const EXTENSION_TIER_FRACTIONS = [0.15, 0.3, 0.5, 0.75, 1] as const;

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

export interface WeightedOutcome {
  readonly minutes: number;
  readonly pct: number;
}

export interface DistributionOptions {
  readonly extraZeroPct?: number;
  readonly preferLowerTiers?: boolean;
}

const LOWER_TIER_BIAS = [1.6, 1.3, 1.0, 0.6, 0.3] as const;

function distributionFor(
  ceilingMin: number,
  level: ExtensionLevel,
  options: DistributionOptions | undefined,
  quantumMin: number
): WeightedOutcome[] {
  if (ceilingMin < quantumMin) return [{ minutes: 0, pct: 100 }];
  const config = EXTENSION_LEVELS[level];
  const zeroPct = clamp(config.zeroPct + (options?.extraZeroPct ?? 0), 0, 100);
  const weights = config.weights.map(
    (weight, index) => weight * (options?.preferLowerTiers ? (LOWER_TIER_BIAS[index] ?? 1) : 1)
  );
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const merged = new Map<number, number>();
  weights.forEach((weight, index) => {
    const fraction = EXTENSION_TIER_FRACTIONS[index] ?? 0.15;
    const minutes = Math.min(
      ceilingMin,
      Math.max(quantumMin, Math.round((ceilingMin * fraction) / quantumMin) * quantumMin)
    );
    merged.set(minutes, (merged.get(minutes) ?? 0) + ((100 - zeroPct) * weight) / weightSum);
  });
  const out: WeightedOutcome[] = [{ minutes: 0, pct: zeroPct }];
  [...merged.entries()]
    .sort((a, b) => a[0] - b[0])
    .forEach(([minutes, pct]) => out.push({ minutes, pct }));
  return out;
}

export function buildDistribution(
  ceilingMin: number,
  level: ExtensionLevel,
  options?: DistributionOptions
): WeightedOutcome[] {
  return distributionFor(ceilingMin, level, options, 1);
}

export function pickExtensionMs(dist: readonly WeightedOutcome[], rng: () => number): number {
  const total = dist.reduce((sum, outcome) => sum + outcome.pct, 0);
  let r = rng() * total;
  for (const outcome of dist) {
    if (r < outcome.pct) return outcome.minutes * MS.minute;
    r -= outcome.pct;
  }
  return 0;
}

export function effectiveLevel(profile: LearningProfile, level: ExtensionLevel): ExtensionLevel {
  const chosen = EXTENSION_LEVEL_ORDER.indexOf(level);
  const step = clamp(Math.round(profile.step), STEP_MIN, STEP_MAX);
  const index = clamp(chosen + step, 0, EXTENSION_LEVEL_ORDER.length - 1);
  return EXTENSION_LEVEL_ORDER[index] ?? level;
}

export interface Selection {
  extensionMs: number;
  ceilingMs: number;
}

export function selectExtension(args: {
  plannedMs: number;
  prefs: Pick<Prefs, 'extensionEnabled' | 'extensionLevel' | 'extensionMaxMin' | 'hardStop'>;
  profile: LearningProfile;
  burnout?: BurnoutAssessment;
  hardStopAt: number | null;
  startedAt: number;
  rng: () => number;
}): Selection {
  if (!args.prefs.extensionEnabled) return { extensionMs: 0, ceilingMs: 0 };

  const level = effectiveLevel(args.profile, args.prefs.extensionLevel);
  const multiplier = args.burnout?.ceilingMultiplier ?? 1;
  if (multiplier <= 0) return { extensionMs: 0, ceilingMs: 0 };

  const options: DistributionOptions = {
    extraZeroPct: args.burnout?.extraZeroPct,
    preferLowerTiers: args.burnout?.preferLowerTiers,
  };

  if (args.plannedMs < SHORT_BLOCK_MAX_MIN * MS.minute) {
    const config = EXTENSION_LEVELS[level];
    const hardStopRoomMs =
      args.prefs.hardStop.mode === 'noExtend'
        ? 0
        : args.prefs.hardStop.mode === 'time' && args.hardStopAt !== null
          ? Math.max(0, args.hardStopAt - args.startedAt - args.plannedMs)
          : Number.POSITIVE_INFINITY;
    const capMs =
      args.prefs.extensionMaxMin === null
        ? Number.POSITIVE_INFINITY
        : args.prefs.extensionMaxMin * MS.minute;
    const rawMs = Math.min(
      args.plannedMs * config.fraction,
      config.maxMin * MS.minute,
      capMs,
      hardStopRoomMs
    );
    const ceilingMs = Math.floor((rawMs * multiplier) / SHORT_BLOCK_STEP_MS) * SHORT_BLOCK_STEP_MS;
    if (ceilingMs < SHORT_BLOCK_STEP_MS) return { extensionMs: 0, ceilingMs: 0 };
    const dist = distributionFor(
      ceilingMs / MS.minute,
      level,
      options,
      SHORT_BLOCK_STEP_MS / MS.minute
    );
    return { extensionMs: pickExtensionMs(dist, args.rng), ceilingMs };
  }

  const ceilingMin = computeCeilingMin({
    plannedMs: args.plannedMs,
    level,
    maxMin: args.prefs.extensionMaxMin,
    hardStop: args.prefs.hardStop,
    hardStopAt: args.hardStopAt,
    startedAt: args.startedAt,
  });
  const adjustedCeilingMin = ceilingMin < 1 ? 0 : Math.max(1, Math.floor(ceilingMin * multiplier));
  const dist = buildDistribution(adjustedCeilingMin, level, options);
  return {
    extensionMs: pickExtensionMs(dist, args.rng),
    ceilingMs: adjustedCeilingMin * MS.minute,
  };
}
