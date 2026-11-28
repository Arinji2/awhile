import AsyncStorage from '@react-native-async-storage/async-storage';

import type { SharedRoom } from './types';

const CLIENT_KEY = 'awhile.v1.shared.client';
const ROOM_KEY = 'awhile.v1.shared.room';

function newClientId(): string {
  return `client-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function getClientId(): Promise<string> {
  const existing = await AsyncStorage.getItem(CLIENT_KEY);
  if (existing) return existing;
  const created = newClientId();
  await AsyncStorage.setItem(CLIENT_KEY, created);
  return created;
}

export async function saveSharedRoom(room: SharedRoom, token: string): Promise<void> {
  await AsyncStorage.setItem(ROOM_KEY, JSON.stringify({ room, token }));
}

export async function loadSharedRoom(): Promise<{ room: SharedRoom; token: string } | null> {
  const raw = await AsyncStorage.getItem(ROOM_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { room?: SharedRoom; token?: string };
    return value.room && value.token ? { room: value.room, token: value.token } : null;
  } catch {
    return null;
  }
}
