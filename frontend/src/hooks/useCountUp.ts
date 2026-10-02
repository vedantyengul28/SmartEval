import { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

/** Smoothly counts from 0 to `target`. Respects reduced-motion preferences. */
export function useCountUp(target: number, duration = 0.7): number {
  const [value, setValue] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      setValue(target);
      return;
    }
    const controls = animate(0, target, { duration, ease: [0.23, 1, 0.32, 1], onUpdate: setValue });
    return () => controls.stop();
  }, [target, duration, reduceMotion]);

  return value;
}