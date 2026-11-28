import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StoreApi } from 'zustand/vanilla';

import {
  MAX_DURATION_MIN,
  MIN_DURATION_MIN,
  SCHEMA_VERSION,
  STEP_MAX,
  STEP_MIN,
} from '@/core/constants';
import type {
  ActiveBlock,
  ActiveBreak,
  BreakRecord,
  EndReason,
  Flow,
  FocusBlockRecord,
  HardStop,
  LearningProfile,
  PauseInterval,
  Prefs,
  Rating,
  Runtime,
  Session,
  ThemeChoice,
  ExtensionLevel,
} from '@/core/types';
import type { AppState } from './useAppStore';
import {
  createDefaultPrefs,
  createDefaultProfile,
  createDefaultRuntime,
  normalizeRuntime,
  type AppSnapshot,
} from './defaults';

export const CORE_KEY = 'awhile.v1.core';
export const HISTORY_KEY = 'awhile.v1.history';
const CORRUPT_PREFIX = 'awhile.v1.corrupt.';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const asNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const asString = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const asBoolean = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null);
const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

function sanitizeHardStop(raw: unknown): HardStop | null {
  if (!isRecord(raw)) return null;
  if (raw.mode === 'off') return { mode: 'off' };
  if (raw.mode === 'noExtend') return { mode: 'noExtend' };
  if (raw.mode === 'time') {
    const minutes = asNumber(raw.minutesOfDay);
    if (minutes === null) return null;
    return { mode: 'time', minutesOfDay: clamp(Math.round(minutes), 0, 1439) };
  }
  return null;
}

function sanitizePrefs(raw: unknown): Prefs {
  const d = createDefaultPrefs();
  if (!isRecord(raw)) return d;
  const theme: ThemeChoice =
    raw.theme === 'system' ||
    raw.theme === 'light' ||
    raw.theme === 'dark' ||
    raw.theme === 'colorful'
      ? raw.theme
      : d.theme;
  const level: ExtensionLevel =
    raw.extensionLevel === 'standard' ||
    raw.extensionLevel === 'intense' ||
    raw.extensionLevel === 'extreme'
      ? raw.extensionLevel
      : raw.extensionStyle === 'gentle'
        ? 'standard'
        : raw.extensionStyle === 'more'
          ? 'extreme'
          : d.extensionLevel;
  const rawMax = raw.extensionMaxMin;
  const extensionMaxMin =
    rawMax === null
      ? null
      : typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.round(rawMax), 1, 90)
        : d.extensionMaxMin;
  return {
    onboarded: asBoolean(raw.onboarded) ?? d.onboarded,
    theme,
    extensionEnabled: asBoolean(raw.extensionEnabled) ?? d.extensionEnabled,
    extensionLevel: level,
    extensionMaxMin,
    hardStop: sanitizeHardStop(raw.hardStop) ?? d.hardStop,
    burnoutGuard: asBoolean(raw.burnoutGuard) ?? d.burnoutGuard,
    sound: asBoolean(raw.sound) ?? d.sound,
    haptics: asBoolean(raw.haptics) ?? d.haptics,
    keepAwake: asBoolean(raw.keepAwake) ?? d.keepAwake,
    reduceMotion: asBoolean(raw.reduceMotion) ?? d.reduceMotion,
    highContrast: asBoolean(raw.highContrast) ?? d.highContrast,
    lastDurationMin: clamp(
      Math.round(asNumber(raw.lastDurationMin) ?? d.lastDurationMin),
      MIN_DURATION_MIN,
      MAX_DURATION_MIN
    ),
  };
}

function sanitizeProfile(raw: unknown): LearningProfile {
  const d = createDefaultProfile();
  if (!isRecord(raw)) return d;
  const step = clamp(Math.round(asNumber(raw.step) ?? d.step), STEP_MIN, STEP_MAX);
  const ratings = Array.isArray(raw.ratings)
    ? raw.ratings.flatMap((entry) => {
        if (!isRecord(entry)) return [];
        const rating: Rating | null =
          entry.rating === 'liked' || entry.rating === 'okay' || entry.rating === 'too_much'
            ? entry.rating
            : null;
        const at = asNumber(entry.at);
        return rating !== null && at !== null ? [{ rating, at }] : [];
      })
    : [];
  return { step, ratings: ratings.slice(0, 30) };
}

