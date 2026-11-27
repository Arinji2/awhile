import * as Haptics from 'expo-haptics';

import { useAppStore } from '@/store/useAppStore';

function isEnabled(): boolean {
  return useAppStore.getState().prefs.haptics;
}

export function tap(): void {
  if (!isEnabled()) return;
  void Haptics.selectionAsync().catch(() => undefined);
}

export function light(): void {
  if (!isEnabled()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export function medium(): void {
  if (!isEnabled()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
}

export function success(): void {
  if (!isEnabled()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
