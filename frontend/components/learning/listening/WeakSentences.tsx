"use client";

import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import type { LessonResults } from '@/lib/youtubeLessonState';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';

/** The sentences answered with a mistake or a gap, to type again one by one or all in a row. */
export function WeakSentences({ segments, results, onOne, onAll }: { segments: TranscriptSegment[]; results: LessonResults; onOne: (index: number) => void; onAll: (indexes: number[]) => void }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const weak = Object.keys(results).map(Number).filter((i) => results[i] < 100 && segments[i]).sort((a, b) => a - b);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', close);
    };
  }, [open]);

  if (weak.length === 0) return null;

  return (
    <div ref={boxRef} className="shrink-0 sm:relative">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-2.5 py-1 text-xs font-semibold text-zinc-700 transition-colors hover:border-rose-300 hover:text-rose-600 ${focusRing}`}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" /> Câu sai ({weak.length})
      </button>
      {open && (
        <div role="dialog" aria-label="Câu còn sai hoặc thiếu" className="absolute inset-x-4 z-30 mt-2 sm:inset-x-auto sm:right-0 sm:top-full sm:w-[22rem] rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3 shadow-xl">
          <p className="mb-2 text-xs font-bold text-[var(--text-secondary)]">Câu còn sai hoặc thiếu</p>
          <ul className="max-h-64 space-y-1 overflow-y-auto">
            {weak.map((i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOne(i);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-[var(--bg-subtle)] ${focusRing}`}
                >
                  <span className="w-12 shrink-0 text-xs font-bold tabular-nums text-[var(--text-muted)]">Câu {i + 1}</span>
                  {/* the words are not shown: they are what has to be typed again */}
                  <span className="min-w-0 flex-1">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <span className="block h-full rounded-full bg-amber-500" style={{ width: `${Math.max(3, results[i])}%` }} />
                    </span>
                  </span>
                  <span className="w-10 shrink-0 text-right text-xs font-bold tabular-nums text-[var(--text-secondary)]">{results[i]}%</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onAll(weak);
            }}
            className={`${primaryButton} mt-2 w-full !min-h-10`}
          >
            Gõ lại cả {weak.length} câu
          </button>
        </div>
      )}
    </div>
  );
}
