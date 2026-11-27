import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { reconcile } from '@/controller/focusController';
import { useAppStore } from '@/store/useAppStore';
import { snapshot } from '@/core/timer';

/** Refreshes once per displayed second; timing itself always comes from timestamps. */
export function useTicker(enabled: boolean): number {
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let interval: ReturnType<typeof setInterval> | null = null;
    let lastSecond = -1;

    const tick = () => {
      const current = Date.now();
      const second = Math.floor(current / 1000);
      if (second !== lastSecond) {
        lastSecond = second;
        setNow(current);
      }
      const state = useAppStore.getState();
      const active = state.runtime.block;
      if (active !== null) {
        const snap = snapshot(active, current);
        if (snap.phase === 'done') void reconcile(current, 'tick');
      }
      const activeBreak = state.runtime.breakState;
      if (
        activeBreak !== null &&
        activeBreak.plannedMs !== null &&
        current >= activeBreak.startedAt + activeBreak.plannedMs
      ) {
        void reconcile(current, 'tick');
      }
    };

    const start = () => {
      if (interval === null) interval = setInterval(tick, 250);
    };
    const stop = () => {
      if (interval !== null) {
        clearInterval(interval);
        interval = null;
      }
    };
    const onAppState = (status: AppStateStatus) => {
      if (status === 'active') start();
      else stop();
    };

    const subscription = AppState.addEventListener('change', onAppState);
    if (AppState.currentState === 'active') start();
    const frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      stop();
      subscription.remove();
    };
  }, [enabled]);

  return now;
}
