import { create } from 'zustand';

import { createDefaultPrefs } from './defaults';

export type Tab = 'focus' | 'insights' | 'settings';

interface UiState {
  tab: Tab;
  draftLabel: string;
  draftDurationMin: number;
  setTab: (tab: Tab) => void;
  setDraftLabel: (label: string) => void;
  setDraftDuration: (minutes: number) => void;
  initDraft: (minutes: number) => void;
  reset: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  tab: 'focus',
  draftLabel: '',
  draftDurationMin: 25,
  setTab: (tab) => set({ tab }),
  setDraftLabel: (draftLabel) => set({ draftLabel }),
  setDraftDuration: (draftDurationMin) => set({ draftDurationMin }),
  initDraft: (draftDurationMin) => set({ draftDurationMin }),
  reset: () =>
    set({
      tab: 'focus',
      draftLabel: '',
      draftDurationMin: createDefaultPrefs().lastDurationMin,
    }),
}));
