import { useShallow } from 'zustand/react/shallow';

import type {
  ActiveBlock,
  ActiveBreak,
  BreakRecord,
  Flow,
  FocusBlockRecord,
  LearningProfile,
  Prefs,
  Runtime,
  Session,
} from '@/core/types';
import { useAppStore, type AppState } from './useAppStore';

export const selectHydrated = (state: AppState): boolean => state.hydrated;
export const selectPrefs = (state: AppState): Prefs => state.prefs;
export const selectProfile = (state: AppState): LearningProfile => state.profile;
export const selectRuntime = (state: AppState): Runtime => state.runtime;
export const selectFlow = (state: AppState): Flow => state.runtime.flow;
export const selectActiveBlock = (state: AppState): ActiveBlock | null => state.runtime.block;
export const selectActiveBreak = (state: AppState): ActiveBreak | null => state.runtime.breakState;
export const selectSessions = (state: AppState): Session[] => state.sessions;
export const selectBlocks = (state: AppState): FocusBlockRecord[] => state.blocks;
export const selectBreaks = (state: AppState): BreakRecord[] => state.breaks;

export function useHydrated(): boolean {
  return useAppStore(selectHydrated);
}

export function usePrefs(): Prefs {
  return useAppStore(selectPrefs);
}

export function useProfile(): LearningProfile {
  return useAppStore(selectProfile);
}

export function useRuntime(): Runtime {
  return useAppStore(selectRuntime);
}

export function useFlow(): Flow {
  return useAppStore(selectFlow);
}

export function useActiveBlock(): ActiveBlock | null {
  return useAppStore(selectActiveBlock);
}

export function useActiveBreak(): ActiveBreak | null {
  return useAppStore(selectActiveBreak);
}

export function useSessions(): Session[] {
  return useAppStore(selectSessions);
}

export function useBlocks(): FocusBlockRecord[] {
  return useAppStore(selectBlocks);
}

export function useBreaks(): BreakRecord[] {
  return useAppStore(selectBreaks);
}

export function useSession(id: string | null): Session | null {
  return useAppStore((state) =>
    id === null ? null : (state.sessions.find((item) => item.id === id) ?? null)
  );
}

export function useBlock(id: string | null): FocusBlockRecord | null {
  return useAppStore((state) =>
    id === null ? null : (state.blocks.find((item) => item.id === id) ?? null)
  );
}

export function useSessionBlocks(sessionId: string | null): FocusBlockRecord[] {
  return useAppStore(
    useShallow((state) =>
      sessionId === null ? [] : state.blocks.filter((item) => item.sessionId === sessionId)
    )
  );
}

export function useSessionBreaks(sessionId: string | null): BreakRecord[] {
  return useAppStore(
    useShallow((state) =>
      sessionId === null ? [] : state.breaks.filter((item) => item.sessionId === sessionId)
    )
  );
}
