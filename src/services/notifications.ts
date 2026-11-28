import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import type { Prefs } from '@/core/types';
import { logDev } from '@/store/devStore';

export type PermissionResult = 'granted' | 'denied';

const CHANNEL_SOUND = 'chime.wav';
const createdChannels = new Set<string>();
let alertSoundEnabled = true;
const isNative = Platform.OS !== 'web';

if (isNative) {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const foreground = AppState.currentState === 'active';
      logDev(
        'Notification received',
        `${String(notification.request.content.title ?? 'Awhile')}${foreground ? ' · app open' : ' · background'}`,
        'info'
      );
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        // The in-app cue handles foreground endings; the system alert handles
        // background/killed endings. Avoid playing both at once.
        shouldPlaySound: alertSoundEnabled && !foreground,
        shouldSetBadge: false,
      };
    },
    handleError: (_id, error) => {
      logDev('Notification error', String(error), 'warn');
    },
  });
}

export async function getPermissionStatus(): Promise<PermissionResult> {
  if (!isNative) return 'denied';
  try {
    const current = await Notifications.getPermissionsAsync();
    return current.granted ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function ensurePermission(): Promise<PermissionResult> {
  if (!isNative) return 'denied';
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'denied';
    const next = await Notifications.requestPermissionsAsync();
    const result: PermissionResult = next.granted ? 'granted' : 'denied';
    logDev('Notification permission', result, result === 'granted' ? 'success' : 'warn');
    return result;
  } catch (error) {
    logDev('Notification permission error', String(error), 'warn');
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
    logDev('Alert channel ready', `${id} · sound ${prefs.sound ? 'on' : 'off'}`, 'info');
  } catch (error) {
    logDev('Alert channel failed', String(error), 'warn');
  }
  return id;
}

async function cancelScheduled(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    logDev('Alert cancel failed', String(error), 'warn');
  }
}

export async function cancelPending(): Promise<void> {
  if (!isNative) return;
  await cancelScheduled();
  try {
    await Notifications.dismissAllNotificationsAsync();
  } catch (error) {
    logDev('Alert dismiss failed', String(error), 'warn');
  }
}

async function scheduleAt(endAt: number, prefs: Prefs, title: string, body: string): Promise<void> {
  if (!isNative) return;
  await cancelScheduled();
  alertSoundEnabled = prefs.sound;
  if (endAt <= Date.now() + 1000) {
    logDev('Alert skipped', 'scheduled time was already in the past', 'warn');
    return;
  }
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
    logDev('Alert scheduled', `${title} · ${new Date(endAt).toLocaleTimeString()}`, 'info');
  } catch (error) {
    logDev('Alert schedule failed', String(error), 'warn');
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
  const permission = await ensurePermission();
  if (permission === 'denied') {
    logDev('Test alert blocked', 'notification permission denied', 'warn');
    return;
  }
  await scheduleAt(
    Date.now() + 5000,
    prefs,
    'Test alert',
    'If you can see this, completion alerts work on this device.'
  );
}
