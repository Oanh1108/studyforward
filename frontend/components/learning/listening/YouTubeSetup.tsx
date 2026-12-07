"use client";

import React, { useCallback, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Headphones,
  Link2,
  Loader2,
  Mic,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { extractYouTubeId, type VideoLessonData } from '@/lib/youtubeUtils';
import type { LibraryVideo } from '@/lib/listening/library';
import { VideoLibrary } from './VideoLibrary';

export type PracticeType = 'dictation' | 'shadowing';

interface YouTubeSetupProps {
  practiceType: PracticeType;
  onPracticeTypeChange: (type: PracticeType) => void;
  videoUrl: string;
  onVideoUrlChange: (url: string) => void;
  lessonTitle: string;
  onLessonTitleChange: (title: string) => void;
  showManualInput: boolean;
  onToggleManualInput: () => void;
  rawTranscript: string;
  onRawTranscriptChange: (text: string) => void;
  isFetching: boolean;
  /** Why the automatic subtitle fetch failed, shown with what to do next. */
  fetchError?: string | null;
  onSubmit: () => void;
  /** Drops a subtitle fetch still running, so a closed form cannot open a lesson later. */
  onCancelFetch: () => void;
  /** The ready-made video being opened, and why the last one failed. */
  openingVideo: string | null;
  libraryError: string | null;
  onOpenLibraryVideo: (video: LibraryVideo) => void;
  savedLessons: VideoLessonData[];
  onSelectSaved: (lesson: VideoLessonData) => void;
  onDeleteSaved: (lesson: VideoLessonData) => void;
  /** Sentences answered in a run left unfinished, and how many the lesson has. */
  runCount: (lesson: VideoLessonData) => number;
  segmentCount: (lesson: VideoLessonData) => number;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';
const fieldClass = `w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:bg-[var(--bg-card)] focus:outline-none focus:ring-4 focus:ring-[var(--brand)]/15`;

const MODES: { id: PracticeType; title: string; hint: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dictation', title: 'Chép chính tả', hint: 'Nghe từng đoạn, gõ lại đúng từng từ', icon: Headphones },
  { id: 'shadowing', title: 'Shadowing', hint: 'Nghe một đoạn rồi đọc theo và ghi âm', icon: Mic },
];

const QUICK_TOPICS = [
  { label: 'BBC Learning English', query: 'BBC Learning English 6 Minute English subtitles' },
  { label: 'TED-Ed (B1–B2)', query: 'TED-Ed English subtitles' },
  { label: 'Daily Conversation', query: 'English conversation practice with subtitles' },
  { label: 'Podcast / Interview', query: 'English podcast interview with subtitles' },
];

/** The saved list folds to one row: how many cards fit grows with the grid (1, 2, 3, then 4 columns). */
const FOLDED_CARD = ['', 'hidden sm:block', 'hidden lg:block', 'hidden xl:block'];
/** "Show more" is only offered while the folded row hides something, by number of saved lessons. */
const MORE_BUTTON = ['hidden', 'hidden', 'sm:hidden', 'lg:hidden', 'xl:hidden'];

function VideoPreview({ videoId, title }: { videoId: string | null; title: string }) {
  if (!videoId) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs">
        <div className="flex aspect-video flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)] px-5 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-light)] text-[var(--brand-text)]">
            <PlayCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">Xem trước video tại đây</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Dán link YouTube ở bên trái để kiểm tra ảnh bìa và tạo bài luyện ngay.
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
            Tìm nhanh video có phụ đề chuẩn
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_TOPICS.map((topic) => (
              <a
                key={topic.label}
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(topic.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-light)] hover:text-[var(--brand-text)] ${focusRing}`}
              >
                {topic.label}
                <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
    );
  }
  return (
    <figure className="overflow-hidden rounded-2xl border border-[var(--brand)]/40 bg-[var(--bg-card)] shadow-xs">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`} alt="Ảnh bìa video YouTube" className="aspect-video w-full object-cover" />
      <figcaption className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[var(--text-primary)]">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
        <span className="truncate">{title.trim() || 'Tên bài sẽ lấy theo video'}</span>
      </figcaption>
    </figure>
  );
}

export function YouTubeSetup({
  practiceType,
  onPracticeTypeChange,
  videoUrl,
  onVideoUrlChange,
  lessonTitle,
  onLessonTitleChange,
  showManualInput,
  onToggleManualInput,
  rawTranscript,
  onRawTranscriptChange,
  isFetching,
  fetchError,
  onSubmit,
  onCancelFetch,
  openingVideo,
  libraryError,
  onOpenLibraryVideo,
  savedLessons,
  onSelectSaved,
  onDeleteSaved,
  runCount,
  segmentCount,
}: YouTubeSetupProps) {
  // Deleting takes two clicks: the first one arms the button.
  const [armed, setArmed] = useState<number | null>(null);
  const videoId = extractYouTubeId(videoUrl);
  const typed = videoUrl.trim().length > 0;
  const invalid = typed && !videoId;
  const [creating, setCreating] = useState(false);
  const [showAllSaved, setShowAllSaved] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const closeForm = useCallback(() => {
    setCreating(false);
    onCancelFetch();
    openerRef.current?.focus();
  }, [onCancelFetch]);

  return (
    <div className="w-full space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs md:px-7">
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">Tạo bài luyện tập từ YouTube</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Biến bất kỳ video tiếng Anh yêu thích nào thành bài nghe chép hoặc shadowing chỉ trong vài giây.</p>
        </div>
        <button
          ref={openerRef}
          type="button"
          onClick={() => setCreating(true)}
          aria-haspopup="dialog"
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 text-base font-bold text-[var(--text-inverse)] transition hover:brightness-95 ${focusRing}`}
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          Tạo bài mới
        </button>
      </div>

      {/* Errors from the saved list; while the form is open it shows them itself. */}
      {fetchError && !creating && (
        <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm font-semibold text-[var(--text-primary)]">{fetchError}</p>
      )}

      {savedLessons.length > 0 && (
        <section aria-labelledby="yt-saved-title">
          <h3 id="yt-saved-title" className="mb-3 text-lg font-bold text-[var(--text-primary)]">
            Bài học đã lưu <span className="text-sm font-medium text-[var(--text-muted)]">({savedLessons.length})</span>
          </h3>
          <ul id="yt-saved-list" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {savedLessons.map((lesson, index) => {
              const running = runCount(lesson);
              const sentences = segmentCount(lesson);
              const total = lesson.scoreTotal ?? 0;
              const best = total > 0 ? Math.round(((lesson.scoreCorrect ?? 0) / total) * 100) : 0;
              const status = running > 0 ? `${running}/${sentences} đoạn đang dở` : total > 0 ? `Lần trước đúng ${lesson.scoreCorrect ?? 0}/${total} đoạn` : `${sentences} đoạn · chưa luyện`;
              const fill = running > 0 ? (running / Math.max(1, sentences)) * 100 : best;
              const confirming = armed === lesson.id;
              return (
                <li key={lesson.id} className={`${showAllSaved ? '' : (FOLDED_CARD[index] ?? 'hidden')} overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] transition-colors hover:border-[var(--brand)]`}>
                  <button type="button" onClick={() => onSelectSaved(lesson)} className={`block w-full text-left ${focusRing}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`https://img.youtube.com/vi/${lesson.youtubeVideoId}/mqdefault.jpg`} alt="" className="aspect-video w-full bg-[var(--bg-muted)] object-cover" />
                    <span className="block px-4 pt-3">
                      <span className="line-clamp-2 min-h-10 text-sm font-bold text-[var(--text-primary)]">{lesson.title}</span>
                    </span>
                  </button>
                  <div className="flex items-end gap-2 px-4 pb-3">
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
                      className={`flex h-9 shrink-0 items-center justify-center gap-1 rounded-full text-xs font-bold ${focusRing} ${confirming ? 'bg-rose-600 px-3 text-white' : 'w-9 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-rose-600'}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {confirming && 'Xóa?'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className={`mt-3 flex justify-end ${MORE_BUTTON[savedLessons.length] ?? ''}`}>
            <button type="button" aria-expanded={showAllSaved} aria-controls="yt-saved-list" onClick={() => setShowAllSaved((v) => !v)} className={`min-h-9 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 text-sm font-bold text-[var(--brand-text)] hover:border-[var(--brand)] ${focusRing}`}>
              {showAllSaved ? 'Thu gọn' : 'Xem thêm'}
            </button>
          </div>
        </section>
      )}

      <VideoLibrary practiceType={practiceType} onPracticeTypeChange={onPracticeTypeChange} opening={openingVideo} error={libraryError} onOpen={onOpenLibraryVideo} />

      <ModalDialog isOpen={creating} onClose={closeForm} maxWidth="max-w-5xl">
      <div role="dialog" aria-modal="true" aria-labelledby="yt-setup-title" className="min-h-0 overflow-y-auto p-5 md:p-7">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="yt-setup-title" className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">Tạo bài luyện tập từ YouTube</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Dán link video, chọn kiểu luyện tập rồi bấm tạo bài.</p>
        </div>
        <button type="button" onClick={closeForm} aria-label="Đóng" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focusRing}`}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (videoId && !isFetching) onSubmit();
        }}
        aria-busy={isFetching}
        className="grid gap-6 lg:grid-cols-5 lg:items-start"
      >
        <div className="space-y-6 lg:col-span-3">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-[var(--text-primary)]">Kiểu luyện tập</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {MODES.map(({ id, title, hint, icon: Icon }) => {
                const active = practiceType === id;
                return (
                  <label
                    key={id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--brand)] ${
                      active ? 'border-[var(--brand)] bg-[var(--brand-light)]' : 'border-[var(--border)] hover:border-[var(--brand)]'
                    }`}
                  >
                    <input type="radio" name="practice-type" value={id} checked={active} onChange={() => onPracticeTypeChange(id)} className="sr-only" />
                    <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${active ? 'text-[var(--brand-text)]' : 'text-[var(--text-muted)]'}`} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className={`block text-sm font-bold ${active ? 'text-[var(--brand-text)]' : 'text-[var(--text-primary)]'}`}>{title}</span>
                      <span className="block text-xs text-[var(--text-secondary)]">{hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="yt-url" className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">Link YouTube</label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
              <input
                id="yt-url"
                autoFocus
                type="url"
                inputMode="url"
                autoComplete="off"
                value={videoUrl}
                onChange={(e) => onVideoUrlChange(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                aria-invalid={invalid}
                aria-describedby={invalid ? 'yt-url-error' : undefined}
                className={`${fieldClass} pl-11 ${invalid ? 'border-rose-500' : ''}`}
              />
            </div>
            {invalid && (
              <p id="yt-url-error" role="alert" className="mt-1.5 text-sm text-rose-600 dark:text-rose-400">
                Link này chưa đúng. Hãy dán link dạng youtube.com/watch?v=... hoặc youtu.be/...
              </p>
            )}
          </div>

          <div>
            <label htmlFor="yt-title" className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">
              Tiêu đề bài học <span className="font-normal text-[var(--text-muted)]">(không bắt buộc)</span>
            </label>
            <input id="yt-title" type="text" value={lessonTitle} onChange={(e) => onLessonTitleChange(e.target.value)} placeholder="Để trống để lấy theo tên video" className={fieldClass} />
          </div>

          {fetchError && (
            <div role="alert" className="flex gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div className="min-w-0 space-y-2 text-sm text-[var(--text-primary)]">
                <p className="font-semibold">{fetchError}</p>
                <p className="text-[var(--text-secondary)]">Bạn vẫn luyện được: mở video trên YouTube, bấm <strong>... (Thêm)</strong> &gt; <strong>Hiện bản chép lời</strong>, copy toàn bộ rồi dán vào ô &ldquo;Nhập phụ đề thủ công&rdquo; bên dưới, sau đó bấm tạo bài lại.</p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-[var(--border)]">
            <button
              type="button"
              onClick={onToggleManualInput}
              aria-expanded={showManualInput}
              aria-controls="yt-manual"
              className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left ${focusRing}`}
            >
              <span>
                <span className="block text-sm font-semibold text-[var(--text-primary)]">Nhập phụ đề thủ công</span>
                <span className="block text-xs text-[var(--text-secondary)]">Dùng khi hệ thống không tự lấy được phụ đề</span>
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${showManualInput ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {showManualInput && (
              <div id="yt-manual" className="space-y-2 border-t border-[var(--border)] px-4 py-4">
                <label htmlFor="yt-transcript" className="block text-sm font-semibold text-[var(--text-primary)]">Bản chép lời kèm mốc thời gian</label>
                <textarea
                  id="yt-transcript"
                  value={rawTranscript}
                  onChange={(e) => onRawTranscriptChange(e.target.value)}
                  placeholder={'0:05\nCâu tiếng Anh thứ nhất\n0:10\nCâu thứ hai...'}
                  rows={6}
                  className={`${fieldClass} font-mono text-sm`}
                />
                <p className="text-xs text-[var(--text-muted)]">Dán nguyên bản chép lời copy từ YouTube (mỗi mốc thời gian một dòng, chữ ở dòng dưới), hoặc gõ dạng [00:05] câu thứ nhất.</p>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-0 lg:col-span-2">
          <VideoPreview videoId={videoId} title={lessonTitle} />
          <button
            type="submit"
            disabled={isFetching || !videoId}
            className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 text-base font-bold text-[var(--text-inverse)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
          >
            {isFetching ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Đang lấy phụ đề...</span>
              </>
            ) : (
              <span>{practiceType === 'shadowing' ? 'Tạo bài shadowing' : 'Tạo bài nghe chép'}</span>
            )}
          </button>
          <p className="text-center text-xs text-[var(--text-muted)]">{isFetching ? 'Việc này có thể mất vài giây.' : 'Phụ đề sẽ được lấy tự động từ video.'}</p>
        </aside>
      </form>
      </div>
      </ModalDialog>
    </div>
  );
}
