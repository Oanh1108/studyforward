"use client";

import { useEffect, useState } from 'react';

/** Runs a number up from zero to `value` when it appears or changes. */
export function useCountUp(value: number, ms = 900): number {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (value <= 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const done = Math.min(1, (now - start) / ms);
      setShown(Math.round(value * (1 - (1 - done) ** 3)));
      if (done < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // a hidden tab gets no frames: the real number must still end up on screen
    const last = setTimeout(() => setShown(value), ms + 100);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(last);
    };
  }, [value, ms]);
  return shown;
}
