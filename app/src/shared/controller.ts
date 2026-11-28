import { assessBurnout } from '@/core/burnout';
import { effectiveLevel, selectExtension } from '@/core/extension';
import { MS } from '@/core/constants';
import { scheduledEndAt } from '@/core/timer';
import type { ActiveBlock } from '@/core/types';
import { flushPersist } from '@/store/persistence';
import { useAppStore } from '@/store/useAppStore';
import * as notifications from '@/services/notifications';
import { createRoom, extractRoomToken, getRoom, joinRoom, roomShareUrl, startRoom } from './api';
import { getClientId, loadSharedRoom, saveSharedRoom } from './persistence';
import type { SharedRoom } from './types';

function localTimestamp(serverTimestamp: number, serverNow: number): number {
  return Date.now() + (serverTimestamp - serverNow);
}

function sharedBlock(room: SharedRoom, label: string): ActiveBlock | null {
  if (room.startedAt === null || room.endsAt === null) return null;
  const startedAt = localTimestamp(room.startedAt, room.serverNow);
  const sessionId = `shared-${room.id}`;
  return {
    id: `shared-block-${room.id}`,
    sessionId,
    plannedMs: room.rules.plannedMs,
    extensionMs: room.rules.extensionMs,
    ceilingMs: room.rules.extensionMs,
    extensionEnabled: room.rules.extensionMs > 0,
    extensionLevel: room.rules.extensionLevel,
    startedAt,
    status: 'running',
    activeMsAccrued: 0,
    lastResumedAt: startedAt,
    pauses: [],
    hardStopAt: null,
  };
}

async function enterRunningRoom(room: SharedRoom, label: string): Promise<void> {
  const block = sharedBlock(room, label);
  if (!block) return;
  const now = Date.now();
  const session = { id: block.sessionId, startedAt: block.startedAt, endedAt: null, label };
  useAppStore.getState().beginBlock(block, session);
  await flushPersist();
  const end = scheduledEndAt(block);
  if (end !== null && end > now)
    await notifications.scheduleCompletion(end, useAppStore.getState().prefs);
}

export async function createAndStartSharedRoom(args: {
  durationMin: number;
  label: string;
}): Promise<string> {
  const state = useAppStore.getState();
  const clientId = await getClientId();
  const level = effectiveLevel(state.profile, state.prefs.extensionLevel);
  const burnout = assessBurnout({
    now: Date.now(),
    level,
    enabled: state.prefs.burnoutGuard,
    blocks: state.blocks,
    breaks: state.breaks,
    sessions: state.sessions,
    activeSessionId: null,
    profile: state.profile,
  });
  const plannedMs = args.durationMin * MS.minute;
  const selected = selectExtension({
    plannedMs,
    prefs: state.prefs,
    profile: state.profile,
    burnout,
    hardStopAt: null,
    startedAt: Date.now(),
    rng: Math.random,
  });
  const created = await createRoom(clientId, {
    plannedMs,
    extensionMs: selected.extensionMs,
    extensionLevel: level,
    protocol: 1,
  });
  const room = await startRoom(created.token, clientId);
  await saveSharedRoom(room, created.token);
  await enterRunningRoom(room, args.label);
  return roomShareUrl(created.token);
}

export async function joinSharedRoom(value: string, label: string): Promise<SharedRoom> {
  const token = extractRoomToken(value);
  if (token === null) throw new Error('Enter a valid Awhile room URL or invite token.');
  const room = await joinRoom(token, await getClientId());
  await saveSharedRoom(room, token);
  if (room.status === 'running') await enterRunningRoom(room, label);
  return room;
}

/** Reconciles a waiting cached room without affecting ordinary local timers. */
export async function syncSharedRoom(label: string): Promise<void> {
  const cached = await loadSharedRoom();
  if (!cached) return;
  const current = useAppStore.getState().runtime.block;
  if (current?.id === `shared-block-${cached.room.id}`) return;
  const room = await getRoom(cached.token);
  await saveSharedRoom(room, cached.token);
  if (room.status === 'running') await enterRunningRoom(room, label);
}
