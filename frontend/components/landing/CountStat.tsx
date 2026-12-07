'use client';

import { useEffect, useRef, useState } from 'react';

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/**
 * Number that counts up the first time it scrolls into view. It renders its final value on the server and for
 * visitors who prefer reduced motion, so the figure is always readable even if the animation never runs.
 */
export default function CountStat({ value, label, note }: { value: number; label: string; note: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const duration = 1400;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);

  return (
    <div ref={ref} className="border-t border-white/15 pt-5">
      <div className="lp-display text-5xl font-extrabold tabular-nums text-white md:text-6xl">
        <span className="sr-only">{group(value)}</span>
        <span aria-hidden>{group(shown)}</span>
      </div>
      <div className="mt-3 text-base font-bold text-white">{label}</div>
      <div className="text-sm text-slate-300">{note}</div>
    </div>
  );
}
