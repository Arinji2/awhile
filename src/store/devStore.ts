import { create } from 'zustand';

export type DevTone = 'info' | 'accent' | 'warn' | 'success';

export interface DevEvent {
  readonly id: number;
  readonly at: number;
  readonly title: string;
  readonly detail: string;
  readonly tone: DevTone;
}

interface DevState {
  enabled: boolean;
  events: DevEvent[];
  toggle: () => void;
  setEnabled: (enabled: boolean) => void;
  log: (title: string, detail: string, tone?: DevTone) => void;
  clear: () => void;
}

let nextId = 1;

export const useDevStore = create<DevState>()((set) => ({
  enabled: false,
  events: [],
  toggle: () => set((state) => ({ enabled: !state.enabled })),
  setEnabled: (enabled) => set({ enabled }),
  log: (title, detail, tone = 'info') =>
    set((state) => {
      if (!state.enabled) return state;
      const event: DevEvent = {
        id: nextId,
        at: Date.now(),
        title,
        detail,
        tone,
      };
      nextId += 1;
      return { events: [...state.events, event].slice(-40) };
    }),
  clear: () => set({ events: [] }),
}));

export function logDev(title: string, detail: string, tone: DevTone = 'info'): void {
  useDevStore.getState().log(title, detail, tone);
}
