import { PACING_SHORT_BLOCK_MS } from './constants';
import type { ExtensionLevel } from './types';

const SAMPLES = 128;

interface ZoneProfile {
  readonly entryEnd: number;
  readonly halfwayEnd: number;
  readonly landingStart: number;
  readonly entryWeight: number;
  readonly flowWeight: number;
  readonly goalWeight: number;
  readonly landingWeight: number;
  readonly maxRatio: number;
}

const ZONES: Record<ExtensionLevel, ZoneProfile> = {
  standard: {
    entryEnd: 0.22,
    halfwayEnd: 0.58,
    landingStart: 0.92,
    entryWeight: 0.1,
    flowWeight: 1.15,
    goalWeight: 1.55,
    landingWeight: 0.1,
    maxRatio: 2.2,
  },
  intense: {
    entryEnd: 0.18,
    halfwayEnd: 0.55,
    landingStart: 0.92,
    entryWeight: 0.22,
    flowWeight: 1.1,
    goalWeight: 1.5,
    landingWeight: 0.2,
    maxRatio: 1.95,
  },
  extreme: {
    entryEnd: 0.12,
    halfwayEnd: 0.52,
    landingStart: 0.94,
    entryWeight: 0.55,
    flowWeight: 1.05,
    goalWeight: 1.3,
    landingWeight: 0.4,
    maxRatio: 1.65,
  },
};

export type PacingZone = 'entry' | 'flow' | 'goal' | 'landing';

export interface PacingProfile {
  readonly plannedMs: number;
  readonly extensionMs: number;
  readonly cdf: Float64Array;
  readonly knots: Float64Array;
  readonly entryEnd: number;
  readonly halfwayEnd: number;
  readonly landingStart: number;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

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

function smoothstep(from: number, to: number, value: number): number {
  const t = clamp((value - from) / (to - from), 0, 1);
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

export function buildPacingProfile(
  blockId: string,
  plannedMs: number,
  extensionMs: number,
  level: ExtensionLevel
): PacingProfile {
  const base = ZONES[level];
  const rng = seededRng(seedFrom(blockId));
  const jitter = () => (rng() * 2 - 1) * 0.025;
  const variation = () => 0.9 + rng() * 0.2;

  let entryEnd = clamp(base.entryEnd + jitter(), 0.06, 0.3);
  let halfwayEnd = clamp(base.halfwayEnd + jitter(), entryEnd + 0.15, 0.72);
  let landingStart = clamp(base.landingStart + jitter(), halfwayEnd + 0.15, 0.97);
  if (plannedMs <= PACING_SHORT_BLOCK_MS) {
    entryEnd = Math.min(entryEnd, 0.14);
    landingStart = Math.min(landingStart, 0.9);
    landingStart = Math.max(landingStart, halfwayEnd + 0.15);
  }

  const weights = [0.07, 1.15, 1.5, 0.12] as const;
  const entryWeight = weights[0] * variation() + base.entryWeight * 0.5;
  const flowWeight = base.flowWeight * variation();
  const goalWeight = base.goalWeight * variation();
  const landingWeight = weights[3] * variation() + base.landingWeight * 0.5;

  const raw = new Float64Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i += 1) {
    const d = (i + 0.5) / SAMPLES;
    let weight = entryWeight;
    weight += (flowWeight - entryWeight) * smoothstep(entryEnd - 0.05, entryEnd + 0.05, d);
    weight += (goalWeight - flowWeight) * smoothstep(halfwayEnd - 0.05, halfwayEnd + 0.05, d);
    weight +=
      (landingWeight - goalWeight) * smoothstep(landingStart - 0.05, landingStart + 0.05, d);
    raw[i] = Math.max(0.05, weight);
  }

  if (plannedMs > 0 && extensionMs / plannedMs > 0.75) {
    let excess = 0;
    for (let i = 0; i < SAMPLES; i += 1) {
      if (raw[i] > base.maxRatio) {
        excess += raw[i] - base.maxRatio;
        raw[i] = base.maxRatio;
      }
    }
    let headroom = 0;
    for (let i = 0; i < SAMPLES; i += 1) headroom += base.maxRatio - raw[i];
    if (headroom > 0) {
      for (let i = 0; i < SAMPLES; i += 1) {
        raw[i] += (excess * (base.maxRatio - raw[i])) / headroom;
      }
    }
  }

  const sum = raw.reduce((total, weight) => total + weight, 0);
  const cdf = new Float64Array(SAMPLES + 1);
  const knots = new Float64Array(SAMPLES + 1);
  cdf[0] = 0;
  for (let i = 0; i < SAMPLES; i += 1) {
    cdf[i + 1] = cdf[i] + raw[i] / sum;
    knots[i] = plannedMs * (i / SAMPLES) + extensionMs * cdf[i];
  }
  knots[SAMPLES] = plannedMs + extensionMs;
  cdf[SAMPLES] = 1;

  return {
    plannedMs,
    extensionMs,
    cdf,
    knots,
    entryEnd,
    halfwayEnd,
    landingStart,
  };
}

export function pacingZoneAt(profile: PacingProfile, progress: number): PacingZone {
  if (progress < profile.entryEnd) return 'entry';
  if (progress < profile.halfwayEnd) return 'flow';
  if (progress < profile.landingStart) return 'goal';
  return 'landing';
}

export function activeAtDisplayedProgress(
  d: number,
  plannedMs: number,
  extensionMs: number,
  profile: PacingProfile
): number {
  const clamped = clamp(d, 0, 1);
  const scaled = clamped * SAMPLES;
  const index = Math.min(SAMPLES - 1, Math.floor(scaled));
  const fraction = scaled - index;
  const left = profile.cdf[index] ?? 0;
  const right = profile.cdf[index + 1] ?? 1;
  const integral = left + (right - left) * fraction;
  return plannedMs * clamped + extensionMs * integral;
}

export function displayedProgressAtActive(
  activeMs: number,
  plannedMs: number,
  extensionMs: number,
  profile: PacingProfile
): number {
  if (activeMs <= 0) return 0;
  if (plannedMs <= 0 || activeMs >= profile.knots[SAMPLES]) return 1;

  let low = 0;
  let high = SAMPLES;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if ((profile.knots[mid] ?? 0) <= activeMs) low = mid + 1;
    else high = mid;
  }
  const index = Math.max(0, low - 1);
  const left = profile.knots[index] ?? 0;
  const right = profile.knots[index + 1] ?? profile.knots[SAMPLES];
  const fraction = right > left ? (activeMs - left) / (right - left) : 0;
  return (index + fraction) / SAMPLES;
}

