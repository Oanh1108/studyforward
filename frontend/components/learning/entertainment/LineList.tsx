"use client";

import { useEffect, useRef } from 'react';
import { Bookmark, Check, ListVideo } from 'lucide-react';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import { clock } from '@/lib/entertainment/watch';
import { PASS_SCORE } from '../listening/ShadowingPanel';
import type { Marks } from '@/lib/entertainment/practice';
import { focusRing } from './ui';

/** The line being practised, and what the learner has done with this video. */
export interface Practice extends Marks {
  index: number;
}

/** The lines around the one being read, in place of repeating it under the picture. */
export function LineList({ lines, practice, onPick, className = '' }: { lines: TranscriptSegment[]; practice: Practice; onPick: (index: number) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const here = useRef<HTMLButtonElement>(null);

  // keeps the current line in the middle without moving the page itself
  useEffect(() => {
    const list = box.current;
    const line = here.current;
    if (list && line) list.scrollTop = line.offsetTop - (list.clientHeight - line.clientHeight) / 2;
  }, [practice.index]);

  const done = Object.keys(practice.reads).length;
  return (
    <section aria-label="Các câu trong video" className={`min-h-0 flex-col border-t border-[var(--border)] ${className}`}>
      <h2 className="flex shrink-0 items-center gap-2 px-4 py-1.5 text-xs font-extrabold text-[var(--text-secondary)]">
        <ListVideo className="h-4 w-4" aria-hidden="true" /> Các câu trong video
        {done > 0 && <span className="ml-auto font-bold tabular-nums text-[var(--text-muted)]">đã đọc {done}/{lines.length}</span>}
      </h2>
      <div ref={box} className="relative min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <ul>
          {lines.map((line, i) => {
            const score = practice.reads[i];
            const current = i === practice.index;
            return (
              <li key={i}>
                <button ref={current ? here : undefined} type="button" aria-current={current || undefined} onClick={() => onPick(i)} className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-left text-sm ${focusRing} ${current ? 'bg-[var(--brand-light)] font-extrabold text-[var(--brand-text)]' : 'font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'}`}>
                  <span className="w-6 shrink-0 text-right text-xs font-bold tabular-nums text-[var(--text-muted)]">{i + 1}</span>
                  <span lang="en" className="line-clamp-2 min-w-0 flex-1">{line.text}</span>
                  {practice.hard[i] && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                      <Bookmark className="h-3 w-3 fill-current" aria-hidden="true" /> Khó
                    </span>
                  )}
                  {score !== undefined && (
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${score === null || score >= PASS_SCORE ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300' : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'}`}>
                      <Check className="h-3 w-3" aria-hidden="true" /> {score === null ? 'Đã đọc' : `${score}%`}
                    </span>
                  )}
                  <span className="hidden w-10 shrink-0 text-right text-xs font-bold tabular-nums text-[var(--text-muted)] sm:block">{clock(line.startTime)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
