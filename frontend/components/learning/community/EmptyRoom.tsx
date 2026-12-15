"use client";

import Link from 'next/link';
import { ArrowRight, Coffee, Library, Plane, TrainFront } from 'lucide-react';
import { modeInfo, type FocusMode } from '@/lib/focus/modes';
import { writeSession } from '@/lib/sessionState';
import { focusRing } from '../dictation/PracticeParts';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';

export const PLACES: { mode: FocusMode; Icon: React.ComponentType<{ className?: string }> }[] = [
  { mode: 'flight', Icon: Plane },
  { mode: 'train', Icon: TrainFront },
  { mode: 'cafe', Icon: Coffee },
  { mode: 'library', Icon: Library },
];

/** The room with nobody in it: straight to the places, the header already says it is empty. */
export function EmptyRoom() {
  return (
    <>
      {/* on its own surface: the page behind is a picture, and words straight on it are hard to read */}
      <h2 className="w-fit rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-4 py-1.5 text-sm font-extrabold text-[var(--text-primary)]">Chọn một góc để bắt đầu ngay</h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {PLACES.map(({ mode, Icon }) => {
          const place = modeInfo(mode);
          return (
            <li key={mode}>
              <Link
                href="/flights"
                // the playground opens on the place last chosen
                onClick={() => writeSession('focus:scene', mode)}
                className={`${card} ${focusRing} group flex h-full flex-col overflow-hidden transition-colors hover:border-[var(--brand)] md:flex-row`}
              >
                <img src={`/images/focus/${mode}.jpg`} alt="" className="h-32 w-full object-cover md:h-auto md:min-h-36 md:w-[44%]" />
                <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-4">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {place.suggested}
                  </span>
                  <span className="text-base font-extrabold text-[var(--text-primary)]">{place.name}</span>
                  <span className="text-xs leading-relaxed text-[var(--text-secondary)]">{place.blurb}</span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-text)]">
                    Bắt đầu học <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
