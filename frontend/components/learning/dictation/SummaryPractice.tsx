"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, FileAudio, Headphones, Loader2, Mic, MonitorPlay, Sparkles, Square, Upload, Wand2 } from 'lucide-react';
import { extractYouTubeId } from '@/lib/youtubeUtils';
import { mediaApi, type SummaryEvaluation } from '@/lib/mediaApi';
import { toLessonSegments } from '@/lib/youtubeLessonState';
import { toeicYears, TOEIC_TESTS } from '@/lib/dictation/toeic';
import { audioFor, type ToeicPart } from '@/lib/dictation/toeic/types';
import { audioUrl } from '@/lib/dictation/audioUrl';
import { currentOwner } from '@/lib/dictation/owner';
import { chunkLines, clipText, clock, countWords, itemClip, keepBest, loadScores, type Clip, type Scores } from '@/lib/listening/summary';
import { transcribeLocally } from '@/lib/localWhisper';
import { errorMessage } from '@/lib/errors';
import { Select } from '@/components/ui/Select';
import { useSpeechCapture } from '../useSpeechCapture';
import { focusRing, primaryButton, quietButton } from './PracticeParts';
import { AudioClipPlayer, YouTubeClipPlayer } from './summary/ClipPlayers';
import { SummaryResult } from './summary/SummaryResult';

type SourceKind = 'youtube' | 'toeic' | 'audio';
type SummaryLang = 'vi' | 'en';

const SOURCES: { id: SourceKind; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'toeic', label: 'TOEIC Part 3–4', Icon: Headphones },
  { id: 'youtube', label: 'YouTube', Icon: MonitorPlay },
  { id: 'audio', label: 'File audio', Icon: FileAudio },
];
/** Only conversations and talks can be summarized. */
const TOEIC = toeicYears(TOEIC_TESTS.filter((t) => t.items.some((i) => i.part >= 3)));
/** Writing out a longer file in the browser takes too long to wait for. */
const MAX_FILE_BYTES = 25 * 1024 * 1024;

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5';
const field = 'w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none';
const segmented = 'inline-flex flex-wrap rounded-full bg-[var(--bg-subtle)] p-1';
const segment = (on: boolean) => `min-h-8 rounded-full px-3 text-xs font-bold cursor-pointer ${focusRing} ${on ? 'bg-[var(--brand)] text-white' : 'text-[var(--text-secondary)]'}`;

