import { create } from 'zustand';

export type Tab = 'focus' | 'insights' | 'settings';

interface UiState {
  tab: Tab;
  draftLabel: string;
  draftDurationMin: number;
  setTab: (tab: Tab) => void;
  setDraftLabel: (label: string) => void;
  setDraftDuration: (minutes: number) => void;
  initDraft: (minutes: number) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  tab: 'focus',
  draftLabel: '',
  draftDurationMin: 25,
  setTab: (tab) => set({ tab }),
  setDraftLabel: (draftLabel) => set({ draftLabel }),
  setDraftDuration: (draftDurationMin) => set({ draftDurationMin }),
  initDraft: (draftDurationMin) => set({ draftDurationMin }),
}));
