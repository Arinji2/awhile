import { PermissionStatus } from 'expo';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Prefs } from '@/core/types';

export type PermissionResult = 'granted' | 'denied';

const CHANNEL_SOUND = 'chime.wav';
const createdChannels = new Set<string>();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function getPermissionStatus(): Promise<PermissionResult> {
  try {
    const current = await Notifications.getPermissionsAsync();
    return current.granted ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function ensurePermission(): Promise<PermissionResult> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (current.status !== PermissionStatus.UNDETERMINED || !current.canAskAgain) return 'denied';
    const next = await Notifications.requestPermissionsAsync();
    return next.granted ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

function channelId(prefs: Prefs): string {
  return `complete-s${prefs.sound ? 1 : 0}-h${prefs.haptics ? 1 : 0}`;
}

async function ensureChannel(prefs: Prefs): Promise<string | undefined> {
  if (Platform.OS !== 'android') return undefined;
  const id = channelId(prefs);
  if (createdChannels.has(id)) return id;
  try {
    await Notifications.setNotificationChannelAsync(id, {
      name: 'Focus complete',
      importance: Notifications.AndroidImportance.HIGH,
      sound: prefs.sound ? CHANNEL_SOUND : null,
      vibrationPattern: prefs.haptics ? [0, 220, 120, 220] : null,
      enableVibrate: prefs.haptics,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
    createdChannels.add(id);
  } catch {
    // Scheduling below still uses the id; the platform will ignore a missing channel.
  }
  return id;
}

async function cancelScheduled(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Notification scheduling is best effort.
  }
}

export async function cancelPending(): Promise<void> {
  await cancelScheduled();
  try {
    await Notifications.dismissAllNotificationsAsync();
  } catch {
    // Notification dismissal is best effort.
  }
}

async function scheduleAt(endAt: number, prefs: Prefs, title: string, body: string): Promise<void> {
  await cancelScheduled();
  if (endAt <= Date.now() + 1000) return;
  const id = await ensureChannel(prefs);
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: prefs.sound ? CHANNEL_SOUND : false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: endAt,
        ...(id === undefined ? {} : { channelId: id }),
      },
    });
  } catch {
    // Never let a failed alert block a focus transition.
  }
}

/** Content is deliberately constant: it must never reveal a hidden extension boundary. */
export async function scheduleCompletion(endAt: number, prefs: Prefs): Promise<void> {
  await scheduleAt(endAt, prefs, 'Focus block complete', 'Nice work. Open Awhile to wrap up.');
}

export async function scheduleBreakEnd(endAt: number, prefs: Prefs): Promise<void> {
  await scheduleAt(endAt, prefs, "Break's over", 'Ready when you are.');
}

export async function scheduleTest(prefs: Prefs): Promise<void> {
  await ensurePermission();
  await scheduleAt(
    Date.now() + 5000,
    prefs,
    'Test alert',
    'If you can see this, completion alerts work on this device.'
  );
}
