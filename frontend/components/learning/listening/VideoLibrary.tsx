"use client";

import React, { useRef, useState } from 'react';
import { AlertTriangle, Bookmark, Check, Headphones, Loader2, Mic, Play, Plus, Trash2 } from 'lucide-react';
import { LEVELS, clock, pickVideos, type Level, type LibraryVideo } from '@/lib/listening/library';
import { lessonProgress, toContinue } from '@/lib/listening/progress';
import type { VideoLessonData } from '@/lib/youtubeUtils';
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

/** Four rows of the five-column desktop grid. */
const PAGE_SIZE = 20;
const GRID = 'mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';

interface VideoLibraryProps {
  practiceType: PracticeType;
  onPracticeTypeChange: (type: PracticeType) => void;
  /** The video whose captions are being fetched. */
  opening: string | null;
  error: string | null;
  onOpen: (video: LibraryVideo) => void;
  savedLessons: VideoLessonData[];
  onSelectSaved: (lesson: VideoLessonData) => void;
  onDeleteSaved: (lesson: VideoLessonData) => void;
  runCount: (lesson: VideoLessonData) => number;
  segmentCount: (lesson: VideoLessonData) => number;
  /** The video practised most recently on this device. */
  lastOpened: string | null;
  onOpenCreate: () => void;
  createButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

export function VideoLibrary({
  practiceType,
  onPracticeTypeChange,
  opening,
  error,
  onOpen,
  savedLessons,
  onSelectSaved,
  onDeleteSaved,
  runCount,
  segmentCount,
  lastOpened,
  onOpenCreate,
  createButtonRef,
}: VideoLibraryProps) {
  const [level, setLevel] = useState<Level | 'all' | 'saved'>('all');
  const [page, setPage] = useState(1);
  const [armed, setArmed] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const videos = level === 'saved' ? [] : pickVideos(level);
  const pages = Math.ceil(videos.length / PAGE_SIZE);
  const shown = videos.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const progressOf = (lesson: VideoLessonData) => lessonProgress(runCount(lesson), segmentCount(lesson), lesson.scoreTotal ?? 0);
  // so that a card in the library can say the learner has been there
  const studied = new Map(savedLessons.map((lesson) => [lesson.youtubeVideoId, progressOf(lesson)]));
  const next = toContinue(savedLessons, progressOf, lastOpened);
  const nextProgress = next ? progressOf(next) : null;
  const goTo = (next: number) => {
    setPage(next);
    sectionRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <section ref={sectionRef} aria-labelledby="yt-library-title" className="scroll-mt-24">
      <h2 id="yt-library-title" className="sr-only">Kho video luyện nghe</h2>

      {next && nextProgress && (
        <div role="group" aria-label="Học tiếp" className="mb-4 flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2 pr-3 shadow-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://img.youtube.com/vi/${next.youtubeVideoId}/mqdefault.jpg`} alt="" className="aspect-video w-24 shrink-0 rounded-xl bg-[var(--bg-muted)] object-cover" />
          <div className="min-w-0 flex-1 md:flex md:items-center md:gap-4">
            <p className="truncate text-sm font-extrabold text-[var(--text-primary)]">{next.title}</p>
            <p className="shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">{nextProgress.done}/{nextProgress.total} đoạn</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)] md:mt-0 md:max-w-xs md:flex-1" aria-hidden="true">
              <div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${Math.max(2, nextProgress.percent)}%` }} />
            </div>
          </div>
          <button type="button" onClick={() => onSelectSaved(next)} className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--brand-light)] px-4 text-sm font-bold text-[var(--brand-text)] hover:brightness-95 ${focusRing}`}>
            <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Học tiếp
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Trình độ và danh sách đã lưu" className="flex flex-wrap gap-2">
          {(['all', ...LEVELS] as const).map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => { setLevel(l); setPage(1); }} className={`min-h-9 rounded-full border px-3.5 text-xs font-bold ${focusRing} ${level === l ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--brand)]'}`}>
              {l === 'all' ? 'Tất cả' : l}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={level === 'saved'}
            onClick={() => { setLevel('saved'); setPage(1); }}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold ${focusRing} ${level === 'saved' ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--brand)]'}`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            Đã lưu ({savedLessons.length})
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Kiểu luyện tập cho video có sẵn" className="flex rounded-xl bg-[var(--bg-muted)] p-1">
            {PRACTICE.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={practiceType === id} onClick={() => onPracticeTypeChange(id)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-bold ${focusRing} ${practiceType === id ? 'bg-[var(--bg-card)] text-[var(--brand-text)] shadow-xs' : 'text-[var(--text-secondary)]'}`}>
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
          <button
            ref={createButtonRef}
            type="button"
            onClick={onOpenCreate}
            aria-haspopup="dialog"
            className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 text-sm font-bold text-[var(--text-inverse)] shadow-xs transition-all hover:-translate-y-0.5 hover:bg-[var(--brand-hover)] ${focusRing}`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tạo bài từ YouTube
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-[var(--text-primary)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" /> {error}
        </p>
      )}

      {level === 'saved' ? (
        savedLessons.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)] px-6 py-10 text-center">
            <Bookmark className="h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
            <p className="text-sm font-bold text-[var(--text-primary)]">Chưa có bài học nào được lưu</p>
            <p className="text-xs text-[var(--text-secondary)]">Dán link YouTube hoặc mở một video có sẵn để bắt đầu lưu tiến độ luyện tập.</p>
            <button
              type="button"
              onClick={onOpenCreate}
              className={`mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 text-xs font-bold text-[var(--text-inverse)] hover:bg-[var(--brand-hover)] ${focusRing}`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Tạo bài từ YouTube
            </button>
          </div>
        ) : (
          <ul id="yt-saved-list" className={GRID}>
            {savedLessons.map((lesson) => {
              const running = runCount(lesson);
              const sentences = segmentCount(lesson);
              const total = lesson.scoreTotal ?? 0;
              const best = total > 0 ? Math.round(((lesson.scoreCorrect ?? 0) / total) * 100) : 0;
              const status = running > 0 ? `${running}/${sentences} đoạn đang dở` : total > 0 ? `Lần trước đúng ${lesson.scoreCorrect ?? 0}/${total} đoạn` : `${sentences} đoạn · chưa luyện`;
              const fill = running > 0 ? (running / Math.max(1, sentences)) * 100 : best;
              const confirming = armed === lesson.id;
              return (
                <li key={lesson.id} className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] transition-colors hover:border-[var(--brand)]">
                  <button type="button" onClick={() => onSelectSaved(lesson)} className={`block w-full text-left ${focusRing}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`https://img.youtube.com/vi/${lesson.youtubeVideoId}/mqdefault.jpg`} alt="" className="aspect-video w-full bg-[var(--bg-muted)] object-cover" />
                    <span className="block px-3 pt-3">
                      <span className="line-clamp-2 min-h-10 text-sm font-bold text-[var(--text-primary)]">{lesson.title}</span>
                    </span>
                  </button>
                  <div className="mt-auto flex items-end gap-2 px-3 pb-3 pt-1">
                    <div className="min-w-0 flex-1">
                      <p className={`mb-1.5 truncate text-xs ${running > 0 ? 'font-semibold text-[var(--brand-text)]' : 'text-[var(--text-secondary)]'}`}>{status}</p>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]" aria-hidden="true">
                        <div className={`h-full rounded-full ${running > 0 ? 'bg-[var(--brand)]' : 'bg-emerald-500'}`} style={{ width: `${fill}%` }} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirming) onDeleteSaved(lesson);
                        setArmed(confirming ? null : lesson.id ?? null);
                      }}
                      onBlur={() => setArmed(null)}
                      aria-label={confirming ? `Bấm lần nữa để xóa ${lesson.title}` : `Xóa ${lesson.title}`}
                      className={`flex h-8 shrink-0 items-center justify-center gap-1 rounded-full text-xs font-bold ${focusRing} ${confirming ? 'bg-rose-600 px-2.5 text-white' : 'w-8 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-rose-600'}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {confirming && 'Xóa?'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <>
          <ul className={GRID}>
            {shown.map((video) => {
              const busy = opening === video.id;
              const progress = studied.get(video.id);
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
                      {progress?.state === 'done' && (
                        <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">Đã học xong</span>
                        </span>
                      )}
                      {progress?.state === 'running' && (
                        <span className="absolute inset-x-0 bottom-0 h-1 bg-black/40">
                          <span className="block h-full bg-[var(--brand)]" style={{ width: `${Math.max(3, progress.percent)}%` }} />
                          <span className="sr-only">Đang học dở, {progress.done}/{progress.total} đoạn</span>
                        </span>
                      )}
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
        </>
      )}
    </section>
  );
}
