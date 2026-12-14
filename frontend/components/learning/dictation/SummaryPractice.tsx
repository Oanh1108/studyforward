"use client";

import { SCAFFOLD, addScaffold, hasScaffold, withoutScaffold } from '@/lib/dictation/summaryScaffold';
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AlertCircle, ArrowRight, Check, ChevronDown, FileAudio, Headphones, Loader2, Mic, MonitorPlay, Plus, Sparkles, Square, Upload, Wand2 } from 'lucide-react';
import { extractYouTubeId } from '@/lib/youtubeUtils';
import { mediaApi } from '@/lib/mediaApi';
import { toLessonSegments } from '@/lib/youtubeLessonState';
import { toeicYears, TOEIC_TESTS } from '@/lib/dictation/toeic';
import { audioFor } from '@/lib/dictation/toeic/types';
import { audioUrl } from '@/lib/dictation/audioUrl';
import { currentOwner } from '@/lib/dictation/owner';
import { PASS_SCORE } from '@/lib/dictation/progress';
import { chunkLines, clipText, clock, countWords, itemClip, keepBest, loadScores, type Scores } from '@/lib/listening/summary';
import { EMPTY_SUMMARY, memoryStore, summaryStore, type SavedSummary, type Store } from '@/lib/listening/summaryStore';
import { transcribeLocally } from '@/lib/localWhisper';
import { errorMessage } from '@/lib/errors';
import { Select } from '@/components/ui/Select';
import { useSpeechCapture } from '../useSpeechCapture';
import { useStudyClock } from '../useStudyClock';
import { focusRing, primaryButton, quietButton } from './PracticeParts';
import { SentenceNote } from './SentenceNote';
import { AudioClipPlayer, YouTubeClipPlayer, type ClipHandle } from './summary/ClipPlayers';
import { OriginalScript, SummaryResult } from './summary/SummaryResult';
import { ScriptWords } from './summary/ScriptWords';

type SourceKind = SavedSummary['source'];

const SOURCES: { id: SourceKind; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'toeic', label: 'TOEIC', Icon: Headphones },
  { id: 'youtube', label: 'YouTube', Icon: MonitorPlay },
  { id: 'audio', label: 'File audio', Icon: FileAudio },
];
/** Only conversations and talks can be summarized. */
const TOEIC = toeicYears(TOEIC_TESTS.filter((t) => t.items.some((i) => i.part >= 3)));
/** Writing out a longer file in the browser takes too long to wait for. */
const MAX_FILE_BYTES = 25 * 1024 * 1024;

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5';
const field = 'w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none';
const segmented = 'inline-flex h-9 shrink-0 items-center rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5';
const segment = (on: boolean) => `inline-flex h-full items-center justify-center rounded-full px-3 text-xs font-bold whitespace-nowrap cursor-pointer ${focusRing} ${on ? 'bg-[var(--brand-light)] text-[var(--brand-text)] ring-1 ring-[var(--brand)]/40' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`;
const toolbarSelect = 'w-fit shrink-0 [&>button]:h-9 [&>button]:min-h-0 [&>button]:rounded-full [&>button]:border-[var(--border)] [&>button]:bg-[var(--bg-subtle)] [&>button]:px-3 [&>button]:gap-1.5 [&>button]:text-xs [&>button_svg]:h-3.5 [&>button_svg]:w-3.5';
const toolbarSegmented = segmented;
const toolbarSegment = (on: boolean) => `inline-flex h-full items-center justify-center rounded-full px-2.5 text-xs font-bold whitespace-nowrap cursor-pointer ${focusRing} ${on ? 'bg-[var(--brand-light)] text-[var(--brand-text)] ring-1 ring-[var(--brand)]/40' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`;
const gradeButton = `inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-white shadow-[0_8px_20px_-8px_var(--brand)] hover:brightness-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${focusRing}`;

const owner = () => currentOwner(window.localStorage, window.sessionStorage);

