"use client";

import Link from 'next/link';
import { ArrowRight, Coffee, Library, Plane, TrainFront } from 'lucide-react';
import { modeInfo, type FocusMode } from '@/lib/focus/modes';
import { writeSession } from '@/lib/sessionState';
import { useT } from '@/lib/i18n/useT';
import { focusRing } from '../dictation/PracticeParts';

export const PLACES: { mode: FocusMode; Icon: React.ComponentType<{ className?: string }> }[] = [
  { mode: 'flight', Icon: Plane },
  { mode: 'train', Icon: TrainFront },
  { mode: 'cafe', Icon: Coffee },
  { mode: 'library', Icon: Library },
];

const SECONDARY_PLACES = PLACES.filter((p) => p.mode !== 'library');

/** The room with nobody in it: Bento Full-Bleed layout inspired by LifeAt & App Store Today. */
export function EmptyRoom() {
  const t = useT();
  const hero = modeInfo('library');

  return (
    <div className="space-y-4">
      {/* Hero Bento Card: Thư viện đêm */}
      <Link
        href="/flights"
        onClick={() => writeSession('focus:scene', 'library')}
        className={`group relative flex min-h-[280px] w-full flex-col justify-between overflow-hidden rounded-3xl p-6 text-white shadow-sm transition-transform duration-300 hover:-translate-y-0.5 hover:shadow-xl ${focusRing}`}
      >
        <img
          src="/images/focus/library.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15"
        />

        <div className="relative z-10 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/35 px-3 py-1 text-xs font-semibold text-white/95 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            {t('Nổi bật · Gợi ý {suggested}', { suggested: t(hero.suggested) })}
          </span>
        </div>

        <div className="relative z-10 mt-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-xl space-y-1.5">
            <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">{t(hero.name)}</h2>
            <p className="text-sm leading-relaxed text-white/85">{t(hero.blurb)}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-white px-5 py-2.5 text-sm font-bold text-zinc-900 shadow-lg transition-transform group-hover:scale-[1.02] sm:self-end">
            {t('Bắt đầu học')} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </Link>

      {/* Lưới 3 thẻ không gian bên dưới */}
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {SECONDARY_PLACES.map(({ mode, Icon }) => {
          const place = modeInfo(mode);
          return (
            <li key={mode}>
              <Link
                href="/flights"
                onClick={() => writeSession('focus:scene', mode)}
                className={`group relative flex min-h-[240px] flex-col justify-between overflow-hidden rounded-3xl p-5 text-white shadow-sm transition-transform duration-300 hover:-translate-y-0.5 hover:shadow-xl ${focusRing}`}
              >
                <img
                  src={`/images/focus/${mode}.jpg`}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15"
                />

                <div className="relative z-10 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-md">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(place.suggested)}
                  </span>
                </div>

                <div className="relative z-10 mt-8 space-y-3">
                  <div>
                    <h3 className="text-lg font-extrabold tracking-tight text-white">{t(place.name)}</h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/80">{t(place.blurb)}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-2 text-xs font-bold text-zinc-900 backdrop-blur-md transition-all group-hover:bg-white">
                    {t('Bắt đầu học')} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
