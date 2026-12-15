"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bookmark, Check, Eye, EyeOff, Headphones, Loader2, Mic, Pencil, Play, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Menu } from '@headlessui/react';
import { useAuth } from '@/lib/authContext';
import { libraryApi } from '@/lib/libraryApi';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { toast } from '@/lib/toastStore';
import { errorMessage } from '@/lib/errors';
import { LEVELS, LIBRARY, clock, mergeLibrary, pickVideos, type Level, type LibraryChange, type LibraryVideo, type ManagedVideo } from '@/lib/listening/library';
import { LibraryVideoForm } from './LibraryVideoForm';
import { lessonProgress, toContinue } from '@/lib/listening/progress';
import { currentOwner } from '@/lib/dictation/owner';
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

/** The level as a tag on a thumbnail: solid backing, because the picture behind it is busy. */
const LEVEL_TAG: Record<Level, string> = {
  A1: 'text-emerald-700',
  A2: 'text-teal-700',
  B1: 'text-amber-700',
  B2: 'text-orange-700',
  C1: 'text-rose-700',
};

const PRACTICE: { id: PracticeType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dictation', label: 'Chép chính tả', icon: Headphones },
  { id: 'shadowing', label: 'Shadowing', icon: Mic },
];

function YouTubeThumb({ videoId, className, lazy = false }: { videoId: string; className: string; lazy?: boolean }) {
  const fallback = (img: HTMLImageElement) => {
    if (!img.src.endsWith('/hqdefault.jpg')) {
      img.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    }
  };
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`}
      onLoad={(e) => {
        if (e.currentTarget.naturalWidth <= 120) fallback(e.currentTarget);
      }}
      onError={(e) => fallback(e.currentTarget)}
      alt=""
      loading={lazy ? 'lazy' : undefined}
      className={className}
    />
  );
}

/** Four rows of the five-column desktop grid. */
const PAGE_SIZE = 20;
const GRID = 'mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';
const RESUME_DISMISSED_KEY_PREFIX = 'listening:resume-dismissed:';

function readResumeDismissed(): Record<string, number> {
  try {
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    const raw = window.localStorage.getItem(`${RESUME_DISMISSED_KEY_PREFIX}${owner}`);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const result: Record<string, number> = {};
    for (const [videoId, done] of Object.entries(parsed)) {
      if (typeof done === 'number' && Number.isFinite(done)) {
        result[videoId] = done;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeResumeDismissed(dismissed: Record<string, number>): void {
  try {
    const owner = currentOwner(window.localStorage, window.sessionStorage);
    window.localStorage.setItem(`${RESUME_DISMISSED_KEY_PREFIX}${owner}`, JSON.stringify(dismissed));
  } catch {
    // Ignore storage errors (private mode, quota exceeded, etc.)
  }
}

interface VideoLibraryProps {
  /** Controls of the page around the library, shown first in the filter row. */
  toolbar?: React.ReactNode;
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
  toolbar,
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
  const [channel, setChannel] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [armed, setArmed] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement>(null);

  // What an admin added, edited or hid. Until it arrives (or if it cannot be had) the ready-made list shows as it is.
  const { isAdmin, user, currentLanguage } = useAuth();
  const [dismissed, setDismissed] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    setDismissed(readResumeDismissed());
  }, [user?.id]);

  const dismissResume = (videoId: string, done: number) => {
    const updated = { ...(dismissed ?? {}), [videoId]: done };
    setDismissed(updated);
    writeResumeDismissed(updated);
  };
  const [changes, setChanges] = useState<LibraryChange[]>([]);
  const [form, setForm] = useState<{ video: ManagedVideo | null } | null>(null);
  const [removing, setRemoving] = useState<ManagedVideo | null>(null);
  const [workingOn, setWorkingOn] = useState(false);
  const reload = useCallback(() => {
    libraryApi.libraryChanges().then(setChanges).catch(() => {});
  }, []);
  useEffect(reload, [reload]);
  const all = mergeLibrary(currentLanguage === 'en' ? LIBRARY : [], changes);
  const listed = isAdmin ? all : all.filter((v) => !v.hidden);

  const act = async (run: () => Promise<unknown>, done: string) => {
    setWorkingOn(true);
    try {
      await run();
      toast.success(done);
      reload();
    } catch (e) {
      toast.error(errorMessage(e, 'Không thực hiện được.'));
    } finally {
      setWorkingOn(false);
      setRemoving(null);
    }
  };
  const toggleHidden = (v: ManagedVideo) =>
    act(() => libraryApi.saveLibraryVideo(v.id, { title: v.title, series: v.series, level: v.level, seconds: v.seconds, hidden: !v.hidden }), v.hidden ? 'Đã hiện lại video.' : 'Đã ẩn video khỏi người học.');

  const levelVideos = level === 'saved' ? [] : pickVideos(level, listed);
  const channelCounts = new Map<string, number>();
  for (const v of levelVideos) {
    if (v.series) channelCounts.set(v.series, (channelCounts.get(v.series) ?? 0) + 1);
  }
  const channels = Array.from(channelCounts.entries());
  const activeChannel = channel !== 'all' && channelCounts.has(channel) ? channel : 'all';
  const videos = activeChannel === 'all' ? levelVideos : levelVideos.filter((v) => v.series === activeChannel);
  const pages = Math.ceil(videos.length / PAGE_SIZE);
  const shown = videos.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const groupedByChannel = activeChannel === 'all' && channels.length > 1;
  const videosByChannel = groupedByChannel
    ? channels.map(([name]) => ({
        name,
        items: levelVideos.filter((v) => v.series === name),
      }))
    : [];
  const progressOf = (lesson: VideoLessonData) => lessonProgress(runCount(lesson), segmentCount(lesson), lesson.scoreTotal ?? 0);
  // so that a card in the library can say the learner has been there
  const studied = new Map(savedLessons.map((lesson) => [lesson.youtubeVideoId, progressOf(lesson)]));
  const next = toContinue(savedLessons, progressOf, lastOpened);
  const nextProgress = next ? progressOf(next) : null;
  const goTo = (next: number) => {
    setPage(next);
    sectionRef.current?.scrollIntoView({ block: 'start' });
  };

  const renderVideoCard = (video: ManagedVideo) => {
    const busy = opening === video.id;
    const progress = studied.get(video.id);
    return (
      <li key={video.id} className={`group/card relative ${video.hidden ? 'opacity-55' : ''}`}>
        <button
          type="button"
          onClick={() => onOpen(video)}
          disabled={opening !== null}
          aria-busy={busy}
          className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] text-left transition-colors hover:border-[var(--brand)] disabled:cursor-wait ${focusRing} ${busy ? 'border-[var(--brand)]' : 'border-[var(--border)]'}`}
        >
          <span className="relative block w-full">
            <YouTubeThumb videoId={video.id} lazy className="aspect-video w-full bg-[var(--bg-muted)] object-cover" />
            {progress?.state === 'done' && (
              <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                <Check className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">Đã học xong</span>
              </span>
            )}
            {progress?.state === 'new' && (
              <span data-testid="saved-mark" className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white shadow">
                <Bookmark className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span className="sr-only">Đã lưu, chưa luyện</span>
              </span>
            )}
            {progress?.state === 'running' && (
              <span className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40">
                <span className="block h-full bg-[var(--brand)]" style={{ width: `${Math.max(3, progress.percent)}%` }} />
                <span className="sr-only">Đang học dở, {progress.done}/{progress.total} câu</span>
              </span>
            )}
            {video.seconds > 0 && <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">{clock(video.seconds)}</span>}
            <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1">
              <span className={`rounded-md bg-white/95 px-1.5 py-0.5 text-[11px] font-extrabold shadow-sm ${LEVEL_TAG[video.level]}`}>{video.level}</span>
              {video.hidden && <span className="rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-bold text-white">Đang ẩn</span>}
            </span>
            {busy && (
              <span role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/60 text-xs font-bold text-white">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> Đang tải bài...
              </span>
            )}
          </span>
          <span className="flex flex-1 flex-col gap-1.5 p-3">
            <span className="line-clamp-2 text-sm font-bold text-[var(--text-primary)]">{video.title}</span>
            <span className="sr-only">{video.series}</span>
            {progress?.state === 'done' && <span aria-hidden="true" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Đã học xong</span>}
            {progress?.state === 'running' && <span aria-hidden="true" className="text-xs font-semibold text-[var(--brand-text)]">{progress.done}/{progress.total} câu</span>}
            {progress?.state === 'new' && <span aria-hidden="true" className="text-xs text-[var(--text-muted)]">Đã lưu</span>}
          </span>
        </button>
        {isAdmin && (
          <span className="absolute left-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity group-hover/card:opacity-100 group-focus-within/card:opacity-100 [@media(hover:none)]:opacity-100">
            <AdminBtn label="Sửa" onClick={() => setForm({ video })} disabled={workingOn}><Pencil className="h-3.5 w-3.5" /></AdminBtn>
            <AdminBtn label={video.hidden ? 'Hiện lại' : 'Ẩn khỏi người học'} onClick={() => toggleHidden(video)} disabled={workingOn}>{video.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}</AdminBtn>
            {video.changed && <AdminBtn label="Khôi phục bản gốc" onClick={() => act(() => libraryApi.resetLibraryVideo(video.id), 'Đã khôi phục bản gốc.')} disabled={workingOn}><RotateCcw className="h-3.5 w-3.5" /></AdminBtn>}
            {video.custom && <AdminBtn label="Xóa" onClick={() => setRemoving(video)} disabled={workingOn}><Trash2 className="h-3.5 w-3.5" /></AdminBtn>}
          </span>
        )}
      </li>
    );
  };

  return (
    <section ref={sectionRef} aria-labelledby="yt-library-title" className="scroll-mt-24">
      <h2 id="yt-library-title" className="sr-only">Kho video luyện nghe</h2>

      {dismissed !== null && next && nextProgress && dismissed[next.youtubeVideoId] !== nextProgress.done && (
        <div role="group" aria-label="Học tiếp" className="mb-4 flex items-center gap-1.5 sm:gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2 pr-3">
          <YouTubeThumb videoId={next.youtubeVideoId} className="hidden aspect-video w-24 shrink-0 rounded-xl bg-[var(--bg-muted)] object-cover sm:block" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold text-[var(--text-primary)]">{next.title}</p>
            <div className="mt-1.5 flex items-center gap-3">
              <div role="progressbar" aria-label="Tiến độ bài đang học" aria-valuemin={0} aria-valuemax={100} aria-valuenow={nextProgress.percent} className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-[var(--border)]">
                <div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${Math.max(4, nextProgress.percent)}%` }} />
              </div>
              <p className="shrink-0 text-xs font-semibold tabular-nums text-[var(--text-secondary)]">{nextProgress.done}/{nextProgress.total} câu</p>
            </div>
          </div>
          <button type="button" onClick={() => onSelectSaved(next)} className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3 text-sm font-bold sm:px-5 text-[var(--text-inverse)] shadow-xs hover:bg-[var(--brand-hover)] ${focusRing}`}>
            <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Học tiếp
          </button>
          <button
            type="button"
            onClick={() => dismissResume(next.youtubeVideoId, nextProgress.done)}
            aria-label="Ẩn gợi ý học tiếp"
            title="Ẩn gợi ý học tiếp"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] ${focusRing}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
        {toolbar}
        <div role="group" aria-label="Trình độ và danh sách đã lưu" className="flex flex-wrap gap-2">
          {(['all', ...LEVELS] as const).map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => { setLevel(l); setChannel('all'); setPage(1); }} className={`min-h-9 rounded-full border px-3.5 text-xs font-bold ${focusRing} ${level === l ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--brand)]'}`}>
              {l === 'all' ? 'Tất cả' : l}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={level === 'saved'}
            onClick={() => { setLevel('saved'); setChannel('all'); setPage(1); }}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold ${focusRing} ${level === 'saved' ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--brand)]'}`}
          >
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            Đã lưu ({savedLessons.length})
          </button>
        </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {level !== 'saved' && (
            <div className="flex flex-wrap items-center gap-2">
              <span id="practice-kind-label" className="text-xs font-bold text-[var(--text-primary)] [text-shadow:0_1px_8px_var(--bg-card)]">Mở video để</span>
              <div role="group" aria-labelledby="practice-kind-label" className="flex rounded-full bg-[var(--bg-subtle)] p-1">
                {PRACTICE.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={practiceType === id}
                    onClick={() => onPracticeTypeChange(id)}
                    className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-colors cursor-pointer ${focusRing} ${
                      practiceType === id ? 'bg-[var(--brand-light)] text-[var(--brand-text)] ring-1 ring-[var(--brand)]/40' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {isAdmin ? (
            <Menu as="div" className="relative">
              <Menu.Button ref={createButtonRef} className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--brand)] bg-[var(--bg-card)] px-4 text-sm font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-light)] cursor-pointer ${focusRing}`}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Thêm
              </Menu.Button>
              <Menu.Items className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-lg focus:outline-none">
                <Menu.Item as="button" type="button" onClick={onOpenCreate} className="flex w-full flex-col rounded-xl px-3 py-2 text-left cursor-pointer data-[focus]:bg-[var(--bg-subtle)]">
                  <span className="text-sm font-bold text-[var(--text-primary)]">Tạo bài từ YouTube</span>
                  <span className="text-xs text-[var(--text-secondary)]">Dán link để luyện riêng cho bạn</span>
                </Menu.Item>
                <Menu.Item as="button" type="button" onClick={() => setForm({ video: null })} className="flex w-full flex-col rounded-xl px-3 py-2 text-left cursor-pointer data-[focus]:bg-[var(--bg-subtle)]">
                  <span className="text-sm font-bold text-[var(--text-primary)]">Thêm video vào kho</span>
                  <span className="text-xs text-[var(--text-secondary)]">Mọi người học đều thấy</span>
                </Menu.Item>
              </Menu.Items>
            </Menu>
          ) : (
            <button ref={createButtonRef} type="button" onClick={onOpenCreate} aria-haspopup="dialog" className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--brand)] bg-[var(--bg-card)] px-4 text-sm font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-light)] cursor-pointer ${focusRing}`}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Tạo bài từ YouTube
            </button>
          )}
        </div>
      </div>

      {level !== 'saved' && activeChannel !== 'all' && (
        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => { setChannel('all'); setPage(1); }}
            className={`inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--brand-text)] cursor-pointer ${focusRing}`}
          >
            ← Tất cả kênh
          </button>
          <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{activeChannel}</h3>
        </div>
      )}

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
              const status = running > 0 ? `${running}/${sentences} câu đang dở` : total > 0 ? `Lần trước đúng ${lesson.scoreCorrect ?? 0}/${total} câu` : `${sentences} câu · chưa luyện`;
              const fill = running > 0 ? (running / Math.max(1, sentences)) * 100 : best;
              const confirming = armed === lesson.id;
              return (
                <li key={lesson.id} className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] transition-colors hover:border-[var(--brand)]">
                  <button type="button" onClick={() => onSelectSaved(lesson)} className={`block w-full text-left ${focusRing}`}>
                    <YouTubeThumb videoId={lesson.youtubeVideoId} lazy className="aspect-video w-full bg-[var(--bg-muted)] object-cover" />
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
      ) : groupedByChannel ? (
        <div className="mt-4 space-y-7">
          {videosByChannel.map(({ name, items }) => {
            const previewLimit = 10;
            const visibleItems = items.slice(0, previewLimit);
            const hasMore = items.length > previewLimit;
            return (
              <section key={name} aria-label={name}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-lg font-black tracking-tight text-[var(--text-primary)]">{name}</h4>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
                      {items.length} video
                    </span>
                  </div>
                  {hasMore && (
                    <button
                      type="button"
                      onClick={() => {
                        setChannel(name);
                        setPage(1);
                      }}
                      className={`text-xs font-bold text-[var(--brand-text)] hover:underline cursor-pointer ${focusRing}`}
                    >
                      Xem tất cả ({items.length}) →
                    </button>
                  )}
                </div>
                <ul className={GRID}>
                  {visibleItems.map(renderVideoCard)}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <ul className={GRID}>
            {shown.map(renderVideoCard)}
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
      {form && <LibraryVideoForm video={form.video} existingIds={new Set(all.map((v) => v.id))} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />}
      <AlertDialog isOpen={removing !== null} onClose={() => setRemoving(null)} isProcessing={workingOn} title="Xóa video khỏi kho?" description={removing ? `Video “${removing.title}” sẽ biến mất khỏi danh sách của mọi người học.` : ''} onConfirm={() => removing && act(() => libraryApi.resetLibraryVideo(removing.id), 'Đã xóa video.')} />
    </section>
  );
}

function AdminBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled} className={`flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black/90 disabled:opacity-50 ${focusRing}`}>
      {children}
    </button>
  );
}
