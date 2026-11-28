import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

interface BackEntry {
  id: number;
  handler: () => boolean;
}

const stack: BackEntry[] = [];
let nextId = 1;
let subscription: { remove: () => void } | null = null;

function ensureListener(): void {
  if (subscription !== null) return;
  subscription = BackHandler.addEventListener('hardwareBackPress', () => {
    const entry = stack[stack.length - 1];
    return entry ? entry.handler() : false;
  });
}

function cleanupListener(): void {
  if (stack.length > 0 || subscription === null) return;
  subscription.remove();
  subscription = null;
}

/**
 * One central LIFO back-handler stack. Handlers live in refs, so a component can
 * re-render every second without re-registering and stealing priority.
 */
export function useBackHandler(enabled: boolean, handler: () => boolean): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!enabled) return undefined;
    const id = nextId;
    nextId += 1;
    const entry: BackEntry = { id, handler: () => handlerRef.current() };
    stack.push(entry);
    ensureListener();

    return () => {
      const index = stack.findIndex((item) => item.id === id);
      if (index >= 0) stack.splice(index, 1);
      cleanupListener();
    };
  }, [enabled]);
}
