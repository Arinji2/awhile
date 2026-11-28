import { create } from 'zustand';

import type { HardStop } from '@/core/types';

export interface ImportSummary {
  sessions: number;
  blocks: number;
  breaks: number;
}

export interface SheetPropsMap {
  customDuration: {
    value: number;
    onSet: (minutes: number) => void;
    onSetStart: (minutes: number) => void;
  };
  extensionInfo: Record<string, never>;
  break: {
    onSelect: (minutes: number | null) => void;
  };
  finish: {
    onConfirm: () => void;
  };
  label: {
    value: string;
    onSave: (label: string) => void;
  };
  hardStop: {
    hardStop: HardStop;
    onApply: (hardStop: HardStop) => void;
  };
  confirm: {
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  };
  import: {
    summary: ImportSummary;
    droppedBlocks: number;
    onMerge: () => void;
    onReplace: () => void;
  };
}

export type SheetId = keyof SheetPropsMap;

export type OpenSheet = {
  [K in SheetId]: { id: K; props: SheetPropsMap[K]; nonce: number };
}[SheetId];

interface SheetState {
  sheet: OpenSheet | null;
  closing: boolean;
  open: <K extends SheetId>(id: K, props: SheetPropsMap[K]) => void;
  close: () => void;
  finishClose: (nonce: number) => void;
}

export const useSheetStore = create<SheetState>()((set) => ({
  sheet: null,
  closing: false,
  open: (id, props) =>
    set((state) => ({
      sheet: { id, props, nonce: (state.sheet?.nonce ?? 0) + 1 } as OpenSheet,
      closing: false,
    })),
  close: () => set((state) => (state.sheet === null ? state : { closing: true })),
  finishClose: (nonce) =>
    set((state) =>
      state.sheet?.nonce === nonce && state.closing ? { sheet: null, closing: false } : state
    ),
}));

export function useSheet() {
  const open = useSheetStore((state) => state.open);
  const close = useSheetStore((state) => state.close);
  return { open, close };
}
