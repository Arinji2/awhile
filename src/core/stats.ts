import { MS } from './constants';
import { dayKey } from './time';
import type { BreakRecord, FocusBlockRecord, Session } from './types';

export interface DailySummary {
  focusMs: number;
  plannedMs: number;
  extraMs: number;
  blockCount: number;
  sessionCount: number;
}

export type DailyMap = Map<string, DailySummary>;

export interface WeekEntry {
  dayKey: string;
  summary: DailySummary;
}

export interface Records {
  longestBlockMs: number;
  bestDayMs: number;
  totalBlocks: number;
  totalFocusMs: number;
}

export interface SessionTotals {
  actualMs: number;
  plannedMs: number;
  extraMs: number;
  breakMs: number;
  blockCount: number;
}

export interface PlannedVsActual {
  plannedMs: number;
  actualMs: number;
}

export interface FocusWindow {
  readonly key: 'morning' | 'afternoon' | 'evening' | 'night';
  readonly label: string;
  readonly completionPct: number;
  readonly count: number;
  readonly averageMs: number;
}

export interface DurationMatch {
  readonly minutes: number;
  readonly completionPct: number;
  readonly likedCount: number;
  readonly count: number;
}

export interface LabelShare {
  readonly label: string;
  readonly ms: number;
  readonly pct: number;
}

export const emptySummary = (): DailySummary => ({
  focusMs: 0,
  plannedMs: 0,
  extraMs: 0,
  blockCount: 0,
  sessionCount: 0,
});

function summaryFor(daily: ReadonlyMap<string, DailySummary>, key: string): DailySummary {
  const existing = daily.get(key);
  if (!existing) return emptySummary();
  return { ...existing };
}

export function dailySummaries(
  blocks: readonly FocusBlockRecord[],
  sessions: readonly Session[]
): DailyMap {
  const map: DailyMap = new Map();
  const get = (key: string): DailySummary => {
    const existing = map.get(key);
    if (existing) return existing;
    const created = emptySummary();
    map.set(key, created);
    return created;
  };

  for (const block of blocks) {
    const summary = get(dayKey(block.startedAt));
    summary.focusMs += block.activeMs;
    summary.plannedMs += block.plannedMs;
    summary.extraMs += Math.max(0, block.activeMs - block.plannedMs);
    summary.blockCount += 1;
  }

  for (const session of sessions) {
    get(dayKey(session.startedAt)).sessionCount += 1;
  }

  return map;
}

export function weekSeries(
  daily: ReadonlyMap<string, DailySummary>,
  weekStart: number
): WeekEntry[] {
  const start = new Date(weekStart);
  const entries: WeekEntry[] = [];
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = dayKey(date.getTime());
    entries.push({ dayKey: key, summary: summaryFor(daily, key) });
  }
  return entries;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? 0;
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

export function typicalBlockMs(blocks: readonly FocusBlockRecord[]): number {
  return median(blocks.map((b) => b.activeMs));
}

export function plannedVsActual(blocks: readonly FocusBlockRecord[]): PlannedVsActual {
  return blocks.reduce<PlannedVsActual>(
    (acc, block) => ({
      plannedMs: acc.plannedMs + block.plannedMs,
      actualMs: acc.actualMs + block.activeMs,
    }),
    { plannedMs: 0, actualMs: 0 }
  );
}

export function records(
  blocks: readonly FocusBlockRecord[],
  daily: ReadonlyMap<string, DailySummary>
): Records {
  const longestBlockMs = blocks.reduce((max, block) => Math.max(max, block.activeMs), 0);
  let bestDayMs = 0;
  for (const summary of daily.values()) {
    bestDayMs = Math.max(bestDayMs, summary.focusMs);
  }
  return {
    longestBlockMs,
    bestDayMs,
    totalBlocks: blocks.length,
    totalFocusMs: blocks.reduce((sum, block) => sum + block.activeMs, 0),
  };
}

