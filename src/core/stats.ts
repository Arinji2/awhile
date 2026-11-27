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
