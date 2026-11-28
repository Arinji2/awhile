import { BURNOUT_THRESHOLDS, MS } from './constants';
import { dayKey } from './time';
import type {
  BreakRecord,
  BurnoutAssessment,
  BurnoutLevel,
  BurnoutReason,
  BurnoutMetrics,
  ExtensionLevel,
  FocusBlockRecord,
  LearningProfile,
  Session,
} from './types';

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

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

function assessment(
  level: BurnoutLevel,
  reason: BurnoutReason,
  ceilingMultiplier: number,
  extraZeroPct: number,
  preferLowerTiers: boolean,
  suggestBreak: boolean,
  suggestLighter: boolean,
  metrics: BurnoutMetrics
): BurnoutAssessment {
  return {
    level,
    reason,
    ceilingMultiplier,
    extraZeroPct,
    preferLowerTiers,
    suggestBreak,
    suggestLighter,
    metrics,
  };
}

export function assessBurnout(input: BurnoutInput): BurnoutAssessment {
  const key = dayKey(input.now);
  const todayBlocks = input.blocks.filter((block) => dayKey(block.startedAt) === key);
  const todayFocusMs = sum(todayBlocks.map((block) => block.activeMs));
  const todayExtraMs = sum(
    todayBlocks.map((block) => Math.max(0, block.activeMs - block.plannedMs))
  );

  let sessionBlocksSinceBreak = 0;
  let sessionFocusMsSinceBreak = 0;
  if (input.activeSessionId !== null) {
    const sessionBreaks = input.breaks.filter((entry) => entry.sessionId === input.activeSessionId);
    const lastBreakEnd = sessionBreaks.reduce(
      (latest, entry) => Math.max(latest, entry.endedAt),
      0
    );
    const sinceBreak = input.blocks.filter(
      (block) => block.sessionId === input.activeSessionId && block.startedAt >= lastBreakEnd
    );
    sessionBlocksSinceBreak = sinceBreak.length;
    sessionFocusMsSinceBreak = sum(sinceBreak.map((block) => block.activeMs));
  }

  const recentBlocks = input.blocks
    .filter((block) => input.now - block.endedAt <= MS.day)
    .slice(-3);
  const recentEarlyCount = recentBlocks.filter(
    (block) => block.endReason === 'early' && block.activeMs < 0.9 * block.plannedMs
  ).length;
  const recentRatings = input.profile.ratings
    .filter((rating) => input.now - rating.at <= MS.day)
    .slice(0, 4);
  const recentTooMuchCount = recentRatings.filter((rating) => rating.rating === 'too_much').length;
  const lastRating = recentRatings[0]?.rating ?? null;

  const metrics: BurnoutMetrics = {
    todayFocusMs,
    todayExtraMs,
    sessionBlocksSinceBreak,
    sessionFocusMsSinceBreak,
    recentEarlyCount,
    recentTooMuchCount,
  };

  if (!input.enabled) {
    return assessment('none', 'none', 1, 0, false, false, false, metrics);
  }

  const th = BURNOUT_THRESHOLDS[input.level];

  if (
    recentTooMuchCount >= th.tooMuchHardCount ||
    (todayFocusMs >= th.dailyFocusMs * 1.25 &&
      sessionBlocksSinceBreak >= th.sessionBlocksWithoutBreak) ||
    (recentEarlyCount >= th.earlyFrictionCount && todayFocusMs >= th.dailyFocusMs * 0.75)
  ) {
    const reason: BurnoutReason =
      recentTooMuchCount >= th.tooMuchHardCount ? 'recent_friction' : 'overload';
    return assessment('cooldown', reason, 0, 100, true, true, true, metrics);
  }

  if (
    todayFocusMs >= th.dailyFocusMs ||
    todayExtraMs >= th.dailyExtraMs ||
    recentTooMuchCount >= th.tooMuchSoftCount ||
    recentEarlyCount >= th.earlyFrictionCount ||
    sessionBlocksSinceBreak >= th.sessionBlocksWithoutBreak + 1 ||
    sessionFocusMsSinceBreak >= th.sessionFocusWithoutBreakMs * 1.25
  ) {
    let reason: BurnoutReason = 'daily_load';
    if (todayFocusMs < th.dailyFocusMs && todayExtraMs < th.dailyExtraMs) {
      if (recentTooMuchCount >= th.tooMuchSoftCount || recentEarlyCount >= th.earlyFrictionCount) {
        reason = 'recent_friction';
      } else {
        reason = 'session_streak';
      }
    }
    return assessment('high', reason, 0.35, 50, true, true, true, metrics);
  }

  if (
    sessionBlocksSinceBreak >= th.sessionBlocksWithoutBreak ||
    sessionFocusMsSinceBreak >= th.sessionFocusWithoutBreakMs ||
    lastRating === 'too_much' ||
    todayFocusMs >= th.dailyFocusMs * 0.75 ||
    todayExtraMs >= th.dailyExtraMs * 0.75
  ) {
    let reason: BurnoutReason = 'session_streak';
    if (
      sessionBlocksSinceBreak < th.sessionBlocksWithoutBreak &&
      sessionFocusMsSinceBreak < th.sessionFocusWithoutBreakMs
    ) {
      reason = lastRating === 'too_much' ? 'recent_friction' : 'daily_load';
    }
    return assessment(
      'mild',
      reason,
      0.65,
      15,
      true,
      sessionBlocksSinceBreak >= th.sessionBlocksWithoutBreak,
      false,
      metrics
    );
  }

  return assessment('none', 'none', 1, 0, false, false, false, metrics);
}