export function nextDisplayBoundaryActiveMs(
  activeMs: number,
  plannedMs: number,
  extensionMs: number,
  profile: PacingProfile
): number | null {
  if (plannedMs <= 0) return null;
  const progress = displayedProgressAtActive(activeMs, plannedMs, extensionMs, profile);
  const remainingMs = Math.max(0, plannedMs * (1 - progress));
  if (remainingMs <= 0) return null;
  const currentSec = Math.ceil(remainingMs / MS_SECOND);
  const targetRemaining = Math.max(0, (currentSec - 1) * MS_SECOND);
  const nextProgress = 1 - targetRemaining / plannedMs;
  return activeAtDisplayedProgress(nextProgress, plannedMs, extensionMs, profile);
}

export function localTickDurationMs(
  activeMs: number,
  plannedMs: number,
  extensionMs: number,
  profile: PacingProfile
): number {
  const next = nextDisplayBoundaryActiveMs(activeMs, plannedMs, extensionMs, profile);
  if (next === null || plannedMs <= 0) return 1000;
  const progress = displayedProgressAtActive(activeMs, plannedMs, extensionMs, profile);
  const remainingMs = Math.max(0, plannedMs * (1 - progress));
  const currentSec = Math.ceil(remainingMs / MS_SECOND);
  const prevProgress = clamp(1 - (currentSec * MS_SECOND) / plannedMs, 0, 1);
  const previous = activeAtDisplayedProgress(prevProgress, plannedMs, extensionMs, profile);
  return Math.max(400, Math.min(2800, Math.round(next - previous)));
}

const MS_SECOND = 1000;