export function SummaryPractice() {
  const [source, setSource] = useState<SourceKind>('toeic');

  // ---- TOEIC ----
  const [year, setYear] = useState(() => TOEIC[0]?.year ?? 0);
  const [testNumber, setTestNumber] = useState(() => TOEIC[0]?.tests[0]?.test ?? 0);
  const [part, setPart] = useState<ToeicPart>(3);
  const [itemIndex, setItemIndex] = useState(0);
  const tests = TOEIC.find((y) => y.year === year)?.tests ?? [];
  const test = tests.find((t) => t.test === testNumber) ?? tests[0];
  const items = useMemo(() => (test?.items ?? []).filter((i) => i.part === part), [test, part]);
  const item = items[Math.min(itemIndex, items.length - 1)];
  const toeicClip = useMemo(() => (item ? itemClip(item.segments) : null), [item]);

  // ---- YouTube ----
  const [link, setLink] = useState('');
  const [videoId, setVideoId] = useState<string | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [clipIndex, setClipIndex] = useState(0);
  const [pasted, setPasted] = useState('');
  const [loading, setLoading] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const request = useRef(0);
  const videoClip = clips[clipIndex];

  // ---- File ----
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [fileText, setFileText] = useState('');
  const [writingOut, setWritingOut] = useState(false);
  const fileRequest = useRef(0);
  useEffect(
    () => () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    },
    [fileUrl],
  );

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
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, SummaryEvaluation>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [grading, setGrading] = useState<string | null>(null);
  const [language, setLanguage] = useState<SummaryLang>('vi');
  const [scores, setScores] = useState<Scores>({});
  const draft = drafts[lesson] ?? '';
  const result = results[lesson];
  const words = countWords(draft);
  const missing = !original.trim() ? 'Chưa có nội dung gốc của đoạn nghe.' : words < 5 ? 'Viết hoặc nói ít nhất 5 từ.' : null;

  useEffect(() => {
    setScores(loadScores(window.localStorage, currentOwner(window.localStorage, window.sessionStorage)));
  }, []);

  const mic = useSpeechCapture(language);
  const spokenFor = useRef(lesson);
  useEffect(() => {
    const said = mic.finalTranscript;
    if (!said) return;
    const key = spokenFor.current;
    setDrafts((d) => ({ ...d, [key]: d[key]?.trim() ? `${d[key].trim()} ${said}` : said }));
  }, [mic.finalTranscript]);

  const loadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(link.trim());
    if (!id) return setSourceError('Link YouTube chưa đúng.');
    const mine = ++request.current;
    setVideoId(id);
    setClips([]);
    setClipIndex(0);
    setPasted('');
    setSourceError(null);
    setLoading(true);
    try {
      const res = await mediaApi.fetchTranscript(id);
      if (mine !== request.current) return;
      const lines = toLessonSegments(res.segments).map((s) => ({ start: s.startTime, end: s.endTime, text: s.text }));
      if (!lines.length) setSourceError('Video không có phụ đề. Dán nội dung vào ô bên dưới.');
      setClips(chunkLines(lines));
    } catch (err) {
      if (mine === request.current) setSourceError(`${errorMessage(err, 'Không lấy được phụ đề.')} Bạn có thể dán nội dung bên dưới.`);
    } finally {
      if (mine === request.current) setLoading(false);
    }
  };

  const chooseFile = (picked: File | undefined) => {
    if (!picked) return;
    fileRequest.current++;
    setFile(picked);
    setFileUrl(URL.createObjectURL(picked));
    setFileText('');
    setWritingOut(false);
    setSourceError(null);
  };

  const writeOut = async () => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return setSourceError('File lớn quá để chép lời tự động (tối đa 25 MB). Hãy dán nội dung bên dưới.');
    const mine = ++fileRequest.current;
    setWritingOut(true);
    setSourceError(null);
    try {
      const { text } = await transcribeLocally(file, 'en');
      if (mine !== fileRequest.current) return;
      if (text) setFileText(text);
      else setSourceError('Không nghe ra lời trong file này.');
    } catch (err) {
      if (mine === fileRequest.current) setSourceError(errorMessage(err, 'Không chép lời được file này.'));
    } finally {
      if (mine === fileRequest.current) setWritingOut(false);
    }
  };

  const grade = async () => {
    const key = lesson;
    setGrading(key);
    setErrors((all) => ({ ...all, [key]: '' }));
    try {
      const marked = await mediaApi.evaluateSummary({ transcript: original, summary: draft, language, title });
      setResults((all) => ({ ...all, [key]: marked }));
      setScores(keepBest(window.localStorage, currentOwner(window.localStorage, window.sessionStorage), key, marked.score));
    } catch (err) {
      setErrors((all) => ({ ...all, [key]: errorMessage(err, 'Chưa chấm được, hãy thử lại.') }));
    } finally {
      setGrading(null);
    }
  };

  const retry = () => {
    const without = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== lesson)) as Record<string, T>;
    setResults(without);
    setDrafts(without);
  };
  const next =
    source === 'toeic' && itemIndex < items.length - 1
      ? () => setItemIndex(itemIndex + 1)
      : source === 'youtube' && clipIndex < clips.length - 1
        ? () => setClipIndex(clipIndex + 1)
        : undefined;

  const chip = (key: string, selected: boolean, label: string, choose: () => void) => (
    <button key={key} type="button" aria-pressed={selected} onClick={choose} className={`flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold tabular-nums cursor-pointer ${focusRing} ${selected ? 'border-[var(--brand)] bg-[var(--brand)] text-white' : 'border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--brand)]'}`}>
      {label}
      {scores[key] !== undefined && (
        <span className={`rounded px-1 text-[10px] ${selected ? 'bg-white/25' : scores[key] >= 80 ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>{scores[key]}%</span>
      )}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <section aria-labelledby="listen-title" className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="listen-title" className="text-base font-extrabold text-[var(--text-primary)]">1. Nghe</h2>
            <div role="group" aria-label="Nguồn bài nghe" className={segmented}>
              {SOURCES.map(({ id, label, Icon }) => (
                <button key={id} type="button" aria-pressed={source === id} onClick={() => { setSource(id); setSourceError(null); }} className={`inline-flex items-center gap-1.5 ${segment(source === id)}`}>
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
          </div>

          {source === 'toeic' && test && item && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={year} onChange={(v) => { setYear(Number(v)); setTestNumber(0); setItemIndex(0); }} options={TOEIC.map((y) => ({ value: y.year, label: `ETS ${y.year}` }))} ariaLabel="Năm" variant="filter" className="w-36" />
                <Select value={test.test} onChange={(v) => { setTestNumber(Number(v)); setItemIndex(0); }} options={tests.map((t) => ({ value: t.test, label: `Test ${t.test}` }))} ariaLabel="Test" variant="filter" className="w-32" />
                <div role="group" aria-label="Part" className={segmented}>
                  {([3, 4] as ToeicPart[]).map((p) => (
                    <button key={p} type="button" aria-pressed={part === p} onClick={() => { setPart(p); setItemIndex(0); }} className={segment(part === p)}>Part {p}</button>
                  ))}
                </div>
              </div>
              <div role="group" aria-label="Chọn đoạn" className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {items.map((i, n) => chip(`toeic:${test.id}:${i.id}`, i.id === item.id, i.label.replace(/^Câu\s*/, ''), () => setItemIndex(n)))}
              </div>
              {toeicClip ? (
                <AudioClipPlayer key={`${test.id}:${item.id}`} src={audioUrl(audioFor(test, part))} start={toeicClip.start} end={toeicClip.end} onError={() => setSourceError('Không tải được file nghe.')} />
              ) : (
                <p className="text-sm text-[var(--text-muted)]">Đoạn này chưa có mốc thời gian.</p>
              )}
            </>
          )}

          {source === 'youtube' && (
            <>
              <form onSubmit={loadVideo} className="flex gap-2">
                <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Dán link YouTube" aria-label="Link YouTube" className={field} />
                <button type="submit" disabled={loading || !link.trim()} className={`${primaryButton} !min-h-10 shrink-0`}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Tải
                </button>
              </form>
              {videoId ? (
                <>
                  <YouTubeClipPlayer key={videoId} videoId={videoId} start={videoClip?.start ?? 0} end={videoClip?.end} onError={() => setSourceError('Video này không phát được ở trang khác.')} />
                  {clips.length > 1 && (
                    <div role="group" aria-label="Chọn đoạn" className="grid max-h-24 grid-cols-3 gap-1.5 overflow-y-auto sm:grid-cols-4">
                      {clips.map((c, n) => chip(`yt:${videoId}:${Math.floor(c.start)}`, n === clipIndex, `${clock(c.start)}–${clock(c.end)}`, () => setClipIndex(n)))}
                    </div>
                  )}
                  {!loading && clips.length === 0 && (
                    <textarea rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Dán nội dung tiếng Anh của video để chấm" aria-label="Nội dung gốc của video" className={field} />
                  )}
                </>
              ) : (
                <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--text-muted)]">Video dài sẽ được chia thành các đoạn khoảng 2 phút.</p>
              )}
            </>
          )}

          {source === 'audio' && (
            <>
              <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-[var(--border)] p-5 text-center hover:border-[var(--brand)]">
                <Upload className="h-6 w-6 text-[var(--brand-text)]" aria-hidden="true" />
                <span className="text-sm font-bold text-[var(--text-primary)]">{file ? file.name : 'Chọn file MP3, WAV hoặc M4A'}</span>
                <span className="text-xs text-[var(--text-muted)]">File ở lại trên máy bạn</span>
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
                    <span className="text-xs text-[var(--text-muted)]">{fileText ? `Đã có nội dung gốc (${countWords(fileText)} từ)` : 'Lần đầu phải tải mô hình, hơi lâu'}</span>
                  </div>
                  <details className="text-sm">
                    <summary className="cursor-pointer font-bold text-[var(--text-secondary)]">Dán hoặc sửa nội dung gốc (sẽ thấy đáp án)</summary>
                    <textarea rows={4} value={fileText} onChange={(e) => setFileText(e.target.value)} aria-label="Nội dung gốc của file" className={`${field} mt-2`} />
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

        <section aria-labelledby="summary-title" className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="summary-title" className="text-base font-extrabold text-[var(--text-primary)]">2. Tóm tắt</h2>
            <div role="group" aria-label="Ngôn ngữ tóm tắt" className={segmented}>
              {([['vi', 'Tiếng Việt'], ['en', 'English']] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={language === id} disabled={mic.isRecording || mic.isTranscribing} onClick={() => setLanguage(id)} className={segment(language === id)}>{label}</button>
              ))}
            </div>
          </div>

          <textarea
            rows={7}
            value={draft}
            maxLength={4000}
            onChange={(e) => setDrafts((d) => ({ ...d, [lesson]: e.target.value }))}
            placeholder={language === 'vi' ? 'Ai nói với ai? Chuyện gì? Sẽ làm gì tiếp?' : 'Who is speaking? What happened? What comes next?'}
            aria-label="Bản tóm tắt của bạn"
            className={`${field} text-base leading-7`}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {mic.supported && (
                <button
                  type="button"
                  disabled={mic.isTranscribing}
                  onClick={() => {
                    if (!mic.isRecording) spokenFor.current = lesson;
                    mic.toggle();
                  }}
                  className={`${quietButton} !min-h-10 ${mic.isRecording ? '!border-rose-600 !bg-rose-600 !text-white' : ''}`}
                >
                  {mic.isTranscribing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : mic.isRecording ? <Square className="h-4 w-4 fill-current" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
                  {mic.isTranscribing ? (mic.modelStatus === 'loading' ? `Đang tải mô hình ${Math.round(mic.modelProgress)}%` : 'Đang chép lời...') : mic.isRecording ? 'Dừng' : 'Nói'}
                </button>
              )}
              <span className="text-xs tabular-nums text-[var(--text-muted)]">{words} từ</span>
            </div>
            <button type="button" onClick={grade} disabled={grading !== null || !!missing} className={`${primaryButton} !min-h-10`}>
              {grading === lesson ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
              Chấm % hiểu bài
            </button>
          </div>
          {missing && <p className="text-right text-xs text-[var(--text-muted)]">{missing}</p>}
          {(errors[lesson] || mic.error) && (
            <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{errors[lesson] || mic.error}</p>
          )}
        </section>
      </div>

      {result && <SummaryResult result={result} original={original} onRetry={retry} onNext={next} />}
    </div>
  );
}
