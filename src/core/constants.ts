import type { ExtensionLevel } from './types';

export const SCHEMA_VERSION = 3;
export const MS = { second: 1000, minute: 60_000, hour: 3_600_000, day: 86_400_000 } as const;
export const DURATION_PRESETS_MIN = [15, 25, 45, 60] as const;
export const MIN_DURATION_MIN = 1;
export const MAX_DURATION_MIN = 720;
export const BREAK_PRESETS_MIN = [5, 10, 15] as const;
export const EXTENSION_MAX_OPTIONS_MIN = [15, 30, 60, 90] as const;
export const MIN_TRACKED_MS_TO_KEEP = 5_000;
export const LABEL_MAX_LENGTH = 40;
export const STEP_MIN = -1;
export const STEP_MAX = 1;
export const SHORT_BLOCK_MAX_MIN = 3;
export const SHORT_BLOCK_STEP_MS = 15_000;
export const PACING_SHORT_BLOCK_MS = 5 * MS.minute;

export interface BurnoutLevelThresholds {
  readonly dailyFocusMs: number;
  readonly dailyExtraMs: number;
  readonly sessionBlocksWithoutBreak: number;
  readonly sessionFocusWithoutBreakMs: number;
  readonly earlyFrictionCount: number;
  readonly tooMuchSoftCount: number;
  readonly tooMuchHardCount: number;
}

export const BURNOUT_THRESHOLDS: Record<ExtensionLevel, BurnoutLevelThresholds> = {
  standard: {
    dailyFocusMs: 180 * MS.minute,
    dailyExtraMs: 45 * MS.minute,
    sessionBlocksWithoutBreak: 2,
    sessionFocusWithoutBreakMs: 75 * MS.minute,
    earlyFrictionCount: 2,
    tooMuchSoftCount: 1,
    tooMuchHardCount: 2,
  },
  intense: {
    dailyFocusMs: 240 * MS.minute,
    dailyExtraMs: 75 * MS.minute,
    sessionBlocksWithoutBreak: 3,
    sessionFocusWithoutBreakMs: 105 * MS.minute,
    earlyFrictionCount: 2,
    tooMuchSoftCount: 2,
    tooMuchHardCount: 3,
  },
  extreme: {
    dailyFocusMs: 300 * MS.minute,
    dailyExtraMs: 120 * MS.minute,
    sessionBlocksWithoutBreak: 4,
    sessionFocusWithoutBreakMs: 150 * MS.minute,
    earlyFrictionCount: 3,
    tooMuchSoftCount: 2,
    tooMuchHardCount: 3,
  },
};
