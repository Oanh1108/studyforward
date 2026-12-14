"use client";

import React from 'react';
import { CheckCircle2, Play } from 'lucide-react';
import { clock, kindOf, partLabel, playedShare, progressText, type CourseVideo } from '@/lib/courses/videos';
import { focusRing } from '../dictation/PracticeParts';

/** One colour to a part, so the parts can be told apart without reading. */
// exact colours: the theme re-tints the named palettes, which would blur the parts together
const PART_COLORS = ['bg-[#334155]', 'bg-[#1d4ed8]', 'bg-[#7c3aed]', 'bg-[#be185d]', 'bg-[#c2410c]', 'bg-[#047857]', 'bg-[#0e7490]', 'bg-[#475569]'];

export interface Thumbnail {
  src: string;
  onError: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}

/** The picture with its part, its length and how far this account got. */
function Cover({ video, thumbnail }: { video: CourseVideo; thumbnail: Thumbnail }) {
  const share = playedShare(video);
  return (
    <span className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-[var(--bg-muted)]">
      {thumbnail.src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnail.src} alt="" loading="lazy" onError={thumbnail.onError} className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105" />
      ) : (
        <Play className="h-10 w-10 text-[var(--brand)]" aria-hidden="true" />
      )}
      {video.part > 0 && (
        <span className={`absolute bottom-2 left-2 rounded-lg px-2 py-0.5 text-[11px] font-extrabold text-white shadow-md ring-1 ring-white/70 ${PART_COLORS[video.part] ?? PART_COLORS[0]}`}>
          {partLabel(video.part, kindOf(video))}
        </span>
      )}
      {!!video.durationSeconds && (
        <span data-testid="video-length" className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
          {clock(video.durationSeconds)}
        </span>
      )}
      {share !== null && (
        <span
          role="progressbar"
          aria-label="Đã xem được"
          aria-valuenow={Math.round(share * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="absolute inset-x-0 bottom-0 h-1 bg-black/40"
        >
          <span className="block h-full bg-emerald-400" style={{ width: `${share * 100}%` }} />
        </span>
      )}
    </span>
  );
}

function Status({ video }: { video: CourseVideo }) {
  return (
    <span className={`flex items-center gap-1 text-xs font-semibold ${video.watched ? 'text-emerald-700 dark:text-emerald-400' : video.positionSeconds ? 'text-[var(--brand-text)]' : 'text-[var(--text-muted)]'}`}>
      {video.watched && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
      {progressText(video)}
    </span>
  );
}

const solid = 'overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-xs transition-shadow hover:shadow-md';

/** A video in the grid: picture, name and state in one solid card, with the admin's menu inside it. */
export function VideoCard({ video, thumbnail, onOpen, menu }: { video: CourseVideo; thumbnail: Thumbnail; onOpen: () => void; menu?: React.ReactNode }) {
  return (
    <li className={`group relative flex min-w-0 flex-col ${solid}`}>
      <button type="button" onClick={onOpen} className={`flex flex-1 cursor-pointer flex-col text-left ${focusRing}`}>
        <Cover video={video} thumbnail={thumbnail} />
        <span className={`flex flex-1 flex-col gap-1 p-3 ${menu ? 'pr-11' : ''}`}>
          <span className="line-clamp-2 text-sm font-bold leading-snug text-[var(--text-primary)]">{video.title}</span>
          <Status video={video} />
        </span>
      </button>
      {menu && <div className="absolute bottom-3 right-2">{menu}</div>}
    </li>
  );
}

/** A wider card in "Xem tiếp": where the learner stopped, one click away. */
export function ContinueCard({ video, thumbnail, onOpen }: { video: CourseVideo; thumbnail: Thumbnail; onOpen: () => void }) {
  return (
    <li className={`group w-72 shrink-0 snap-start sm:w-auto sm:min-w-0 ${solid}`}>
      <button type="button" onClick={onOpen} className={`flex h-full w-full cursor-pointer flex-col text-left sm:flex-row sm:items-center sm:gap-3 sm:p-2.5 ${focusRing}`}>
        <span className="block w-full overflow-hidden sm:w-44 sm:shrink-0 sm:rounded-xl">
          <Cover video={video} thumbnail={thumbnail} />
        </span>
        <span className="flex min-w-0 flex-col gap-1 p-3 sm:p-0">
          <span className="truncate text-xs font-semibold text-[var(--text-muted)]">{video.testName}</span>
          <span className="line-clamp-2 text-sm font-bold leading-snug text-[var(--text-primary)]">{video.title}</span>
          <Status video={video} />
        </span>
      </button>
    </li>
  );
}
