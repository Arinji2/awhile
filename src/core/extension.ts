import type { ExtensionStyle, HardStop, LearningProfile, Prefs } from './types';
import {
  EXTENSION_FRACTION_OF_PLANNED,
  GLOBAL_MAX_EXTENSION_MIN,
  MS,
  STEP_MAX,
  STEP_MIN,
} from './constants';

export const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

export function baseCeilingMin(plannedMin: number): number {
  return Math.floor(Math.min(plannedMin * EXTENSION_FRACTION_OF_PLANNED, GLOBAL_MAX_EXTENSION_MIN));
}

export interface CeilingInput {
  plannedMs: number;
  userCapMin: number;
  hardStop: HardStop;
  hardStopAt: number | null;
  startedAt: number;
}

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

const BASE_TIER_FRACTIONS = [0.2, 1 / 3, 8 / 15, 0.8] as const;
const BASE_TIER_WEIGHTS = [25, 20, 15, 5] as const;
const ZERO_PCT_BY_STEP = [60, 50, 42, 35, 30, 25] as const;

const STYLE_OFFSET: Record<ExtensionStyle, number> = { gentle: -1, standard: 0, more: 1 };

export function effectiveStep(profile: LearningProfile, style: ExtensionStyle): number {
  return clamp(profile.step + STYLE_OFFSET[style], STEP_MIN, STEP_MAX);
}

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
