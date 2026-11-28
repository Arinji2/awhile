import { buildPacingProfile, displayedProgressAtActive } from './pacing';
import type { ActiveBlock, EndReason } from './types';

export type Phase = 'focus' | 'done';

export interface TimerSnapshot {
  phase: Phase;
  activeMs: number;
  remainingMs: number;
  progress: number;
  endReason: Exclude<EndReason, 'early'> | null;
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
    return done(b, b.activeMsAccrued, 'hard_stop', hs);
  }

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
}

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
