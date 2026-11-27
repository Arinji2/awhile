import { AppState } from 'react-native';

import { reconcile, rescheduleRunning } from './focusController';

let initialized = false;

async function onLaunch(): Promise<void> {
  await reconcile(Date.now(), 'launch');
  await rescheduleRunning();
}

async function onForeground(): Promise<void> {
  await reconcile(Date.now(), 'foreground');
  await rescheduleRunning();
}

/** Call once after hydration. Returns a function that removes the AppState listener. */
export function initLifecycle(): () => void {
  if (initialized) return () => undefined;
  initialized = true;

  void onLaunch().catch(() => undefined);

  const subscription = AppState.addEventListener('change', (status) => {
    if (status === 'active') void onForeground().catch(() => undefined);
  });

  return () => {
    subscription.remove();
    initialized = false;
  };
}
