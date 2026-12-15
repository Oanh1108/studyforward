"use client";

import React from 'react';
import { BookOpen, Play } from 'lucide-react';
import { clock, kindOf, lessonLabel, partLabel, questionRange, type CourseVideo } from '@/lib/courses/videos';

/** One colour to a part, so the parts can be told apart without reading. */
// exact colours: the theme re-tints the named palettes, which would blur the parts together
export const PART_COLORS: [string, string][] = [
  ['#334155', '#0f172a'],
  ['#2563eb', '#1e3a8a'],
  ['#7c3aed', '#4c1d95'],
  ['#c2410c', '#7c2d12'],
  ['#be185d', '#831843'],
  ['#15803d', '#064e3b'],
  ['#0e7490', '#164e63'],
  ['#8a6d0f', '#4a3a08'],
];

export interface Thumbnail {
  src: string;
  /** The video has a picture of its own (saved cover or YouTube's): shown as it is, instead of the drawn one. */
  chosen: boolean;
  /** That picture is the cover the form made, which already has the title and part written on it. */
  auto?: boolean;
  onError: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}

/**
 * The picture of a video. A video with no picture at all has its cover drawn here: the part's colour
 * and either the question numbers in large figures or a centred icon and short label. `mini` is for the list beside the player.
 */
export function Cover({ video, thumbnail, mini = false, badge = true, short = false, hasMenu = false }: { video: CourseVideo; thumbnail: Thumbnail; mini?: boolean; badge?: boolean; short?: boolean; hasMenu?: boolean }) {
  const kind = kindOf(video);
  const range = questionRange(video.title);
  // no part and no question numbers: a lesson on a topic, whichever tab it was filed under
  const topic = video.part === 0 && !range;
  const [from, to]: [string, string] = topic ? ['#1f7a52', '#0f3d29'] : (PART_COLORS[video.part] ?? PART_COLORS[0]);
  // three shades of the part's colour, by question number, so neighbours of one part do not look alike
  const tone = Math.floor(parseInt(range ?? '0', 10) / 10) % 3;
  const shade = (color: string) => (tone === 0 ? color : `color-mix(in srgb, ${color}, ${tone === 1 ? 'black 16%' : 'white 7%'})`);
  const showBadge = !mini && badge && video.part > 0 && !thumbnail.auto;
  return (
    <span className={`@container relative block w-full overflow-hidden ${short && !thumbnail.chosen ? 'aspect-[16/7]' : 'aspect-video'}`} style={thumbnail.chosen ? undefined : { backgroundImage: `linear-gradient(${[135, 115, 155][tone]}deg, ${shade(from)}, ${shade(to)})` }}>
      {thumbnail.chosen && thumbnail.src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnail.src} alt="" loading="lazy" onError={thumbnail.onError} className="absolute inset-0 h-full w-full object-cover" />
      )}
      {!thumbnail.chosen && (
        <>
          {range ? (
            <span className={`absolute inset-0 flex flex-col justify-center px-[7cqw] pr-[20cqw] text-white ${showBadge && short ? 'pt-5' : ''}`}>
              {!mini && <span className="text-[4.5cqw] font-bold uppercase leading-none opacity-85">Câu</span>}
              <span className={`mt-[1cqw] whitespace-nowrap font-black leading-none tracking-tight tabular-nums ${mini ? 'text-[19cqw]' : short ? 'text-[11cqw]' : 'text-[12cqw]'}`}>{range}</span>
            </span>
          ) : (
            <span className={`absolute inset-0 flex flex-col justify-center text-white ${mini ? 'items-center gap-[2cqw]' : topic ? `items-start gap-[1.5cqw] pl-[7cqw] ${hasMenu ? 'pr-24' : 'pr-[calc(5cqw+3rem)]'}` : 'items-start gap-[2cqw] px-[7cqw]'} ${showBadge && short ? 'pt-5' : ''}`}>
              <BookOpen className={!mini && topic ? 'h-[9cqw] w-[9cqw] shrink-0 opacity-90' : 'h-[14cqw] w-[14cqw]'} aria-hidden="true" />
              {!mini && (
                topic ? (
                  <span aria-hidden="true" className="line-clamp-2 text-[6cqw] font-extrabold leading-snug tracking-tight">
                    {lessonLabel(video.title, video.testName)}
                  </span>
                ) : (
                  <span className="text-[6cqw] font-extrabold leading-none tracking-tight opacity-90">
                    {partLabel(video.part, kind)}
                  </span>
                )
              )}
            </span>
          )}
        </>
      )}
      {!mini && (
        <>
          {showBadge && (
            <span className="absolute left-2 top-2 rounded-lg bg-black/35 px-2 py-0.5 text-[11px] font-extrabold text-white ring-1 ring-white/40">
              {partLabel(video.part, kind)}
            </span>
          )}
          <span aria-hidden="true" className={`absolute top-1/2 flex -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md transition-all md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 motion-safe:group-hover:scale-110 right-[4cqw] ${short ? 'h-8 w-8' : 'h-9 w-9'}`}>
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          </span>
        </>
      )}
      {!!video.durationSeconds && (
        <span data-testid="video-length" className={`absolute rounded-md bg-black/75 font-bold tabular-nums text-white ${mini ? 'bottom-1 right-1 px-1 text-[9px]' : 'bottom-2 right-2 px-1.5 py-0.5 text-[11px]'}`}>
          {clock(video.durationSeconds)}
        </span>
      )}
    </span>
  );
}
