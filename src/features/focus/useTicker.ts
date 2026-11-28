import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  buildPacingProfile,
  localTickDurationMs,
  nextDisplayBoundaryActiveMs,
  pacingZoneAt,
  type PacingZone,
} from '@/core/pacing';
import { activeMsAt, scheduledEndAt, snapshot } from '@/core/timer';
import { reconcile } from '@/controller/focusController';
import { logDev } from '@/store/devStore';
import { useAppStore } from '@/store/useAppStore';

const ZONE_LABEL: Record<PacingZone, string> = {
  entry: 'settling in — near normal speed',
  flow: 'deep flow — quietly absorbing extra time',
  goal: 'momentum peak — strongest stretch',
  landing: 'final landing — crisp finish',
};

/** Refreshes on block-relative second boundaries; timing itself uses timestamps. */
export function useTicker(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return undefined;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    let lastZone: PacingZone | null = null;
    let lastRateBucket = 1;

    const tick = () => {
      if (stopped) return;
      const current = Date.now();
      setNow(current);

      const state = useAppStore.getState();
      const block = state.runtime.block;
      let delay = 1000;

      if (block !== null) {
        const snap = snapshot(block, current);
        if (snap.phase === 'done') void reconcile(current, 'tick');

        // Align with the displayed second, which is relative to the block's own clock.
        const active = activeMsAt(block, current);
        const remainder = active % 1000;
        delay = remainder === 0 ? 1000 : 1000 - remainder;

        const pacing = buildPacingProfile(
          block.id,
          block.plannedMs,
          block.extensionMs,
          block.extensionLevel ?? 'intense'
        );
        const nextFlipAtActive = nextDisplayBoundaryActiveMs(
          active,
          block.plannedMs,
          block.extensionMs,
          pacing
        );
        if (nextFlipAtActive !== null) {
          const untilFlip = nextFlipAtActive - active;
          if (untilFlip > 0) delay = untilFlip;
        }

        const zone = pacingZoneAt(pacing, snap.progress);
        if (zone !== lastZone) {
          logDev(
            'Pacing phase',
            `${ZONE_LABEL[zone]} · ${Math.round(snap.progress * 100)}% shown`,
            'accent'
          );
          lastZone = zone;
        }
        const tickMs = localTickDurationMs(active, block.plannedMs, block.extensionMs, pacing);
        const bucket = Math.round(tickMs / 200) * 0.2;
        if (Math.abs(bucket - lastRateBucket) >= 0.15) {
          if (bucket > 1) {
            logDev(
              'Time slowed',
              `${bucket.toFixed(1)}× slower · ${tickMs}ms per displayed second`,
              'warn'
            );
          } else {
            logDev('Time normal', `1.0× · ${tickMs}ms per second — no stretch`, 'success');
          }
          lastRateBucket = bucket;
        }

        const end = scheduledEndAt(block);
        if (end !== null) {
          const untilEnd = end - current;
          if (untilEnd > 0 && untilEnd < delay) delay = untilEnd;
        }
      }

      const activeBreak = state.runtime.breakState;
      if (activeBreak !== null && activeBreak.plannedMs !== null) {
        const untilEnd = activeBreak.startedAt + activeBreak.plannedMs - current;
        if (untilEnd <= 0) void reconcile(current, 'tick');
        else if (untilEnd < delay) delay = untilEnd;
      }

      timeout = setTimeout(tick, Math.max(16, Math.ceil(delay) + 8));
    };

    const start = () => {
      if (timeout === null) tick();
    };
    const stop = () => {
      stopped = true;
      if (timeout !== null) {
        clearTimeout(timeout);
        timeout = null;
      }
    };
    const onAppState = (status: AppStateStatus) => {
      if (status === 'active') {
        stopped = false;
        start();
      } else {
        stop();
      }
    };

    const subscription = AppState.addEventListener('change', onAppState);
    if (AppState.currentState === 'active') start();

    return () => {
      stop();
      subscription.remove();
    };
  }, [enabled]);

  return now;
}
