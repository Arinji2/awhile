import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { buildPacingProfile, nextDisplayBoundaryActiveMs } from '@/core/pacing';
import { activeMsAt, scheduledEndAt, snapshot } from '@/core/timer';
import { reconcile } from '@/controller/focusController';
import { useAppStore } from '@/store/useAppStore';

/** Refreshes on block-relative second boundaries; timing itself uses timestamps. */
export function useTicker(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return undefined;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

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
