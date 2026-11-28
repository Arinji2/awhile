import { create } from 'zustand';

export type DevTone = 'info' | 'accent' | 'warn' | 'success';

export interface DevEvent {
  readonly id: number;
  readonly at: number;
  readonly expiresAt: number;
  readonly title: string;
  readonly detail: string;
  readonly tone: DevTone;
}

export interface DevRoll {
  readonly extensionMs: number;
  readonly ceilingMs: number;
  readonly level: string;
  readonly burnoutLevel: string;
  readonly at: number;
}

interface DevState {
  enabled: boolean;
  events: DevEvent[];
  roll: DevRoll | null;
  toggle: () => void;
  setEnabled: (enabled: boolean) => void;
  setRoll: (roll: DevRoll) => void;
  log: (title: string, detail: string, tone?: DevTone) => void;
  removeEvent: (id: number) => void;
  clear: () => void;
}

export const DEV_TOAST_TTL_MS = 5000;
const MAX_OPEN_TOASTS = 3;
const DEDUPE_WINDOW_MS = 1200;

let nextId = 1;

export const useDevStore = create<DevState>()((set, get) => ({
  enabled: false,
  events: [],
  roll: null,
  toggle: () => set((state) => ({ enabled: !state.enabled })),
  setEnabled: (enabled) => set({ enabled }),
  setRoll: (roll) => set({ roll }),
  log: (title, detail, tone = 'info') => {
    const now = Date.now();
    if (!get().enabled) return;
    const live = get().events.filter((event) => event.expiresAt > now);
    const duplicate = live.findIndex(
      (event) =>
        event.title === title && event.detail === detail && now - event.at < DEDUPE_WINDOW_MS
    );
    if (duplicate >= 0) {
      const refreshed = [...live];
      refreshed[duplicate] = {
        ...(refreshed[duplicate] as DevEvent),
        expiresAt: now + DEV_TOAST_TTL_MS,
      };
      set({ events: refreshed });
      return;
    }
    const event: DevEvent = {
      id: nextId,
      at: now,
      expiresAt: now + DEV_TOAST_TTL_MS,
      title,
      detail,
      tone,
    };
    nextId += 1;
    set({ events: [...live, event].slice(-MAX_OPEN_TOASTS) });
    setTimeout(() => get().removeEvent(event.id), DEV_TOAST_TTL_MS);
  },
  removeEvent: (id) =>
    set((state) => ({ events: state.events.filter((event) => event.id !== id) })),
  clear: () => set({ events: [] }),
}));

export function logDev(title: string, detail: string, tone: DevTone = 'info'): void {
  useDevStore.getState().log(title, detail, tone);
}

export function setDevRoll(roll: Omit<DevRoll, 'at'>): void {
  useDevStore.getState().setRoll({ ...roll, at: Date.now() });
}
