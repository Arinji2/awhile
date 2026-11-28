import { AccessibilityInfo } from 'react-native';

import {
  LABEL_MAX_LENGTH,
  MAX_DURATION_MIN,
  MIN_DURATION_MIN,
  MIN_TRACKED_MS_TO_KEEP,
  MS,
} from '@/core/constants';
import { assessBurnout } from '@/core/burnout';
import { clamp, effectiveLevel, selectExtension } from '@/core/extension';
import { applyRating } from '@/core/profile';
import {
  activeMsAt,
  pauseBlock as pauseBlockAt,
  pausedMsTotal,
  resumeBlock as resumeBlockAt,
  scheduledEndAt,
  snapshot,
} from '@/core/timer';
import { nextOccurrence } from '@/core/time';
import type {
  ActiveBlock,
  ActiveBreak,
  BreakRecord,
  EndReason,
  FocusBlockRecord,
  Flow,
  Rating,
  Session,
} from '@/core/types';
import { logDev, setDevRoll } from '@/store/devStore';
import { flushPersist } from '@/store/persistence';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import * as haptics from '@/services/haptics';
import * as notifications from '@/services/notifications';
import * as sound from '@/services/sound';

export type ReconcileSource = 'launch' | 'foreground' | 'tick' | 'action';

interface FinalizeInput {
  reason: EndReason;
  activeMs: number;
  endedAt: number;
  cue: boolean;
}

function store() {
  return useAppStore.getState();
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function finalize(block: ActiveBlock, input: FinalizeInput): Promise<void> {
  const current = store();
  if (current.runtime.block?.id !== block.id) return;

  if (input.reason === 'early' && input.activeMs < MIN_TRACKED_MS_TO_KEEP) {
    const sessionId = current.runtime.sessionId;
    const hasHistory =
      sessionId !== null &&
      (current.blocks.some((item) => item.sessionId === sessionId) ||
        current.breaks.some((item) => item.sessionId === sessionId));
    current.discardBlock();
    if (hasHistory) store().setFlow({ kind: 'ready' });
  } else {
    const record: FocusBlockRecord = {
      id: block.id,
      sessionId: block.sessionId,
      plannedMs: block.plannedMs,
      startedAt: block.startedAt,
      endedAt: input.endedAt,
      activeMs: input.activeMs,
      pausedMs: pausedMsTotal(block, input.endedAt),
      extensionEnabled: block.extensionEnabled,
      extensionSelectedMs: block.extensionMs,
      endReason: input.reason,
      rating: null,
      ratedAt: null,
    };
    current.finalizeBlock(record);
  }

  if (input.cue) {
    logDev(
      'Cue fired',
      `true end · ${input.reason.replace('_', ' ')} · ${Math.round(input.activeMs / 1000)}s tracked`,
      'success'
    );
    await sound.playChime(store().prefs);
    haptics.success();
    AccessibilityInfo.announceForAccessibility('Block complete');
  }

  await flushPersist();
  await notifications.cancelPending();
}

async function finishBreak(endedAt: number, cue: boolean): Promise<void> {
  const current = store();
  const active = current.runtime.breakState;
  if (active === null) return;
  const planned = active.plannedMs;
  const durationMs = Math.max(
    0,
    Math.min(endedAt - active.startedAt, planned === null ? Number.POSITIVE_INFINITY : planned)
  );
  const record: BreakRecord = {
    id: active.id,
    sessionId: active.sessionId,
    startedAt: active.startedAt,
    endedAt,
    plannedMs: planned,
    durationMs,
  };
  current.endBreak(record);

  if (cue) {
    await sound.playChime(store().prefs);
    haptics.success();
  }

  await flushPersist();
  await notifications.cancelPending();
}

export async function reconcile(now: number, source: ReconcileSource): Promise<void> {
  const current = store();
  const block = current.runtime.block;
  if (block !== null) {
    const snap = snapshot(block, now);
    if (snap.phase === 'done' && snap.endReason !== null && snap.endedAt !== null) {
      await finalize(block, {
        reason: snap.endReason,
        activeMs: snap.activeMs,
        endedAt: snap.endedAt,
        cue: source === 'tick',
      });
    }
  }

  const afterBlock = store();
  const activeBreak = afterBlock.runtime.breakState;
  if (
    activeBreak !== null &&
    activeBreak.plannedMs !== null &&
    now >= activeBreak.startedAt + activeBreak.plannedMs
  ) {
    await finishBreak(activeBreak.startedAt + activeBreak.plannedMs, source === 'tick');
  }
}

let startInFlight = false;

export async function startBlock(args: {
  durationMin: number;
  label: string;
  continueSession: boolean;
}): Promise<void> {
  if (startInFlight) return;
  startInFlight = true;
  sound.stopChime();

  try {
    await reconcile(Date.now(), 'action');
    // Take the clock only after every await so the first second isn't already gone.
    const now = Date.now();

    const current = store();
    const { prefs, profile } = current;
    const durationMin = clamp(Math.round(args.durationMin), MIN_DURATION_MIN, MAX_DURATION_MIN);
    const plannedMs = durationMin * MS.minute;
    const hardStopAt =
      prefs.hardStop.mode === 'time' ? nextOccurrence(prefs.hardStop.minutesOfDay, now) : null;

    let session: Session | undefined;
    if (args.continueSession && current.runtime.sessionId !== null) {
      session = current.sessions.find((item) => item.id === current.runtime.sessionId);
    }
    if (session === undefined) {
      session = { id: newId(), startedAt: now, endedAt: null, label: args.label };
    }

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
    setDevRoll({ extensionMs, ceilingMs, level, burnoutLevel: burnout.level });
    logDev(
      'Hidden extra picked',
      extensionMs > 0
        ? `+${Math.round(extensionMs / MS.second)}s added · max ${Math.round(ceilingMs / MS.second)}s · ${level}`
        : `No extra this block · ${level}`,
      extensionMs > 0 ? 'accent' : 'info'
    );
    logDev(
      'Burnout guard',
      burnout.level === 'none'
        ? 'none — full extension allowed'
        : `${burnout.level} — ${burnout.reason.replace('_', ' ')}`,
      burnout.level === 'none' ? 'success' : 'warn'
    );

    const block: ActiveBlock = {
      id: newId(),
      sessionId: session.id,
      plannedMs,
      extensionMs,
      ceilingMs,
      extensionEnabled: prefs.extensionEnabled && ceilingMs > 0,
      extensionLevel: level,
      startedAt: now,
      status: 'running',
      activeMsAccrued: 0,
      lastResumedAt: now,
      pauses: [],
      hardStopAt,
    };

    // The block is visible immediately; persistence and alerts follow it.
    current.beginBlock(block, session);
    current.patchPrefs({ lastDurationMin: durationMin });
    useUiStore.getState().initDraft(durationMin);
    haptics.medium();

    const endAt = scheduledEndAt(block);
    void flushPersist().then(() => {
      const end = scheduledEndAt(block);
      if (end !== null) {
        logDev(
          'Background alert set',
          `one notification at ${new Date(end).toLocaleTimeString()}`,
          'info'
        );
        void notifications.scheduleCompletion(end, store().prefs);
      }
    });
    if (endAt === null) void notifications.cancelPending();
  } finally {
    startInFlight = false;
  }
}

export async function pauseBlock(): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  const current = store();
  const block = current.runtime.block;
  if (block === null || block.status !== 'running') return;

  current.replaceBlock(pauseBlockAt(block, now));
  await flushPersist();
  await notifications.cancelPending();
  haptics.light();
}

