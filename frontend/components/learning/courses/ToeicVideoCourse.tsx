"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Check, CheckCircle2, ChevronLeft, ChevronRight, Compass, Headphones, Loader2, Pencil, Play, Plus, RefreshCw, Target, Trash2, Video } from 'lucide-react';
import { courseVideosApi } from '@/lib/courseVideosApi';
import { byTest, isOwnUpload, partLabel, type CourseVideo } from '@/lib/courses/videos';
import { useAuth } from '@/lib/authContext';
import { useSessionState } from '@/lib/sessionState';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { errorMessage } from '@/lib/errors';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { VideoFormModal } from './VideoFormModal';

const card = 'rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)]';
const sanitizeId = (raw: unknown) => (raw === null || typeof raw === 'number' ? raw : undefined);

export function ToeicVideoCourse({
  onBackToLevels,
  modeSwitcher,
}: {
  onBackToLevels: () => void;
  modeSwitcher?: React.ReactNode;
}) {
  const { isAdmin } = useAuth();
  const [videos, setVideos] = useState<CourseVideo[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [part, setPart] = useState<number | 'all'>('all');
  const [activeId, setActiveId] = useSessionState<number | null>('courses:video', null, sanitizeId);
  const [editing, setEditing] = useState<CourseVideo | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CourseVideo | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      setVideos(await courseVideosApi.list());
    } catch {
      setLoadError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const all = videos ?? [];
  const shown = part === 'all' ? all : all.filter((v) => v.part === part);
  // the video last opened, else the first one not yet watched
  const active = shown.find((v) => v.id === activeId) ?? shown.find((v) => !v.watched) ?? shown[0];
  const position = active ? shown.indexOf(active) : -1;
  const parts = [...new Set(all.map((v) => v.part))].sort((a, b) => a - b);
  const watchedCount = all.filter((v) => v.watched).length;

  const setWatched = async (video: CourseVideo, watched: boolean) => {
    const apply = (value: boolean) => setVideos((list) => list?.map((v) => (v.id === video.id ? { ...v, watched: value } : v)) ?? list);
    setError(null);
    setActiveId(video.id);
    apply(watched);
    try {
      await courseVideosApi.setWatched(video.id, watched);
    } catch {
      apply(!watched);
      setError('Chưa lưu được trạng thái đã xem. Kiểm tra mạng rồi thử lại.');
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await courseVideosApi.remove(deleting.id);
      if (isOwnUpload(deleting.fileUrl)) courseVideosApi.deleteUpload(deleting.fileUrl!);
      setVideos((list) => list?.filter((v) => v.id !== deleting.id) ?? list);
      setDeleting(null);
    } catch (err) {
      setError(errorMessage(err, 'Không xóa được video.'));
      setDeleting(null);
    } finally {
      setBusyDelete(false);
    }
  };

  const addButton = (
    <button type="button" onClick={() => setEditing('new')} className={primaryButton}>
      <Plus className="h-4 w-4" aria-hidden="true" /> Thêm video
    </button>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">Video sửa đề TOEIC</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Xem chữa chi tiết từng phần của đề.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {modeSwitcher}
          {isAdmin && all.length > 0 && addButton}
        </div>
      </header>

      {error && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">{error}</p>}

      {loadError ? (
        <div role="alert" className={`${card} flex flex-col items-center gap-3 p-10 text-center`}>
          <p className="text-sm font-semibold text-[var(--text-primary)]">Chưa tải được danh sách video. Kiểm tra mạng rồi thử lại.</p>
          <button type="button" onClick={load} className={primaryButton}><RefreshCw className="h-4 w-4" /> Thử lại</button>
        </div>
      ) : videos === null ? (
        <div role="status" aria-label="Đang tải" className={`${card} flex justify-center p-16`}>
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand)]" />
        </div>
      ) : all.length === 0 ? (
        <div className={`${card} p-6 md:p-8 space-y-6`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-[var(--brand)] flex items-center justify-center shrink-0">
                <Video className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Luyện sửa đề TOEIC thực chiến
                </h2>
                <p className="mt-1 max-w-xl text-sm text-[var(--text-secondary)]">
                  {isAdmin
                    ? 'Chưa có video sửa đề nào — hãy thêm video đầu tiên bằng link YouTube hoặc tải file từ máy.'
                    : 'Kho video chữa đề đang được cập nhật. Bạn có thể luyện trực tiếp các kỹ năng TOEIC ngay bên dưới để không bị gián đoạn!'}
                </p>
              </div>
            </div>

            {isAdmin && <div className="shrink-0">{addButton}</div>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[var(--border)]">
            <Link
              href="/dictation"
              className="group p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <span className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mb-3">
                  <Headphones className="w-4 h-4" />
                </span>
                <div className="font-bold text-sm text-[var(--text-primary)]">Nghe chép đề TOEIC</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  Luyện nghe Part 1–4 từng câu kèm đáp án chuẩn.
                </div>
              </div>
              <span className="text-xs font-bold text-[var(--brand-text)] inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                Luyện ngay <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <Link
              href="/vocabulary"
              className="group p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div className="font-bold text-sm text-[var(--text-primary)]">Từ vựng TOEIC</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  Tích lũy bộ từ vựng cốt lõi hay gặp trong đề thi.
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                Mở kho từ <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <button
              type="button"
              onClick={onBackToLevels}
              className="group text-left p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div>
                <span className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                  <Compass className="w-4 h-4" />
                </span>
                <div className="font-bold text-sm text-[var(--text-primary)]">Bài học theo cấp độ</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  Củng cố ngữ pháp & chiến thuật làm bài từ A1–B2.
                </div>
              </div>
              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                Xem khóa học <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <Link
              href="/placement-test"
              className="group p-4 rounded-2xl bg-[var(--bg-subtle)] hover:bg-indigo-500/10 border border-[var(--border)] hover:border-indigo-400/50 transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                  <Target className="w-4 h-4" />
                </span>
                <div className="font-bold text-sm text-[var(--text-primary)]">Kiểm tra năng lực</div>
                <div className="text-xs text-[var(--text-secondary)] mt-1">
                  Đo trình độ hiện tại để đặt mục tiêu điểm số.
                </div>
              </div>
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                Làm test ngay <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
          <section aria-label="Trình phát" className={`${card} min-w-0 overflow-hidden`}>
            {active ? (
              <>
                <div className="aspect-video w-full bg-black">
                  {active.youtubeId ? (
                    <iframe
                      key={active.id}
                      src={`https://www.youtube-nocookie.com/embed/${active.youtubeId}?rel=0`}
                      title={active.title}
                      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      className="h-full w-full border-0"
                    />
                  ) : (
                    <video key={active.id} src={active.fileUrl!} controls playsInline preload="metadata" onEnded={() => !active.watched && setWatched(active, true)} className="h-full w-full">
                      Trình duyệt này không phát được video.
                    </video>
                  )}
                </div>
                <div className="space-y-3 p-5">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[var(--text-secondary)]">
                    {active.testName}
                    <span className="rounded-full bg-[var(--brand-light)] px-2.5 py-0.5 text-xs text-[var(--brand-text)]">{partLabel(active.part)}</span>
                  </p>
                  <h2 className="text-lg font-extrabold text-[var(--text-primary)]">{active.title}</h2>
                  {active.description && <p className="whitespace-pre-line text-sm text-[var(--text-secondary)]">{active.description}</p>}
                  <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--border)] pt-3">
                    <button type="button" aria-pressed={active.watched} onClick={() => setWatched(active, !active.watched)} className={`${quietButton} ${active.watched ? '!border-emerald-400 !text-emerald-700 dark:!text-emerald-300' : ''}`}>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {active.watched ? 'Đã xem' : 'Đánh dấu đã xem'}
                    </button>
                    <div className="flex gap-2">
                      <button type="button" disabled={position <= 0} onClick={() => setActiveId(shown[position - 1].id)} className={quietButton}>
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Trước
                      </button>
                      <button type="button" disabled={position >= shown.length - 1} onClick={() => setActiveId(shown[position + 1].id)} className={primaryButton}>
                        Tiếp theo <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <p className="p-10 text-center text-sm text-[var(--text-secondary)]">Chưa có video cho phần này.</p>
            )}
          </section>

          <aside aria-label="Danh sách video" className={`${card} min-w-0 space-y-3 p-4`}>
            <div>
              <p className="flex justify-between text-sm font-bold text-[var(--text-primary)]">
                Danh sách video <span className="text-[var(--brand-text)]">Đã xem {watchedCount}/{all.length}</span>
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${(watchedCount / all.length) * 100}%` }} />
              </div>
            </div>
            <div role="group" aria-label="Lọc theo part" className="hide-scrollbar flex gap-1.5 overflow-x-auto">
              {(['all', ...parts] as const).map((p) => (
                <button key={p} type="button" aria-pressed={part === p} onClick={() => setPart(p)} className={`min-h-8 shrink-0 rounded-full px-3 text-xs font-bold ${focusRing} ${part === p ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'}`}>
                  {p === 'all' ? 'Tất cả' : partLabel(p)}
                </button>
              ))}
            </div>
            <div className="max-h-[32rem] space-y-4 overflow-y-auto">
              {byTest(shown).map((group) => (
                <div key={group.testName}>
                  <p className="mb-1.5 flex justify-between text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    {group.testName} <span>{group.videos.filter((v) => v.watched).length}/{group.videos.length}</span>
                  </p>
                  <ul className="space-y-1.5">
                    {group.videos.map((v) => (
                      <li key={v.id} className={`flex items-center gap-1 rounded-2xl border pr-1.5 ${v.id === active?.id ? 'border-[var(--brand)] bg-[var(--brand-light)]' : 'border-[var(--border)]'}`}>
                        <button type="button" onClick={() => setActiveId(v.id)} aria-current={v.id === active?.id} className={`flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-2.5 text-left ${focusRing}`}>
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${v.watched ? 'bg-emerald-500/15 text-emerald-600' : v.id === active?.id ? 'bg-[var(--brand)] text-[var(--text-inverse)]' : 'bg-[var(--bg-muted)] text-[var(--text-muted)]'}`}>
                            {v.watched ? <Check className="h-4 w-4" aria-label="Đã xem" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-bold text-[var(--text-muted)]">{partLabel(v.part)}</span>
                            <span className="block truncate text-sm font-bold text-[var(--text-primary)]">{v.title}</span>
                          </span>
                        </button>
                        {isAdmin && (
                          <>
                            <button type="button" onClick={() => setEditing(v)} aria-label={`Sửa ${v.title}`} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--brand-text)] ${focusRing}`}>
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => setDeleting(v)} aria-label={`Xóa ${v.title}`} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-rose-600 ${focusRing}`}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {editing && (
        <VideoFormModal
          video={editing === 'new' ? null : editing}
          defaultTestName={active?.testName ?? ''}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            setPart('all');
            setActiveId(saved.id);
            load();
          }}
        />
      )}

      <AlertDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Xóa video?"
        description={deleting ? <span>Video &quot;{deleting.title}&quot; sẽ bị gỡ khỏi khóa học.</span> : null}
        cancelText="Hủy"
        confirmText="Xóa"
        isProcessing={busyDelete}
      />
    </div>
  );
}
