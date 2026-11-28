import { create } from 'zustand';

import type {
  ActiveBlock,
  ActiveBreak,
  BreakRecord,
  ExportFile,
  Flow,
  FocusBlockRecord,
  LearningProfile,
  Prefs,
  Rating,
  Runtime,
  Session,
} from '@/core/types';
import {
  createDefaultProfile,
  createDefaultRuntime,
  createDefaultPrefs,
  normalizeRuntime,
  type AppSnapshot,
} from './defaults';

export interface AppState {
  hydrated: boolean;
  prefs: Prefs;
  profile: LearningProfile;
  sessions: Session[];
  blocks: FocusBlockRecord[];
  breaks: BreakRecord[];
  runtime: Runtime;
  hydrate: (snapshot: AppSnapshot) => void;
  patchPrefs: (partial: Partial<Prefs>) => void;
  setProfile: (profile: LearningProfile) => void;
  beginBlock: (block: ActiveBlock, session?: Session) => void;
  replaceBlock: (block: ActiveBlock) => void;
  finalizeBlock: (record: FocusBlockRecord) => void;
  discardBlock: () => void;
  rateBlock: (blockId: string, rating: Rating | null) => void;
  beginBreak: (breakState: ActiveBreak) => void;
  endBreak: (record: BreakRecord) => void;
  setFlow: (flow: Flow) => void;
  finishSession: (sessionId: string, now: number) => void;
  setSessionLabel: (sessionId: string, label: string) => void;
  importMerge: (file: ExportFile) => void;
  importReplace: (file: ExportFile) => void;
  resetProfile: () => void;
  wipeAll: () => void;
}

function mergeById<T extends { id: string }>(current: readonly T[], incoming: readonly T[]): T[] {
  const merged = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) {
    if (!merged.has(item.id)) merged.set(item.id, item);
  }
  return [...merged.values()];
}

export const useAppStore = create<AppState>()((set) => ({
  hydrated: false,
  ...createDefaultSnapshotForStore(),

  hydrate: (snapshot) =>
    set({
      hydrated: true,
      prefs: snapshot.prefs,
      profile: snapshot.profile,
      sessions: snapshot.sessions,
      blocks: snapshot.blocks,
      breaks: snapshot.breaks,
      runtime: normalizeRuntime(snapshot.runtime, snapshot.sessions, snapshot.blocks),
    }),

  patchPrefs: (partial) => set((state) => ({ prefs: { ...state.prefs, ...partial } })),

  setProfile: (profile) => set({ profile }),

  beginBlock: (block, session) =>
    set((state) => {
      const sessions = session
        ? state.sessions.some((item) => item.id === session.id)
          ? state.sessions.map((item) => (item.id === session.id ? session : item))
          : [...state.sessions, session]
        : state.sessions;
      return {
        sessions,
        runtime: {
          flow: { kind: 'block' },
          sessionId: block.sessionId,
          block,
          breakState: null,
        },
      };
    }),

  replaceBlock: (block) =>
    set((state) => {
      if (state.runtime.block?.id !== block.id) return state;
      return { runtime: { ...state.runtime, block } };
    }),

  finalizeBlock: (record) =>
    set((state) => {
      const sessions = state.sessions.some((item) => item.id === record.sessionId)
        ? state.sessions
        : [
            ...state.sessions,
            { id: record.sessionId, startedAt: record.startedAt, endedAt: null, label: '' },
          ];
      return {
        sessions,
        blocks: [...state.blocks, record],
        runtime: {
          flow: { kind: 'result', blockId: record.id },
          sessionId: record.sessionId,
          block: null,
          breakState: null,
        },
      };
    }),

  discardBlock: () =>
    set((state) => {
      const sessionId = state.runtime.sessionId;
      const hasHistory =
        state.blocks.some((item) => item.sessionId === sessionId) ||
        state.breaks.some((item) => item.sessionId === sessionId);
      return {
        sessions: hasHistory
          ? state.sessions
          : state.sessions.filter((item) => item.id !== sessionId),
        runtime: {
          flow: { kind: 'idle' },
          sessionId: hasHistory ? sessionId : null,
          block: null,
          breakState: null,
        },
      };
    }),

  rateBlock: (blockId, rating) =>
    set((state) => ({
      blocks: state.blocks.map((item) =>
        item.id === blockId && item.ratedAt === null
          ? { ...item, rating, ratedAt: Date.now() }
          : item
      ),
    })),

  beginBreak: (breakState) =>
    set((state) => ({
      runtime: {
        flow: { kind: 'break' },
        sessionId: breakState.sessionId,
        block: null,
        breakState,
      },
    })),

  endBreak: (record) =>
    set((state) => ({
      breaks: [...state.breaks, record],
      runtime: {
        flow: { kind: 'ready' },
        sessionId: record.sessionId,
        block: null,
        breakState: null,
      },
    })),

  setFlow: (flow) =>
    set((state) => {
      const block = flow.kind === 'block' ? state.runtime.block : null;
      const breakState = flow.kind === 'break' ? state.runtime.breakState : null;
      let sessionId = state.runtime.sessionId;
      if (flow.kind === 'idle') sessionId = null;
      else if (flow.kind === 'summary') sessionId = flow.sessionId;
      return { runtime: { flow, sessionId, block, breakState } };
    }),

  finishSession: (sessionId, now) =>
    set((state) => ({
      sessions: state.sessions.map((item) =>
        item.id === sessionId ? { ...item, endedAt: now } : item
      ),
      runtime: {
        flow: { kind: 'summary', sessionId },
        sessionId,
        block: null,
        breakState: null,
      },
    })),

  setSessionLabel: (sessionId, label) =>
    set((state) => ({
      sessions: state.sessions.map((item) => (item.id === sessionId ? { ...item, label } : item)),
    })),

  importMerge: (file) =>
    set((state) => ({
      sessions: mergeById(state.sessions, file.sessions).sort((a, b) => a.startedAt - b.startedAt),
      blocks: mergeById(state.blocks, file.blocks).sort((a, b) => a.startedAt - b.startedAt),
      breaks: mergeById(state.breaks, file.breaks).sort((a, b) => a.startedAt - b.startedAt),
    })),

  importReplace: (file) =>
    set({
      prefs: file.prefs,
      profile: file.profile,
      sessions: [...file.sessions].sort((a, b) => a.startedAt - b.startedAt),
      blocks: [...file.blocks].sort((a, b) => a.startedAt - b.startedAt),
      breaks: [...file.breaks].sort((a, b) => a.startedAt - b.startedAt),
      runtime: createDefaultRuntime(),
      hydrated: true,
    }),

  resetProfile: () => set({ profile: createDefaultProfile() }),

  wipeAll: () =>
    set({
      hydrated: true,
      prefs: createDefaultPrefs(),
      profile: createDefaultProfile(),
      sessions: [],
      blocks: [],
      breaks: [],
      runtime: createDefaultRuntime(),
    }),
}));

function createDefaultSnapshotForStore(): Pick<
  AppState,
  'prefs' | 'profile' | 'sessions' | 'blocks' | 'breaks' | 'runtime'
> {
  return {
    prefs: createDefaultPrefs(),
    profile: createDefaultProfile(),
    sessions: [],
    blocks: [],
    breaks: [],
    runtime: createDefaultRuntime(),
  };
}