export async function resumeBlock(): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  const current = store();
  const block = current.runtime.block;
  if (block === null || block.status !== 'paused') return;

  const resumed = resumeBlockAt(block, now);
  current.replaceBlock(resumed);
  await flushPersist();

  const endAt = scheduledEndAt(resumed);
  if (endAt !== null) await notifications.scheduleCompletion(endAt, store().prefs);
  haptics.light();
}

export async function finishBlock(): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  const current = store();
  const block = current.runtime.block;
  if (block === null) return;

  const snap = snapshot(block, now);
  if (snap.phase === 'done' && snap.endReason !== null && snap.endedAt !== null) {
    await finalize(block, {
      reason: snap.endReason,
      activeMs: snap.activeMs,
      endedAt: snap.endedAt,
      cue: false,
    });
    return;
  }

  await finalize(block, {
    reason: 'early',
    activeMs: activeMsAt(block, now),
    endedAt: now,
    cue: false,
  });
}

export async function rateBlock(blockId: string, rating: Rating | null): Promise<void> {
  const now = Date.now();
  const current = store();
  const block = current.blocks.find((item) => item.id === blockId);
  if (block === undefined || block.ratedAt !== null) return;

  if (rating !== null) current.setProfile(applyRating(current.profile, rating, now));
  store().rateBlock(blockId, rating);
  await flushPersist();
}

export async function startBreak(durationMin: number | null): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  const current = store();
  const sessionId = current.runtime.sessionId;
  if (sessionId === null) return;

  const active: ActiveBreak = {
    id: newId(),
    sessionId,
    startedAt: now,
    plannedMs: durationMin === null ? null : Math.round(durationMin * MS.minute),
  };
  current.beginBreak(active);

  await flushPersist();
  if (active.plannedMs !== null) {
    await notifications.scheduleBreakEnd(now + active.plannedMs, store().prefs);
  }
}

export async function endBreak(endedAt?: number): Promise<void> {
  const now = endedAt ?? Date.now();
  await reconcile(now, 'action');
  await finishBreak(now, endedAt === undefined);
}

export async function finishSession(): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  const current = store();
  const id = current.runtime.sessionId;
  if (id === null) return;

  current.finishSession(id, now);
  await flushPersist();
  await notifications.cancelPending();
}

export async function startAnotherBlock(): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  const blocks = store().blocks;
  const last = blocks.length > 0 ? blocks[blocks.length - 1] : undefined;
  const durationMin =
    last === undefined ? store().prefs.lastDurationMin : Math.round(last.plannedMs / MS.minute);
  await startBlock({ durationMin, label: '', continueSession: true });
}

export async function startAnotherSession(): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  await startBlock({
    durationMin: store().prefs.lastDurationMin,
    label: '',
    continueSession: false,
  });
}

export async function leaveSummary(tab: 'focus' | 'insights'): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  store().setFlow({ kind: 'idle' });
  useUiStore.getState().setTab(tab);
  await flushPersist();
  await notifications.cancelPending();
}

export async function updateLabel(text: string): Promise<void> {
  const now = Date.now();
  await reconcile(now, 'action');
  const current = store();
  const sessionId = current.runtime.sessionId;
  if (sessionId === null) return;

  current.setSessionLabel(sessionId, text.slice(0, LABEL_MAX_LENGTH));
  await flushPersist();
}

export async function rescheduleRunning(): Promise<void> {
  const current = store();
  const block = current.runtime.block;
  if (block === null || block.status !== 'running') return;
  const endAt = scheduledEndAt(block);
  if (endAt !== null) await notifications.scheduleCompletion(endAt, current.prefs);
}

export function currentFlow(): Flow {
  return store().runtime.flow;
}