export function sessionTotals(
  session: Session,
  blocks: readonly FocusBlockRecord[],
  breaks: readonly BreakRecord[]
): SessionTotals {
  const sessionBlocks = blocks.filter((block) => block.sessionId === session.id);
  const sessionBreaks = breaks.filter((item) => item.sessionId === session.id);
  return {
    actualMs: sessionBlocks.reduce((sum, block) => sum + block.activeMs, 0),
    plannedMs: sessionBlocks.reduce((sum, block) => sum + block.plannedMs, 0),
    extraMs: sessionBlocks.reduce(
      (sum, block) => sum + Math.max(0, block.activeMs - block.plannedMs),
      0
    ),
    breakMs: sessionBreaks.reduce((sum, item) => sum + item.durationMs, 0),
    blockCount: sessionBlocks.length,
  };
}

export function shortBlockSuggestion(blocks: readonly FocusBlockRecord[]): number | null {
  const recent = blocks.slice(-5);
  if (recent.length < 3) return null;
  const shortFinishes = recent.filter(
    (block) => block.endReason === 'early' && block.activeMs < 0.9 * block.plannedMs
  );
  if (shortFinishes.length < 3) return null;
  const medianActiveMin = median(recent.map((block) => block.activeMs)) / MS.minute;
  const medianPlannedMin = median(recent.map((block) => block.plannedMs)) / MS.minute;
  const suggested = Math.max(5, Math.floor(medianActiveMin / 5) * 5);
  return suggested < medianPlannedMin ? suggested : null;
}

function bucketForHour(hour: number): FocusWindow['key'] {
  if (hour >= 5 && hour <= 11) return 'morning';
  if (hour >= 12 && hour <= 16) return 'afternoon';
  if (hour >= 17 && hour <= 20) return 'evening';
  return 'night';
}

const WINDOW_LABELS: Record<FocusWindow['key'], string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  night: 'Night',
};

export function focusWindows(blocks: readonly FocusBlockRecord[]): FocusWindow[] {
  const keys: FocusWindow['key'][] = ['morning', 'afternoon', 'evening', 'night'];
  return keys.map((key) => {
    const matches = blocks.filter(
      (block) => bucketForHour(new Date(block.startedAt).getHours()) === key
    );
    const completed = matches.filter((block) => block.endReason !== 'early').length;
    return {
      key,
      label: WINDOW_LABELS[key],
      completionPct: matches.length === 0 ? 0 : Math.round((completed / matches.length) * 100),
      count: matches.length,
      averageMs:
        matches.length === 0 ? 0 : Math.round(sum(matches.map((b) => b.activeMs)) / matches.length),
    };
  });
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function durationSweetSpot(blocks: readonly FocusBlockRecord[]): DurationMatch[] {
  const usage = new Map<number, number>();
  for (const block of blocks) {
    const minutes = Math.round(block.plannedMs / MS.minute);
    usage.set(minutes, (usage.get(minutes) ?? 0) + 1);
  }
  const presets = [15, 25, 45, 60];
  const topUsed = [...usage.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([minutes]) => minutes);
  const minutes = [...new Set([...presets, ...topUsed])].slice(0, 5);
  return minutes.map((minute) => {
    const matches = blocks.filter((block) => Math.round(block.plannedMs / MS.minute) === minute);
    const completed = matches.filter((block) => block.endReason !== 'early').length;
    return {
      minutes: minute,
      completionPct: matches.length === 0 ? 0 : Math.round((completed / matches.length) * 100),
      likedCount: matches.filter((block) => block.rating === 'liked').length,
      count: matches.length,
    };
  });
}

export function labelBreakdown(
  blocks: readonly FocusBlockRecord[],
  sessions: readonly Session[]
): LabelShare[] {
  const labels = new Map<string, number>();
  for (const block of blocks) {
    const label =
      sessions.find((session) => session.id === block.sessionId)?.label || 'Focus session';
    labels.set(label, (labels.get(label) ?? 0) + block.activeMs);
  }
  const total = sum([...labels.values()]);
  return [...labels.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([label, ms]) => ({
      label,
      ms,
      pct: total === 0 ? 0 : Math.round((ms / total) * 100),
    }));
}
