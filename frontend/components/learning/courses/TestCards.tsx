"use client";

import React from 'react';
import { CheckCircle2, Play } from 'lucide-react';
import { isStarted, isTopic, kindOf, partLabel, playedShare, progressText, questionRange, testHeading, type CourseVideo } from '@/lib/courses/videos';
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

/** One video: its picture, and under it only what is worth saying. */
function VideoTile({ video, thumbnail, onOpen, menu }: { video: CourseVideo; thumbnail: Thumbnail; onOpen: () => void; menu?: React.ReactNode }) {
  const share = playedShare(video);
  // a cover made by the app (here or in the form) already names it; any other picture needs the title written out
  const named = thumbnail.auto || (!thumbnail.chosen && (questionRange(video.title) !== null || isTopic(video)));
  return (
    <li className="group relative min-w-0">
      <button type="button" onClick={onOpen} title={video.title} className={`flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-xl text-left ring-[var(--brand)] transition-shadow hover:shadow-lg hover:ring-2 ${focusRing}`}>
        <span className="relative block w-full">
          <Cover video={video} thumbnail={thumbnail} />
          <span aria-hidden="true" className="absolute bottom-2 left-2 rounded-full bg-white px-3 py-0.5 text-xs font-extrabold text-slate-900 opacity-0 transition-opacity group-hover:opacity-100">Xem</span>
        </span>
        {/* the full title and the part are still read out */}
        <span className="sr-only">{video.title} {video.part > 0 ? partLabel(video.part, kindOf(video)) : ''}</span>
        {!named && <span aria-hidden="true" className="line-clamp-2 px-1.5 pt-1 text-xs font-bold leading-snug text-[var(--text-primary)]">{video.title}</span>}
        {video.watched && (
          <span className="flex items-center gap-1 px-1.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Đã xem
          </span>
        )}
        {isStarted(video) && (
          <span className="flex w-full items-center gap-2 px-1.5 py-1">
            {share !== null && <ProgressBar share={share} className="flex-1" />}
            <span className="shrink-0 text-xs font-semibold text-[var(--brand-text)]">{progressText(video)}</span>
          </span>
        )}
      </button>
      {/* out of the way until the picture is pointed at; always there where there is no pointer */}
      {menu && <div className="absolute right-1.5 top-1.5 z-10 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100 md:has-[[data-open]]:opacity-100">{menu}</div>}
    </li>
  );
}

// a test takes as many columns as it has videos, so tests stand side by side and the rows stay full
const SPAN = ['', '@lg:col-span-2', '@lg:col-span-2 @3xl:col-span-3', '@lg:col-span-2 @3xl:col-span-3 @5xl:col-span-4', '@lg:col-span-2 @3xl:col-span-3 @5xl:col-span-4 @6xl:col-span-5'];
const COLUMNS = ['', '@lg:grid-cols-2', '@lg:grid-cols-2 @3xl:grid-cols-3', '@lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4', '@lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4 @6xl:grid-cols-5'];

/** One test (or one topic) and its videos. Sits in a grid inside an `@container`. */
export function TestCard({ testName, videos, seen, total, tag, heading, check, thumbnailOf, onOpen, menu }: {
  testName: string;
  videos: CourseVideo[];
  /** Counted over every video of the test, not only those left by the filters. */
  seen: number;
  total: number;
  /** Said beside the name when the card is not a test paper. */
  tag?: string;
  /** False where the page already names the test above. */
  heading: boolean;
  /** The admin's tick box while choosing several tests. */
  check?: React.ReactNode;
  thumbnailOf: (v: CourseVideo) => Thumbnail;
  onOpen: (id: number) => void;
  menu: (v: CourseVideo) => React.ReactNode;
}) {
  const size = Math.min(videos.length, SPAN.length) - 1;
  return (
    <section aria-label={testName} className={`${card} flex min-w-0 flex-col p-2 ${SPAN[size]}`}>
      {heading && (
        <div className="mb-1.5 flex min-h-7 items-center gap-2 px-1">
          {check}
          <h2 className="min-w-0 truncate text-sm font-black text-[var(--text-primary)]">{testHeading(testName)}</h2>
          {tag && <span className="shrink-0 rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-[11px] font-bold text-[var(--brand-text)]">{tag}</span>}
          {/* only what is worth saying: nothing before a video is watched */}
          {seen > 0 && (
            <span className="ml-auto flex shrink-0 items-center gap-1.5 text-xs font-bold tabular-nums text-[var(--text-secondary)]">
              {seen === total ? 'đã xem hết' : `đã xem ${seen}/${total}`}
              {seen === total ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <span aria-hidden="true" className="h-4 w-4 rounded-full" style={{ background: `conic-gradient(var(--brand) ${(100 * seen) / total}%, var(--bg-muted) 0)` }} />
              )}
            </span>
          )}
        </div>
      )}
      <ul className={`grid grid-cols-1 gap-2 ${COLUMNS[size]}`}>
        {videos.map((v) => (
          <VideoTile key={v.id} video={v} thumbnail={thumbnailOf(v)} onOpen={() => onOpen(v.id)} menu={menu(v)} />
        ))}
      </ul>
    </section>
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