function sanitizeSession(raw: unknown): Session | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const startedAt = asNumber(raw.startedAt);
  const endedAt = raw.endedAt === null ? null : asNumber(raw.endedAt);
  const label = asString(raw.label);
  if (id === null || startedAt === null || endedAt === undefined || label === null) return null;
  return { id, startedAt, endedAt, label };
}

function sanitizeBlock(raw: unknown): FocusBlockRecord | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const sessionId = asString(raw.sessionId);
  const plannedMs = asNumber(raw.plannedMs);
  const startedAt = asNumber(raw.startedAt);
  const endedAt = asNumber(raw.endedAt);
  const activeMs = asNumber(raw.activeMs);
  const pausedMs = asNumber(raw.pausedMs);
  const extensionEnabled = asBoolean(raw.extensionEnabled);
  const extensionSelectedMs = asNumber(raw.extensionSelectedMs);
  const endReason: EndReason | null =
    raw.endReason === 'completed' || raw.endReason === 'early' || raw.endReason === 'hard_stop'
      ? raw.endReason
      : null;
  const rating: Rating | null =
    raw.rating === null
      ? null
      : raw.rating === 'liked' || raw.rating === 'okay' || raw.rating === 'too_much'
        ? raw.rating
        : null;
  const ratedAt = raw.ratedAt === null ? null : asNumber(raw.ratedAt);
  if (
    id === null ||
    sessionId === null ||
    plannedMs === null ||
    startedAt === null ||
    endedAt === null ||
    activeMs === null ||
    pausedMs === null ||
    extensionEnabled === null ||
    extensionSelectedMs === null ||
    endReason === null ||
    ratedAt === undefined
  ) {
    return null;
  }
  return {
    id,
    sessionId,
    plannedMs,
    startedAt,
    endedAt,
    activeMs,
    pausedMs,
    extensionEnabled,
    extensionSelectedMs,
    endReason,
    rating,
    ratedAt,
  };
}

function sanitizeBreak(raw: unknown): BreakRecord | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const sessionId = asString(raw.sessionId);
  const startedAt = asNumber(raw.startedAt);
  const endedAt = asNumber(raw.endedAt);
  const plannedMs = raw.plannedMs === null ? null : asNumber(raw.plannedMs);
  const durationMs = asNumber(raw.durationMs);
  if (
    id === null ||
    sessionId === null ||
    startedAt === null ||
    endedAt === null ||
    plannedMs === undefined ||
    durationMs === null
  ) {
    return null;
  }
  return { id, sessionId, startedAt, endedAt, plannedMs, durationMs };
}

function sanitizePauses(raw: unknown): PauseInterval[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const start = asNumber(entry.start);
    const end = entry.end === null ? null : asNumber(entry.end);
    return start !== null && end !== undefined ? [{ start, end }] : [];
  });
}

function sanitizeActiveBlock(raw: unknown): ActiveBlock | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const sessionId = asString(raw.sessionId);
  const plannedMs = asNumber(raw.plannedMs);
  const extensionMs = asNumber(raw.extensionMs);
  const ceilingMs = asNumber(raw.ceilingMs);
  const extensionEnabled = asBoolean(raw.extensionEnabled);
  const startedAt = asNumber(raw.startedAt);
  const status = raw.status === 'running' || raw.status === 'paused' ? raw.status : null;
  const activeMsAccrued = asNumber(raw.activeMsAccrued);
  const lastResumedAt = raw.lastResumedAt === null ? null : asNumber(raw.lastResumedAt);
  const hardStopAt = raw.hardStopAt === null ? null : asNumber(raw.hardStopAt);
  const extensionLevel: ExtensionLevel | undefined =
    raw.extensionLevel === 'standard' ||
    raw.extensionLevel === 'intense' ||
    raw.extensionLevel === 'extreme'
      ? raw.extensionLevel
      : undefined;
  if (
    id === null ||
    sessionId === null ||
    plannedMs === null ||
    extensionMs === null ||
    ceilingMs === null ||
    extensionEnabled === null ||
    startedAt === null ||
    status === null ||
    activeMsAccrued === null ||
    lastResumedAt === undefined ||
    hardStopAt === undefined
  ) {
    return null;
  }
  return {
    id,
    sessionId,
    plannedMs,
    extensionMs,
    ceilingMs,
    extensionEnabled,
    ...(extensionLevel ? { extensionLevel } : {}),
    startedAt,
    status,
    activeMsAccrued,
    lastResumedAt,
    pauses: sanitizePauses(raw.pauses),
    hardStopAt,
  };
}

