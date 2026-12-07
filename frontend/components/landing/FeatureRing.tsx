'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { FEATURE_ILLUSTRATIONS } from './FeatureIllustrations';
import './featureRing.css';

export interface Feature {
  n: string;
  title: string;
  text: string;
  tag: string;
}

const RADIUS = 690; // distance of each card from the centre of the ring, in px

/**
 * The features as a 3D ring of cards: drag to spin it (it keeps some momentum, then settles on a card), click a side
 * card to bring it to the front, or use the arrows, dots or arrow keys. It never turns by itself.
 */
export default function FeatureRing({ features }: { features: Feature[] }) {
  // The set goes round twice (12 places), so neighbouring cards sit close and turn only 30 degrees away.
  const slots = [...features, ...features];
  const step = 360 / slots.length;
  /** How many places a ring place is from the front, the short way round. */
  const distance = (i: number, from: number) => Math.min(Math.abs(i - from), slots.length - Math.abs(i - from));
  // ring place currently facing the visitor (0..11); the feature shown is this modulo the number of features
  const [slot, setSlot] = useState(0);
  const ring = useRef<HTMLUListElement | null>(null);
  // angle of the ring in degrees; written straight to the DOM so a drag does not re-render React
  const sim = useRef({ angle: 0, target: 0, raf: 0, startX: null as number | null, startAngle: 0, lastX: 0, lastT: 0, speed: 0, dragged: false });

  const paint = (angle: number) => {
    if (ring.current) ring.current.style.transform = `translateZ(-${RADIUS}px) rotateY(${angle.toFixed(2)}deg)`;
  };

  const settle = () => {
    const s = sim.current;
    cancelAnimationFrame(s.raf);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.angle = s.target;
      paint(s.angle);
      return;
    }
    const tick = () => {
      s.angle += (s.target - s.angle) * 0.12;
      if (Math.abs(s.target - s.angle) < 0.05) s.angle = s.target;
      paint(s.angle);
      if (s.angle !== s.target) s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  };

  const slotAt = (angle: number) => ((Math.round(-angle / step) % slots.length) + slots.length) % slots.length;

  /** Turn to a target angle (a multiple of the step). */
  const turnTo = (target: number) => {
    sim.current.target = target;
    setSlot(slotAt(target));
    settle();
  };
  const turnBy = (n: number) => turnTo(sim.current.target - n * step);
  /** Turn the shortest way to feature i (cycle = features.length) or to ring place i (cycle = slots.length). */
  const show = (i: number, cycle = features.length) => {
    let delta = i - (slotAt(sim.current.target) % cycle);
    if (delta > cycle / 2) delta -= cycle;
    if (delta < -cycle / 2) delta += cycle;
    turnBy(delta);
  };

  useEffect(() => {
    const s = sim.current;
    return () => cancelAnimationFrame(s.raf);
  }, []);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    cancelAnimationFrame(s.raf);
    s.startX = s.lastX = e.clientX;
    s.startAngle = s.angle;
    s.lastT = e.timeStamp;
    s.speed = 0;
    s.dragged = false;
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (s.startX === null) return;
    const dx = e.clientX - s.startX;
    if (!s.dragged && Math.abs(dx) > 6) {
      // capture only once it is really a drag, so a plain click still reaches the card
      s.dragged = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!s.dragged) return;
    const now = e.timeStamp;
    s.speed = (e.clientX - s.lastX) / Math.max(1, now - s.lastT);
    s.lastX = e.clientX;
    s.lastT = now;
    s.angle = s.startAngle + dx * 0.25;
    paint(s.angle);
    setSlot(slotAt(s.angle)); // keeps the fading right while dragging (React skips the render if unchanged)
  };
  const up = () => {
    const s = sim.current;
    if (s.startX === null) return;
    s.startX = null;
    if (!s.dragged) {
      settle();
      return;
    }
    // carry on a little with the speed of the flick, then settle on the nearest card
    const flick = Math.max(-step * 2, Math.min(step * 2, s.speed * 60));
    turnTo(Math.round((s.angle + flick) / step) * step);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') turnBy(1);
    else if (e.key === 'ArrowLeft') turnBy(-1);
    else return;
    e.preventDefault();
  };

  const arrow = 'flex h-11 w-11 items-center justify-center rounded-full border border-[var(--lp-line)] bg-[var(--lp-card)] text-[var(--lp-ink)] transition-colors hover:border-[var(--lp-brand)]';

  return (
    <div className="fr">
      {/* every feature by name, so all six can be seen at a glance */}
      <div className="mb-8 flex flex-wrap justify-center gap-2">
        {features.map((f, i) => (
          <button
            key={f.n}
            type="button"
            onClick={() => show(i)}
            aria-pressed={slot % features.length === i}
            className={`rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
              slot % features.length === i
                ? 'border-[var(--lp-brand)] bg-[var(--lp-brand)] text-[var(--lp-on-brand)]'
                : 'border-[var(--lp-line)] bg-[var(--lp-card)] text-[var(--lp-ink)] hover:border-[var(--lp-brand)]'
            }`}
          >
            {f.title}
          </button>
        ))}
      </div>
      <div
        role="group"
        aria-roledescription="vòng xoay"
        aria-label="Các tính năng. Kéo, bấm mũi tên hoặc dùng phím trái phải để xoay."
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className="fr-stage max-sm:[zoom:0.78]"
      >
        <ul ref={ring} className="fr-ring" style={{ transform: `translateZ(-${RADIUS}px) rotateY(0deg)` }}>
          {slots.map((f, i) => (
            <li
              key={i}
              className="fr-item"
              aria-hidden={i >= features.length || undefined}
              aria-current={slot % features.length === i % features.length}
              data-far={Math.min(3, distance(i, slot))}
              style={{ transform: `rotateY(${i * step}deg) translateZ(${RADIUS}px)` }}
              onClick={() => {
                if (!sim.current.dragged) show(i, slots.length);
              }}
            >
              <article className="feature-card" style={{ ['--illus' as string]: `var(--illus-${(i % features.length) + 1})` }}>
                {FEATURE_ILLUSTRATIONS[i % features.length]}
                <div className="card-body">
                  <div className="card-meta">
                    <span className="card-num">{f.n}</span>
                    <span className="card-dot" aria-hidden>·</span>
                    <span className="card-tag">{f.tag}</span>
                  </div>
                  <h3 className="card-title">{f.title}</h3>
                  <p className="card-desc">{f.text}</p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 flex items-center justify-center gap-5">
        <button type="button" onClick={() => turnBy(-1)} aria-label="Tính năng trước" className={arrow}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <span aria-live="polite" className="min-w-14 text-center text-sm font-bold tabular-nums text-[var(--lp-ink2)]">
          {(slot % features.length) + 1} / {features.length}
        </span>
        <button type="button" onClick={() => turnBy(1)} aria-label="Tính năng sau" className={arrow}>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