/** Not worth keeping over a reload, or impossible to: but it must outlive a switch of tabs. */
interface Live {
  file: File | null;
  fileText: string;
  writingOut: boolean;
  loadingVideo: boolean;
  /** Lessons being graded: waiting for one does not lock the others. */
  grading: string[];
  errors: Record<string, string>;
}
const NOTHING_RUNNING: Live = { file: null, fileText: '', writingOut: false, loadingVideo: false, grading: [], errors: {} };

const saved = summaryStore(() => window.sessionStorage);
const live = memoryStore<Live>(NOTHING_RUNNING, owner);
// only the latest video or file asked for may answer
let videoRequest = 0;
let fileRequest = 0;

function useStore<T>(store: Store<T>, empty: T) {
  return useSyncExternalStore(store.subscribe, store.get, () => empty);
}

const keep = (change: Partial<SavedSummary>) => saved.set(() => change);
const run = (change: Partial<Live>) => live.set(() => change);
const setDraft = (lesson: string, text: (before: string) => string) =>
  saved.set((now) => ({ drafts: { ...now.drafts, [lesson]: text(now.drafts[lesson] ?? '') } }));

export function SummaryPractice() {
  // listening and summarizing counts toward the daily goal, the streak and XP like other practice
  useStudyClock(true);
  const { source, year: chosenYear, testNumber, part, itemIndex, link, videoId, clips, clipIndex, pasted, language, drafts, results } = useStore(saved, EMPTY_SUMMARY);
  const { file, fileText, writingOut, loadingVideo: loading, grading, errors } = useStore(live, NOTHING_RUNNING);

  // ---- TOEIC ----
  const yearGroup = TOEIC.find((y) => y.year === chosenYear) ?? TOEIC[0];
  const year = yearGroup?.year ?? 0;
  const tests = yearGroup?.tests ?? [];
  const test = tests.find((t) => t.test === testNumber) ?? tests[0];
  const items = useMemo(() => (test?.items ?? []).filter((i) => i.part === part), [test, part]);
  const item = items[Math.min(itemIndex, items.length - 1)];
  const toeicClip = useMemo(() => (item ? itemClip(item.segments) : null), [item]);

  // ---- YouTube ----
  const [sourceError, setSourceError] = useState<string | null>(null);
  const videoClip = clips[clipIndex];

  // ---- File ----
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setFileUrl(null);
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // ---- What is being summarized now ----
  const lesson =
    source === 'toeic'
      ? `toeic:${test?.id}:${item?.id}`
      : source === 'youtube'
        ? `yt:${videoId ?? ''}:${Math.floor(videoClip?.start ?? 0)}`
        : `file:${file?.name ?? ''}:${file?.size ?? 0}`;
  const original =
    source === 'toeic' ? (toeicClip ? clipText(toeicClip) : '') : source === 'youtube' ? (videoClip ? clipText(videoClip) : videoId ? pasted : '') : file ? fileText : '';
  const title = source === 'toeic' ? `${test?.title} · ${item?.label}` : source === 'youtube' ? `YouTube ${videoId}` : (file?.name ?? '');

  // drafts and results belong to their lesson, so switching never shows one stretch's mark on another
  const [scores, setScores] = useState<Scores>({});
  const draft = drafts[lesson] ?? '';
  const result = results[lesson];
  const [rightView, setRightView] = useState<'result' | 'draft'>('result');
  // after marking, an empty note steps aside until it is asked for
  const [openNote, setOpenNote] = useState<string | null>(null);
  const foldNote = !!result && openNote !== lesson;
  const topRef = useRef<HTMLDivElement>(null);
  // the lesson whose script and words were opened: loaded then, and kept while folded again
  const [studied, setStudied] = useState<string | null>(null);
  // the sentence of the script being replayed, through the player in step 1
  const playerRef = useRef<ClipHandle>(null);
  const [playingLine, setPlayingLine] = useState<number | null>(null);
  useEffect(() => {
    setRightView('result');
    setPlayingLine(null);
  }, [lesson]);
  // the starters the learner tapped are not their words, so they do not count towards the minimum
  const words = countWords(withoutScaffold(draft));
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const missing = !original.trim() ? 'Chưa có nội dung gốc của đoạn nghe.' : words < 5 ? 'Viết hoặc nói ít nhất 5 từ.' : null;

  // read again when a mark arrives, also one asked for before leaving this tab
  useEffect(() => {
    setScores(loadScores(window.localStorage, owner()));
  }, [results]);

  const mic = useSpeechCapture(language);
  const spokenFor = useRef(lesson);
  useEffect(() => {
    const said = mic.finalTranscript;
    if (!said) return;
    const key = spokenFor.current;
    setDraft(key, (before) => (before.trim() ? `${before.trim()} ${said}` : said));
  }, [mic.finalTranscript]);

  const loadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(link.trim());
    if (!id) return setSourceError('Link YouTube chưa đúng.');
    const mine = ++videoRequest;
    const who = owner();
    const current = () => mine === videoRequest && who === owner();
    keep({ videoId: id, clips: [], clipIndex: 0, pasted: '' });
    setSourceError(null);
    run({ loadingVideo: true });
    try {
      const res = await mediaApi.fetchTranscript(id);
      if (!current()) return;
      const lines = toLessonSegments(res.segments).map((s) => ({ start: s.startTime, end: s.endTime, text: s.text }));
      if (!lines.length) setSourceError('Video không có phụ đề. Dán nội dung vào ô bên dưới.');
      keep({ clips: chunkLines(lines) });
    } catch (err) {
      if (current()) setSourceError(`${errorMessage(err, 'Không lấy được phụ đề.')} Bạn có thể dán nội dung bên dưới.`);
    } finally {
      if (current()) run({ loadingVideo: false });
    }
  };

  const chooseFile = (picked: File | undefined) => {
    if (!picked) return;
    fileRequest++;
    run({ file: picked, fileText: '', writingOut: false });
    setSourceError(null);
  };

  const writeOut = async () => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return setSourceError('File lớn quá để chép lời tự động (tối đa 25 MB). Hãy dán nội dung bên dưới.');
    const mine = ++fileRequest;
    const who = owner();
    const current = () => mine === fileRequest && who === owner();
    run({ writingOut: true });
    setSourceError(null);
    try {
      const { text } = await transcribeLocally(file, 'en');
      if (!current()) return;
      if (text) run({ fileText: text });
      else setSourceError('Không nghe ra lời trong file này.');
    } catch (err) {
      if (current()) setSourceError(errorMessage(err, 'Không chép lời được file này.'));
    } finally {
      if (current()) run({ writingOut: false });
    }
  };

  const grade = async () => {
    const key = lesson;
    const who = owner();
    live.set((now) => ({ grading: [...now.grading, key], errors: { ...now.errors, [key]: '' } }));
    try {
      const marked = await mediaApi.evaluateSummary({ transcript: original, summary: draft, language, title });
      // someone else signed in while waiting: the mark is not theirs
      if (who !== owner()) return;
      keepBest(window.localStorage, who, key, marked.score);
      saved.set((now) => ({ results: { ...now.results, [key]: marked } }));
    } catch (err) {
      if (who === owner()) live.set((now) => ({ errors: { ...now.errors, [key]: errorMessage(err, 'Chưa chấm được, hãy thử lại.') } }));
    } finally {
      if (who === owner()) live.set((now) => ({ grading: now.grading.filter((k) => k !== key) }));
    }
  };

  // pasted text and uploaded files have no timings, so their lines cannot be replayed
  const timed = source === 'toeic' ? toeicClip?.lines : source === 'youtube' ? videoClip?.lines : undefined;
  const playLine =
    timed && timed.length === original.split('\n').length
      ? (i: number) => {
          if (playingLine === i) return playerRef.current?.pause();
          setPlayingLine(i);
          playerRef.current?.playLine(timed[i].start, timed[i].end);
        }
      : undefined;

  const retry = () => {
    const without = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== lesson)) as Record<string, T>;
    saved.set((now) => ({ results: without(now.results), drafts: without(now.drafts) }));
  };
  const next =
    source === 'toeic' && itemIndex < items.length - 1
      ? () => keep({ itemIndex: itemIndex + 1 })
      : source === 'youtube' && clipIndex < clips.length - 1
        ? () => keep({ clipIndex: clipIndex + 1 })
        : undefined;

  const chip = (key: string, selected: boolean, label: string, choose: () => void) => {
    const score = scores[key];
    const done = score !== undefined;
    return (
      <button
        key={key}
        type="button"
        aria-pressed={selected}
        onClick={choose}
        title={done ? `Đã chấm: ${score}%` : 'Chưa chấm tóm tắt'}
        className={`flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold tabular-nums cursor-pointer ${focusRing} ${
          selected
            ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]'
            : done
              ? score >= 80
                ? 'border-emerald-500/35 bg-emerald-500/5 text-[var(--text-primary)] hover:border-[var(--brand)]'
                : 'border-amber-500/35 bg-amber-500/5 text-[var(--text-primary)] hover:border-[var(--brand)]'
              : 'border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--brand)]'
        }`}
      >
        {!done && <span className={`h-2 w-2 shrink-0 rounded-full border ${selected ? 'border-white/70' : 'border-[var(--text-muted)]/60'}`} aria-hidden="true" />}
        <span>{label}</span>
        {done && (
          <span
            className={`inline-flex items-center gap-0.5 rounded px-1 text-[10px] ${
              selected
                ? 'bg-white/25 text-white'
                : score >= 80
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            {score >= 80 && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
            {score}%
          </span>
        )}
      </button>
    );
  };

  return (
    // room under the last rows, so the floating chat button does not sit on them
    <div ref={topRef} className={`grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:grid-rows-[auto_1fr] ${result ? 'pb-24 lg:pb-16' : ''}`}>
      {/* one column on wide screens; on phones the order is listen, write, note, then study */}
      <div className="contents lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:flex lg:flex-col lg:gap-4">
      <section aria-labelledby="listen-title" className={`${card} !p-4 order-1 space-y-3 lg:shrink-0`}>
          <h2 id="listen-title" className="text-base font-extrabold text-[var(--text-primary)]">1. Nghe</h2>

          <div className="flex flex-wrap items-center gap-1.5">
            <Select value={source} onChange={(v) => { keep({ source: v as SourceKind }); setSourceError(null); }} options={SOURCES.map(({ id, label }) => ({ value: id, label }))} ariaLabel="Nguồn bài nghe" variant="filter" className={toolbarSelect} />
            {source === 'toeic' && test && item && (
              <>
                <Select value={year} onChange={(v) => keep({ year: Number(v), testNumber: 0, itemIndex: 0 })} options={TOEIC.map((y) => ({ value: y.year, label: `ETS ${y.year}` }))} ariaLabel="Năm" variant="filter" className={toolbarSelect} />
                <Select value={test.test} onChange={(v) => keep({ year, testNumber: Number(v), itemIndex: 0 })} options={tests.map((t) => ({ value: t.test, label: `Test ${t.test}` }))} ariaLabel="Test" variant="filter" className={toolbarSelect} />
                <div role="group" aria-label="Part" className={toolbarSegmented}>
                  {([3, 4] as const).map((p) => (
                    <button key={p} type="button" aria-pressed={part === p} onClick={() => keep({ part: p, itemIndex: 0 })} className={toolbarSegment(part === p)}>Part {p}</button>
                  ))}
                </div>
                <Select
                  value={Math.max(0, items.findIndex((i) => i.id === item.id))}
                  onChange={(v) => keep({ itemIndex: Number(v) })}
                  options={items.map((i, n) => ({ value: n, label: i.label.replace(/^Câu\s*/, '') }))}
                  ariaLabel="Chọn đoạn nghe"
                  variant="filter"
                  className={toolbarSelect}
                />
              </>
            )}
          </div>

          {source === 'toeic' && test && item && (
            toeicClip ? (
              <AudioClipPlayer key={`${test.id}:${item.id}`} ref={playerRef} onStopped={() => setPlayingLine(null)} src={audioUrl(audioFor(test, part))} start={toeicClip.start} end={toeicClip.end} onError={() => setSourceError('Không tải được file nghe.')} />
            ) : (
              <p className="text-sm text-[var(--text-secondary)]">Đoạn này chưa có mốc thời gian.</p>
            )
          )}

          {source === 'youtube' && (
            <>
              <form onSubmit={loadVideo} className="flex gap-2">
                <input value={link} onChange={(e) => keep({ link: e.target.value })} placeholder="Dán link YouTube" aria-label="Link YouTube" className={field} />
                <button type="submit" disabled={loading || !link.trim()} className={`${primaryButton} !min-h-10 shrink-0`}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Tải
                </button>
              </form>
              {videoId ? (
                <>
                  <YouTubeClipPlayer key={videoId} ref={playerRef} onStopped={() => setPlayingLine(null)} videoId={videoId} start={videoClip?.start ?? 0} end={videoClip?.end} onError={() => setSourceError('Video này không phát được ở trang khác.')} />
                  {clips.length > 1 && (
                    <div role="group" aria-label="Chọn đoạn" className="grid max-h-24 grid-cols-3 gap-1.5 overflow-y-auto sm:grid-cols-4">
                      {clips.map((c, n) => chip(`yt:${videoId}:${Math.floor(c.start)}`, n === clipIndex, `${clock(c.start)}–${clock(c.end)}`, () => keep({ clipIndex: n })))}
                    </div>
                  )}
                  {!loading && clips.length === 0 && (
                    <textarea rows={3} value={pasted} onChange={(e) => keep({ pasted: e.target.value })} placeholder="Dán nội dung tiếng Anh của video để chấm" aria-label="Nội dung gốc của video" className={field} />
                  )}
                </>
              ) : (
                <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--text-secondary)]">Video dài sẽ được chia thành các đoạn khoảng 2 phút.</p>
              )}
            </>
          )}

          {source === 'audio' && (
            <>
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-[var(--border)] p-5 text-center hover:border-[var(--brand)]">
                <Upload className="h-6 w-6 text-[var(--brand-text)]" aria-hidden="true" />
                <span className="text-sm font-bold text-[var(--text-primary)]">{file ? file.name : 'Chọn file MP3, WAV hoặc M4A'}</span>
                <span className="text-xs text-[var(--text-secondary)]">File ở lại trên máy bạn</span>
                <input type="file" accept="audio/*" className="sr-only" onChange={(e) => { chooseFile(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              {fileUrl && (
                <>
                  <AudioClipPlayer key={fileUrl} src={fileUrl} onError={() => setSourceError('Trình duyệt không phát được file này.')} />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onClick={writeOut} disabled={writingOut} className={`${quietButton} !min-h-10`}>
                      {writingOut ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="h-4 w-4" aria-hidden="true" />}
                      {writingOut ? 'Đang chép lời...' : 'Chép lời tự động'}
                    </button>
                    <span className="text-xs text-[var(--text-secondary)]">{fileText ? `Đã có nội dung gốc (${countWords(fileText)} từ)` : 'Lần đầu phải tải mô hình, hơi lâu'}</span>
                  </div>
                  <details className="text-sm">
                    <summary className="cursor-pointer font-bold text-[var(--text-secondary)]">Dán hoặc sửa nội dung gốc (sẽ thấy đáp án)</summary>
                    <textarea rows={4} value={fileText} onChange={(e) => run({ fileText: e.target.value })} aria-label="Nội dung gốc của file" className={`${field} mt-2`} />
                  </details>
                </>
              )}
            </>
          )}

          {sourceError && (
            <p role="alert" className="flex gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {sourceError}
            </p>
          )}
        </section>

      <section aria-labelledby="summary-note-title" className={`${card} !p-4 group/note flex flex-col gap-3 order-4 lg:shrink-0`}>
        <div className="flex items-center justify-between gap-2">
          <h2 id="summary-note-title" className="text-base font-extrabold text-[var(--text-primary)]">Ghi chú <span className="text-sm font-medium text-[var(--text-secondary)]">· tùy chọn</span></h2>
          {foldNote && (
            <button type="button" onClick={() => setOpenNote(lesson)} className={`${quietButton} !min-h-9 !hidden group-has-[textarea:placeholder-shown]/note:!inline-flex group-has-[textarea:focus]/note:!hidden`}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Thêm ghi chú
            </button>
          )}
        </div>
        {/* one note for each stretch being summarized; it shows up on the Notes page like the others */}
        <div className={`${foldNote ? '[&:has(textarea:placeholder-shown):not(:has(textarea:focus))]:hidden ' : ''}[&_textarea]:border [&_textarea]:border-[var(--border)] [&_textarea]:bg-[var(--bg-subtle)] [&_textarea]:rounded-xl [&_textarea]:px-3.5 [&_textarea]:py-2.5 [&_textarea]:h-28 [&_textarea]:min-h-28 [&_textarea:focus]:border-[var(--brand)] [&_[role=status]]:text-[var(--text-secondary)] [&_h4>span]:text-[var(--text-secondary)] [&_section>p]:text-[var(--text-secondary)]`}>
          <SentenceNote
            key={lesson}
            target={{ type: 'lesson', id: `summary:${lesson}`.slice(0, 200), name: `Tóm tắt · ${title}`.slice(0, 200), at: 0 }}
            label="Ghi chú cho đoạn tóm tắt này"
            placeholder="Ý chính, từ mới, câu hay muốn nhớ. Ghi mỗi dòng dạng 'từ: nghĩa' để tạo file nghe lại..."
          />
        </div>
      </section>
      {/* under the note on wide screens, where the left column has room; on phones right after the mark */}
      {result?.idealSummary && (
        <section aria-labelledby="ideal-title" className={`${card} !p-4 space-y-2 order-3 lg:order-5 lg:shrink-0`}>
          <h2 id="ideal-title" className="text-base font-extrabold text-[var(--text-primary)]">Tóm tắt mẫu</h2>
          <p className="text-sm leading-6 text-[var(--text-primary)]">{result.idealSummary}</p>
        </section>
      )}
      </div>

        <section aria-labelledby="summary-title" className={`${card} order-2 flex flex-col gap-3 self-stretch lg:col-start-2 lg:row-start-1 lg:row-span-2`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="summary-title" className="text-base font-extrabold text-[var(--text-primary)]">
              {result && rightView === 'result' ? '2. Kết quả' : '2. Tóm tắt'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {result && (
                <div role="tablist" aria-label="Chế độ xem bài tóm tắt" className={segmented}>
                  <button type="button" role="tab" aria-selected={rightView === 'result'} onClick={() => setRightView('result')} className={segment(rightView === 'result')}>
                    Kết quả
                  </button>
                  <button type="button" role="tab" aria-selected={rightView === 'draft'} onClick={() => setRightView('draft')} className={segment(rightView === 'draft')}>
                    Bài của bạn
                  </button>
                </div>
              )}
              {(!result || rightView === 'draft') && (
                <div role="group" aria-label="Ngôn ngữ tóm tắt" className={segmented}>
                  {([['vi', 'Tiếng Việt'], ['en', 'English']] as const).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={language === id} disabled={mic.isRecording || mic.isTranscribing} onClick={() => keep({ language: id })} className={segment(language === id)}>{label}</button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {result && rightView === 'result' ? (
            <>
              <SummaryResult result={result} onRetry={retry} onNext={next} embedded />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Gợi ý khung tóm tắt">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">Gợi ý khung:</span>
                {SCAFFOLD[language].map((label) => {
                  const used = hasScaffold(draft, label);
                  return (
                    <button
                      key={label}
                      type="button"
                      disabled={used}
                      onClick={() => {
                        setDraft(lesson, (before) => addScaffold(before, label, 4000));
                        answerRef.current?.focus();
                      }}
                      className={`min-h-8 rounded-full border px-3 text-xs font-bold ${focusRing} ${used ? 'cursor-default border-transparent bg-[var(--brand-light)] text-[var(--brand-text)]' : 'cursor-pointer border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--brand)] hover:text-[var(--text-primary)]'}`}
                    >
                      {used ? '✓ ' : '+ '}{label}
                    </button>
                  );
                })}
              </div>
              <textarea
                ref={answerRef}
                rows={7}
                value={draft}
                maxLength={4000}
                onChange={(e) => setDraft(lesson, () => e.target.value)}
                placeholder={language === 'vi' ? 'Viết bằng lời của bạn, hoặc bấm một gợi ý khung ở trên để bắt đầu.' : 'Write it in your own words, or tap a starter above to begin.'}
                aria-label="Bản tóm tắt của bạn"
                className={`${field} min-h-44 flex-1 resize-y text-base leading-7`}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {mic.supported && (
                    <button
                      type="button"
                      disabled={mic.isTranscribing}
                      title={language === 'vi' ? 'Ghi âm bằng Tiếng Việt' : 'Ghi âm bằng English'}
                      onClick={() => {
                        if (!mic.isRecording) spokenFor.current = lesson;
                        mic.toggle();
                      }}
                      className={`${quietButton} !min-h-10 ${mic.isRecording ? '!border-rose-600 !bg-rose-600 !text-white' : ''}`}
                    >
                      {mic.isTranscribing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : mic.isRecording ? <Square className="h-4 w-4 fill-current" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
                      {mic.isTranscribing
                        ? (mic.modelStatus === 'loading' ? `Đang tải mô hình ${Math.round(mic.modelProgress)}%` : 'Đang chép lời...')
                        : mic.isRecording
                          ? `Dừng (${language === 'vi' ? 'VI' : 'EN'})`
                          : `Nói (${language === 'vi' ? 'VI' : 'EN'})`}
                    </button>
                  )}
                  {mic.isRecording && (
                    <span aria-hidden="true" className="inline-flex h-2.5 w-10 overflow-hidden rounded-full bg-rose-500/20">
                      <span className="h-full rounded-full bg-rose-600 transition-[width] duration-75" style={{ width: `${Math.min(100, Math.max(15, Math.round(mic.level * 100)))}%` }} />
                    </span>
                  )}
                  <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                    {words < 5 ? `Viết thêm ${5 - words} từ nữa để chấm bài` : `${words} từ`}
                  </span>
                </div>
                <button type="button" onClick={grade} disabled={grading.includes(lesson) || !!missing} className={gradeButton}>
                  {grading.includes(lesson) ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                  Chấm % hiểu bài
                </button>
              </div>
              {!original.trim() && (
                <p className="text-right text-xs font-medium text-amber-700 dark:text-amber-300">Chưa có nội dung gốc của đoạn nghe.</p>
              )}
              {(errors[lesson] || mic.error) && (
                <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{errors[lesson] || mic.error}</p>
              )}
            </>
          )}
        </section>

      {/* what there is to learn from the stretch, folded until it is wanted: nothing is translated or explained before */}
      {result && original.trim() && (
        <section aria-labelledby="review-title" className={`${card} !p-0 order-5 lg:col-span-2 lg:row-start-3`}>
          <details key={lesson} className="group/review" onToggle={(e) => { if (e.currentTarget.open) setStudied(lesson); }}>
            <summary className={`flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded-3xl px-5 py-3 [&::-webkit-details-marker]:hidden ${focusRing}`}>
              <h2 id="review-title" className="text-base font-extrabold text-[var(--text-primary)]">3. Học lại <span className="text-sm font-medium text-[var(--text-secondary)]">· bản dịch và từ vựng</span></h2>
              <span className={`${quietButton} !min-h-9`}>
                <span className="group-open/review:hidden">Xem</span>
                <span className="hidden group-open/review:inline">Ẩn</span>
                <ChevronDown className="h-4 w-4 transition-transform group-open/review:rotate-180" aria-hidden="true" />
              </span>
            </summary>
            {studied === lesson && (
              <div className="space-y-4 px-5 pb-5 pt-1">
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[3fr_2fr]">
                  <OriginalScript original={original} playingLine={playingLine} onPlayLine={playLine} />
                  <ScriptWords key={original} original={original} />
                </div>
                {next && (
                  <div className="flex justify-end lg:pr-12">
                    <button
                      type="button"
                      onClick={() => {
                        next();
                        topRef.current?.scrollIntoView({ block: 'start' });
                      }}
                      className={`${result.score >= PASS_SCORE ? primaryButton : quietButton} !min-h-10`}
                    >
                      Đoạn tiếp theo <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </details>
        </section>
      )}
    </div>
  );
}