function sanitizeActiveBreak(raw: unknown): ActiveBreak | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const sessionId = asString(raw.sessionId);
  const startedAt = asNumber(raw.startedAt);
  const plannedMs = raw.plannedMs === null ? null : asNumber(raw.plannedMs);
  if (id === null || sessionId === null || startedAt === null || plannedMs === undefined) {
    return null;
  }
  return { id, sessionId, startedAt, plannedMs };
}

function sanitizeFlow(raw: unknown): Flow | null {
  if (!isRecord(raw)) return null;
  switch (raw.kind) {
    case 'idle':
      return { kind: 'idle' };
    case 'block':
      return { kind: 'block' };
    case 'break':
      return { kind: 'break' };
    case 'ready':
      return { kind: 'ready' };
    case 'result': {
      const blockId = asString(raw.blockId);
      return blockId ? { kind: 'result', blockId } : null;
    }
    case 'summary': {
      const sessionId = asString(raw.sessionId);
      return sessionId ? { kind: 'summary', sessionId } : null;
    }
    default:
      return null;
  }
}

function sanitizeRuntime(
  raw: unknown,
  sessions: readonly Session[],
  blocks: readonly FocusBlockRecord[]
): Runtime {
  if (!isRecord(raw)) return createDefaultRuntime();
  const flow = sanitizeFlow(raw.flow) ?? { kind: 'idle' };
  const runtime: Runtime = {
    flow,
    sessionId: asString(raw.sessionId),
    block: sanitizeActiveBlock(raw.block),
    breakState: sanitizeActiveBreak(raw.breakState),
  };
  return normalizeRuntime(runtime, sessions, blocks);
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

async function quarantine(key: string, raw: string): Promise<void> {
  try {
    await AsyncStorage.setItem(`${CORRUPT_PREFIX}${Date.now()}.${key}`, raw);
  } catch {
    // Storage recovery is best effort.
  }
}

function migrate(raw: unknown): unknown {
  if (!isRecord(raw)) return raw;
  const version = asNumber(raw.schemaVersion) ?? 1;
  if (version >= SCHEMA_VERSION) return raw;

  const next: Record<string, unknown> = { ...raw };
  if (version < 2) {
    // Extension is now opt-out. Pre-release data cannot tell us whether the user
    // deliberately turned it off, so enable it once during this migration.
    if (isRecord(next.prefs)) {
      next.prefs = { ...next.prefs, extensionEnabled: true };
    }
  }
  if (version < 3) {
    if (isRecord(next.prefs) && next.prefs.burnoutGuard === undefined) {
      next.prefs = { ...next.prefs, burnoutGuard: true };
    }
  }
  next.schemaVersion = SCHEMA_VERSION;
  return next;
}

export async function loadAll(): Promise<AppSnapshot> {
  const defaults = createDefaultSnapshotForLoad();
  let coreRaw: string | null = null;
  let historyRaw: string | null = null;
  try {
    const pairs = await AsyncStorage.multiGet([CORE_KEY, HISTORY_KEY]);
    for (const [key, value] of pairs) {
      if (key === CORE_KEY) coreRaw = value;
      if (key === HISTORY_KEY) historyRaw = value;
    }
  } catch {
    return defaults;
  }

  let sessions: Session[] = [];
  let blocks: FocusBlockRecord[] = [];
  let breaks: BreakRecord[] = [];
  if (historyRaw !== null) {
    const parsed = parseJson(historyRaw);
    const migrated = migrate(parsed);
    if (!isRecord(migrated)) {
      await quarantine(HISTORY_KEY, historyRaw);
    } else {
      sessions = Array.isArray(migrated.sessions)
        ? migrated.sessions.flatMap((item) => {
            const session = sanitizeSession(item);
            return session ? [session] : [];
          })
        : [];
      blocks = Array.isArray(migrated.blocks)
        ? migrated.blocks.flatMap((item) => {
            const block = sanitizeBlock(item);
            return block ? [block] : [];
          })
        : [];
      breaks = Array.isArray(migrated.breaks)
        ? migrated.breaks.flatMap((item) => {
            const itemRecord = sanitizeBreak(item);
            return itemRecord ? [itemRecord] : [];
          })
        : [];
    }
  }

  let prefs = defaults.prefs;
  let profile = defaults.profile;
  let runtime = defaults.runtime;
  if (coreRaw !== null) {
    const parsed = parseJson(coreRaw);
    const migrated = migrate(parsed);
    if (!isRecord(migrated)) {
      await quarantine(CORE_KEY, coreRaw);
    } else {
      prefs = sanitizePrefs(migrated.prefs);
      profile = sanitizeProfile(migrated.profile);
      runtime = sanitizeRuntime(migrated.runtime, sessions, blocks);
    }
  }

  return { prefs, profile, sessions, blocks, breaks, runtime };
}

export async function saveAll(snapshot: AppSnapshot): Promise<void> {
  const core = {
    schemaVersion: SCHEMA_VERSION,
    prefs: snapshot.prefs,
    profile: snapshot.profile,
    runtime: snapshot.runtime,
  };
  const history = {
    schemaVersion: SCHEMA_VERSION,
    sessions: snapshot.sessions,
    blocks: snapshot.blocks,
    breaks: snapshot.breaks,
  };
  await AsyncStorage.multiSet([
    [CORE_KEY, JSON.stringify(core)],
    [HISTORY_KEY, JSON.stringify(history)],
  ]);
}

export async function clearAllStorage(): Promise<void> {
  await AsyncStorage.multiRemove([CORE_KEY, HISTORY_KEY]);
}

function createDefaultSnapshotForLoad(): AppSnapshot {
  return {
    prefs: createDefaultPrefs(),
    profile: createDefaultProfile(),
    sessions: [],
    blocks: [],
    breaks: [],
    runtime: createDefaultRuntime(),
  };
}

export function snapshotFromState(state: AppState): AppSnapshot {
  return {
    prefs: state.prefs,
    profile: state.profile,
    sessions: state.sessions,
    blocks: state.blocks,
    breaks: state.breaks,
    runtime: state.runtime,
  };
}

let pending: AppSnapshot | null = null;
let chain: Promise<void> = Promise.resolve();

function enqueue(snapshot: AppSnapshot): void {
  pending = snapshot;
  chain = chain.then(async () => {
    const next = pending;
    pending = null;
    if (!next) return;
    try {
      await saveAll(next);
    } catch {
      // A failed write should not break the serial queue.
    }
  });
}

export function flushPersist(): Promise<void> {
  const next = pending;
  pending = null;
  if (next) {
    chain = chain.then(async () => {
      try {
        await saveAll(next);
      } catch {
        // Keep the queue alive.
      }
    });
  }
  return chain;
}

export function startPersistence(store: StoreApi<AppState>): () => void {
  return store.subscribe((state, previous) => {
    if (!state.hydrated) return;
    if (
      state.prefs === previous.prefs &&
      state.profile === previous.profile &&
      state.sessions === previous.sessions &&
      state.blocks === previous.blocks &&
      state.breaks === previous.breaks &&
      state.runtime === previous.runtime
    ) {
      return;
    }
    enqueue(snapshotFromState(state));
  });
}
