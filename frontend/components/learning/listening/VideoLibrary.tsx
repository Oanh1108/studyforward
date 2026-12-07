"use client";

import React, { useRef, useState } from 'react';
import { AlertTriangle, Headphones, Loader2, Mic } from 'lucide-react';
import { LEVELS, clock, pickVideos, type Level, type LibraryVideo } from '@/lib/listening/library';
import { focusRing } from '../dictation/PracticeParts';
import type { PracticeType } from './YouTubeSetup';

const BADGES: Record<Level, string> = {
  A1: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  A2: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
  B1: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  B2: 'bg-orange-500/10 text-orange-700 dark:text-orange-300',
  C1: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

const PRACTICE: { id: PracticeType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dictation', label: 'Chép chính tả', icon: Headphones },
  { id: 'shadowing', label: 'Shadowing', icon: Mic },
];

/** Five rows of the four-column desktop grid. */
const PAGE_SIZE = 20;

interface VideoLibraryProps {
  practiceType: PracticeType;
  onPracticeTypeChange: (type: PracticeType) => void;
  /** The video whose captions are being fetched. */
  opening: string | null;
  error: string | null;
  onOpen: (video: LibraryVideo) => void;
}

export function VideoLibrary({ practiceType, onPracticeTypeChange, opening, error, onOpen }: VideoLibraryProps) {
  const [level, setLevel] = useState<Level | 'all'>('all');
  const [page, setPage] = useState(1);
  const sectionRef = useRef<HTMLElement>(null);
  const videos = pickVideos(level);
  const pages = Math.ceil(videos.length / PAGE_SIZE);
  const shown = videos.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const goTo = (next: number) => {
    setPage(next);
    sectionRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <section ref={sectionRef} aria-labelledby="yt-library-title" className="scroll-mt-24 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-xs md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="yt-library-title" className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">Video có sẵn</h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">Chọn một video để bắt đầu luyện ngay.</p>
        </div>
        <div role="group" aria-label="Kiểu luyện tập cho video có sẵn" className="flex rounded-xl bg-[var(--bg-subtle)] p-1">
          {PRACTICE.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={practiceType === id} onClick={() => onPracticeTypeChange(id)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-bold ${focusRing} ${practiceType === id ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-xs' : 'text-[var(--text-secondary)]'}`}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Trình độ" className="mt-3 flex flex-wrap gap-2">
        {(['all', ...LEVELS] as const).map((l) => (
          <button key={l} type="button" aria-pressed={level === l} onClick={() => { setLevel(l); setPage(1); }} className={`min-h-8 rounded-full border px-3.5 text-xs font-bold ${focusRing} ${level === l ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--brand)]'}`}>
            {l === 'all' ? 'Tất cả' : l}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-3 flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-[var(--text-primary)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" /> {error}
        </p>
      )}

      <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {shown.map((video) => {
          const busy = opening === video.id;
          return (
            <li key={video.id}>
              <button
                type="button"
                onClick={() => onOpen(video)}
                disabled={opening !== null}
                aria-busy={busy}
                className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] text-left transition-colors hover:border-[var(--brand)] disabled:cursor-wait ${focusRing} ${busy ? 'border-[var(--brand)]' : 'border-[var(--border)]'}`}
              >
                <span className="relative block w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`https://img.youtube.com/vi/${video.id}/mqdefault.jpg`} alt="" loading="lazy" className="aspect-video w-full bg-[var(--bg-muted)] object-cover" />
                  <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">{clock(video.seconds)}</span>
                  {busy && (
                    <span role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/60 text-xs font-bold text-white">
                      <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> Đang tải bài...
                    </span>
                  )}
                </span>
                <span className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <span className="line-clamp-2 text-sm font-bold text-[var(--text-primary)]">{video.title}</span>
                  <span className="flex min-w-0 items-center gap-2 text-xs">
                    <span className={`shrink-0 rounded-md px-2 py-0.5 font-bold ${BADGES[video.level]}`}>{video.level}</span>
                    <span className="truncate text-[var(--text-muted)]">{video.series}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {pages > 1 && (
        <nav aria-label="Phân trang video" className="mt-4 flex flex-wrap justify-center gap-2">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" aria-label={`Trang ${n}`} aria-current={page === n ? 'page' : undefined} onClick={() => goTo(n)} className={`h-9 min-w-9 rounded-xl border px-3 text-sm font-bold tabular-nums ${focusRing} ${page === n ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--text-inverse)]' : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--brand)]'}`}>
              {n}
            </button>
          ))}
        </nav>
      )}
    </section>
  );
}
