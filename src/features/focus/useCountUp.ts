import { useEffect, useState } from 'react';

const DURATION_MS = 600;

/** Eases a displayed number from zero to `target`, unless motion is reduced. */
export function useCountUp(target: number, reduced: boolean): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (reduced) {
      const frame = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(frame);
    }

    let frame = 0;
    const started = performance.now();
    const step = (time: number) => {
      const progress = Math.min(1, (time - started) / DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);

  return value;
}
