import { Platform } from 'react-native';

type ServiceWorkerScope = {
  serviceWorker?: {
    register: (url: string) => Promise<unknown>;
  };
};

/** Registers the PWA service worker in production web builds only. */
export function registerServiceWorker(): void {
  if (Platform.OS !== 'web') return;
  if (process.env.NODE_ENV !== 'production') return;
  const scope = globalThis as unknown as ServiceWorkerScope;
  scope.serviceWorker?.register('/sw.js').catch(() => undefined);
}
