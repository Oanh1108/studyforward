"use client";

import React from 'react';
import { CheckCircle2, Play } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { viewsLabel, isStarted, isTopic, kindOf, partLabel, playedShare, progressText, testHeading, type CourseVideo } from '@/lib/courses/videos';
import { focusRing, primaryButton } from '../dictation/PracticeParts';
import { Cover, PART_COLORS, type Thumbnail } from './VideoCard';

const card = 'rounded-[20px] border border-[var(--border)] bg-[var(--bg-card)]';

/** The small square of the resume strip: the part's colour and number, or the picture somebody chose. */
function PartTile({ video, thumbnail }: { video: CourseVideo; thumbnail: Thumbnail }) {
  const color = isTopic(video) ? '#1f7a52' : (PART_COLORS[video.part] ?? PART_COLORS[0])[0];
  return (
    <span aria-hidden="true" className="relative flex h-9 w-9 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl text-white" style={{ backgroundColor: color }}>
      {thumbnail.chosen && !thumbnail.auto && thumbnail.src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnail.src} alt="" loading="lazy" onError={thumbnail.onError} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <span className="text-[11px] font-black leading-none">{video.part > 0 ? `P${video.part}` : isTopic(video) ? 'NP' : 'Đề'}</span>
          <Play className="mt-0.5 h-2.5 w-2.5 fill-current transition-transform motion-safe:group-hover:scale-125" />
        </>
      )}
    </span>
  );
}

function ProgressBar({ share, className = '' }: { share: number; className?: string }) {
  return (
    <span role="progressbar" aria-label="Đã xem được" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100} className={`block h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)] ${className}`}>
      <span className="block h-full rounded-full bg-[var(--brand)]" style={{ width: `${share * 100}%` }} />
    </span>
  );
}

/** One video, as on YouTube: the picture, then its title, then a line saying which test and part it is. */
function VideoTile({ video, thumbnail, onOpen, menu, check }: { video: CourseVideo; thumbnail: Thumbnail; onOpen: () => void; menu?: React.ReactNode; check?: React.ReactNode }) {
  const share = playedShare(video);
  const where = [testHeading(video.testName), video.part > 0 ? partLabel(video.part, kindOf(video)) : isTopic(video) ? 'Ngữ pháp' : ''].filter(Boolean).join(' · ');
  return (
    <li className="group relative min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2 transition-shadow hover:shadow-lg">
      <button type="button" onClick={onOpen} title={video.title} className={`flex w-full cursor-pointer flex-col text-left ${focusRing} rounded-xl`}>
        <span className="relative block w-full overflow-hidden rounded-xl">
          <Cover video={video} thumbnail={thumbnail} />
          {isStarted(video) && share !== null && (
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-black/40">
              <span className="block h-full bg-[var(--brand)]" style={{ width: `${share * 100}%` }} />
            </span>
          )}
        </span>
        {/* as on YouTube: a round mark, the title, then which test and part, then how far along */}
        <span className="mt-2.5 flex min-w-0 gap-2.5 px-0.5 pb-0.5">
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-black text-white" style={{ backgroundColor: isTopic(video) ? '#1f7a52' : (PART_COLORS[video.part] ?? PART_COLORS[0])[0] }}>
            {video.part > 0 ? `P${video.part}` : isTopic(video) ? 'LT' : 'TV'}
          </span>
          <span className="min-w-0 flex-1 pr-1">
            <span className="line-clamp-2 block text-[15px] font-bold leading-snug text-[var(--text-primary)]">{video.title}</span>
            <span className="mt-0.5 block truncate text-xs font-medium text-[var(--text-secondary)]">{where}</span>
            <span className="block truncate text-xs text-[var(--text-muted)]">{[viewsLabel(video.viewCount), video.createdAt ? formatDistanceToNow(new Date(video.createdAt), { addSuffix: true, locale: vi }) : ""].filter(Boolean).join(" · ")}</span>
            {video.watched ? (
              <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Đã xem
              </span>
            ) : isStarted(video) ? (
              <span className="mt-0.5 block text-xs font-semibold text-[var(--brand-text)]">{progressText(video)}</span>
            ) : null}
          </span>
        </span>
      </button>
      {check && <div className="absolute left-4 top-4 z-10">{check}</div>}
      {/* out of the way until the picture is pointed at; always there where there is no pointer */}
      {menu && <div className="absolute right-4 top-4 z-10 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100 md:has-[[data-open]]:opacity-100">{menu}</div>}
    </li>
  );
}

/** Every video side by side in one even grid. Sits inside an `@container`. */
export function VideoGrid({ videos, check, thumbnailOf, onOpen, menu }: {
  videos: CourseVideo[];
  /** The admin's tick box while choosing several tests; one per video, for its test. */
  check?: (v: CourseVideo) => React.ReactNode;
  thumbnailOf: (v: CourseVideo) => Thumbnail;
  onOpen: (id: number) => void;
  menu: (v: CourseVideo) => React.ReactNode;
}) {
  return (
    <ul className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
      {videos.map((v) => (
        <VideoTile key={v.id} video={v} thumbnail={thumbnailOf(v)} onOpen={() => onOpen(v.id)} menu={menu(v)} check={check?.(v)} />
      ))}
    </ul>
  );
}

/** The strip on top, only for a video the learner stopped in: back to it in one click. */
export function ContinueCard({ video, thumbnail, onOpen }: { video: CourseVideo; thumbnail: Thumbnail; onOpen: () => void }) {
  const share = playedShare(video);
  return (
    <section aria-label="Xem tiếp" className={`${card} flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2`}>
      <PartTile video={video} thumbnail={thumbnail} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold text-[var(--text-muted)]">Đang học dở · {testHeading(video.testName)}</p>
        <h2 className="truncate text-sm font-extrabold text-[var(--text-primary)]">{video.title}</h2>
      </div>
      {share !== null && <ProgressBar share={share} className="w-full sm:w-48" />}
      <p className="text-xs font-semibold text-[var(--text-secondary)]">{progressText(video)}</p>
      <button type="button" onClick={onOpen} className={`${primaryButton} ${focusRing} !min-h-9 shrink-0`}>
        <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Xem tiếp
      </button>
    </section>
  );
}
