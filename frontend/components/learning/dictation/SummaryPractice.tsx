"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileAudio,
  Headphones,
  Loader2,
  Mic,
  MicOff,
  MonitorPlay,
  Sparkles,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { extractYouTubeId } from '@/lib/youtubeUtils';
import { mediaApi, type SummaryEvaluation } from '@/lib/mediaApi';
import { TOEIC_TESTS } from '@/lib/dictation/toeic';
import { audioFor, partsOf, PART_INFO, type ToeicPart } from '@/lib/dictation/toeic/types';
import { audioUrl } from '@/lib/dictation/audioUrl';
import { YouTubePlayer } from '../listening/YouTubePlayer';
import { useSpeechCapture } from '../useSpeechCapture';
import { focusRing } from './PracticeParts';

type SourceKind = 'youtube' | 'toeic' | 'audio';
type SummaryLang = 'vi' | 'en';

export function SummaryPractice() {
  const [sourceKind, setSourceKind] = useState<SourceKind>('youtube');

  // YouTube state
  const [ytInput, setYtInput] = useState('');
  const [ytVideoId, setYtVideoId] = useState<string | null>(null);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const ytRequest = useRef(0);

  // TOEIC state
  const [selectedTestId, setSelectedTestId] = useState(() => TOEIC_TESTS[0]?.id ?? '');
  const selectedTest = useMemo(
    () => TOEIC_TESTS.find((t) => t.id === selectedTestId) ?? TOEIC_TESTS[0],
    [selectedTestId],
  );
  const availableParts = useMemo(() => (selectedTest ? partsOf(selectedTest) : []), [selectedTest]);
  const [selectedPart, setSelectedPart] = useState<ToeicPart>(3);

  useEffect(() => {
    if (!availableParts.length) return;
    if (!availableParts.includes(selectedPart)) {
      const preferred = availableParts.includes(3) ? 3 : availableParts.includes(4) ? 4 : availableParts[0];
      setSelectedPart(preferred);
    }
  }, [availableParts, selectedPart]);

  // Local audio file state
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [localAudioName, setLocalAudioName] = useState('');
  const localUrlRef = useRef<string | null>(null);
  useEffect(() => {
    return () => {
      if (localUrlRef.current) URL.revokeObjectURL(localUrlRef.current);
    };
  }, []);

  // Shared transcript & title
  const [ytTranscript, setYtTranscript] = useState('');
  const [customTranscript, setCustomTranscript] = useState('');

  const toeicTranscript = useMemo(() => {
    if (!selectedTest) return '';
    return selectedTest.items
      .filter((item) => item.part === selectedPart)
      .flatMap((item) => item.segments.map((s) => s.text))
      .join(' ');
  }, [selectedTest, selectedPart]);

  const activeTranscript =
    sourceKind === 'youtube' ? ytTranscript : sourceKind === 'toeic' ? toeicTranscript : customTranscript;
  const activeTitle =
    sourceKind === 'youtube'
      ? `YouTube (${ytVideoId ?? 'Video'})`
      : sourceKind === 'toeic' && selectedTest
        ? `${selectedTest.title} · ${PART_INFO[selectedPart].title}`
        : localAudioName || 'Audio tự tải lên';

  // Summary input (Vietnamese or English, typed or spoken via mic)
  const [summaryLang, setSummaryLang] = useState<SummaryLang>('vi');
  const [summaryText, setSummaryText] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [result, setResult] = useState<SummaryEvaluation | null>(null);

  const mic = useSpeechCapture(summaryLang);
  const lastTranscriptRef = useRef<string | null>(null);
  useEffect(() => {
    if (mic.finalTranscript && mic.finalTranscript !== lastTranscriptRef.current) {
      lastTranscriptRef.current = mic.finalTranscript;
      setSummaryText((prev) => (prev.trim() ? `${prev.trim()} ${mic.finalTranscript}` : mic.finalTranscript!));
    }
  }, [mic.finalTranscript]);

  const handleLoadYoutube = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(ytInput.trim());
    if (!id) {
      setYtError('Link YouTube chưa đúng định dạng. Hãy dán link youtube.com/watch?v=... hoặc youtu.be/...');
      return;
    }
    setYtError(null);
    setYtVideoId(id);
    setYtLoading(true);
    setResult(null);
    // never grade against the previous video's captions, whether the new ones are late or missing
    setYtTranscript('');
    const request = ++ytRequest.current;
    try {
      const res = await mediaApi.fetchTranscript(id);
      if (request !== ytRequest.current) return;
      const segments: { text?: string }[] = Array.isArray(res?.segments) ? res.segments : [];
      const joined = segments.map((s) => (s.text ?? '').trim()).filter(Boolean).join(' ');
      if (!joined) {
        setYtError('Video này không có phụ đề tự động — bạn có thể dán phụ đề/nội dung vào ô bên dưới.');
      }
      setYtTranscript(joined);
    } catch (err) {
      if (request === ytRequest.current) setYtError(err instanceof Error ? err.message : 'Không tải được phụ đề tự động; bạn có thể dán thủ công bên dưới.');
    } finally {
      if (request === ytRequest.current) setYtLoading(false);
    }
  };

  const handleLocalAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localUrlRef.current) URL.revokeObjectURL(localUrlRef.current);
    const url = URL.createObjectURL(file);
    localUrlRef.current = url;
    setLocalAudioUrl(url);
    setLocalAudioName(file.name);
    setResult(null);
  };

  const handleEvaluate = async () => {
    setEvalError(null);
    setEvaluating(true);
    try {
      const res = await mediaApi.evaluateSummary({
        transcript: activeTranscript,
        summary: summaryText,
        language: summaryLang,
        title: activeTitle,
      });
      setResult(res);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Chưa chấm điểm tóm tắt được, hãy thử lại.');
    } finally {
      setEvaluating(false);
    }
  };

  const scoreTone =
    result && result.score >= 80
      ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
      : result && result.score >= 50
        ? 'text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10'
        : 'text-red-600 dark:text-red-400 border-red-500/30 bg-red-500/10';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-start">
      {/* LEFT: Media Source & Player */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[var(--text-primary)]">1. Chọn nguồn video / audio để nghe</h2>
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            {[
              { id: 'youtube' as const, label: 'YouTube', Icon: MonitorPlay },
              { id: 'toeic' as const, label: 'Audio TOEIC', Icon: Headphones },
              { id: 'audio' as const, label: 'File Audio', Icon: FileAudio },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSourceKind(id);
                  setResult(null);
                  setEvalError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  sourceKind === id
                    ? 'bg-[var(--brand)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {sourceKind === 'youtube' && (
          <div className="space-y-3">
            <form onSubmit={handleLoadYoutube} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                placeholder="Dán link video YouTube (youtube.com/watch?v=... hoặc youtu.be/...)"
                className={`min-h-10 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-base)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${focusRing}`}
              />
              <button
                type="submit"
                disabled={ytLoading}
                className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-bold text-white hover:bg-[var(--brand-hover)] disabled:opacity-60 cursor-pointer ${focusRing}`}
              >
                {ytLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MonitorPlay className="h-4 w-4" />}
                Tải video
              </button>
            </form>

            {ytError && (
              <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{ytError}</span>
              </p>
            )}

            {ytVideoId ? (
              <div className="aspect-video w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-black">
                <YouTubePlayer videoId={ytVideoId} onReady={() => {}} onError={() => setYtError('Không phát được video này trên trình duyệt.')} />
              </div>
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg-subtle)]/60 p-6 text-center">
                <MonitorPlay className="h-10 w-10 text-[var(--text-muted)]" />
                <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">Dán link YouTube để nghe và tóm tắt</p>
                <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">Hệ thống sẽ tự lấy phụ đề tiếng Anh để đối chiếu mức độ hiểu của bạn sau khi nghe xong.</p>
              </div>
            )}

            <details className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/50 px-3.5 py-2.5 text-xs">
              <summary className="cursor-pointer font-bold text-[var(--text-secondary)]">
                Nội dung / phụ đề gốc ({ytTranscript ? `${ytTranscript.split(/\s+/).length} từ` : 'chưa có — bấm để xem hoặc dán thủ công'})
              </summary>
              <textarea
                rows={4}
                value={ytTranscript}
                onChange={(e) => setYtTranscript(e.target.value)}
                placeholder="Phụ đề gốc sẽ tự động điền ở đây (hoặc bạn có thể tự dán transcript tiếng Anh)..."
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-2.5 text-xs text-[var(--text-primary)] focus:outline-none"
              />
            </details>
          </div>
        )}

        {sourceKind === 'toeic' && selectedTest && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-bold text-[var(--text-secondary)]">
                <span>Chọn đề TOEIC</span>
                <select
                  value={selectedTest.id}
                  onChange={(e) => {
                    setSelectedTestId(e.target.value);
                    setResult(null);
                  }}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-base)] px-3 text-sm font-semibold text-[var(--text-primary)]"
                >
                  {TOEIC_TESTS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.year})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs font-bold text-[var(--text-secondary)]">
                <span>Chọn phần nghe (Part)</span>
                <select
                  value={selectedPart}
                  onChange={(e) => {
                    setSelectedPart(Number(e.target.value) as ToeicPart);
                    setResult(null);
                  }}
                  className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-base)] px-3 text-sm font-semibold text-[var(--text-primary)]"
                >
                  {availableParts.map((p) => (
                    <option key={p} value={p}>
                      {PART_INFO[p].title} · {PART_INFO[p].subtitle}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]/70 p-4 space-y-2">
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                Trình phát audio: <span className="text-[var(--text-primary)]">{activeTitle}</span>
              </p>
              <audio key={`${selectedTest.id}-${selectedPart}`} controls src={audioUrl(audioFor(selectedTest, selectedPart))} className="w-full" />
              <p className="text-[11px] text-[var(--text-muted)]">
                Gợi ý: Nghe một đoạn hội thoại hoặc cả phần này, tắt nhìn transcript rồi tóm tắt lại bằng tiếng Việt hoặc tiếng Anh bên phải.
              </p>
            </div>

            <details className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/50 px-3.5 py-2.5 text-xs">
              <summary className="cursor-pointer font-bold text-[var(--text-secondary)]">
                Xem transcript chuẩn để đối chiếu sau khi tóm tắt ({toeicTranscript.split(/\s+/).filter(Boolean).length} từ)
              </summary>
              <p className="mt-2 max-h-44 overflow-y-auto whitespace-pre-line leading-relaxed text-[var(--text-secondary)]">
                {toeicTranscript}
              </p>
            </details>
          </div>
        )}

        {sourceKind === 'audio' && (
          <div className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--bg-subtle)]/50 p-5 text-center hover:border-[var(--brand)] transition-colors">
              <Upload className="h-7 w-7 text-[var(--brand-text)]" />
              <span className="mt-2 text-sm font-bold text-[var(--text-primary)]">
                {localAudioName ? `Đã chọn: ${localAudioName}` : 'Chọn file audio từ máy (MP3, WAV, M4A...)'}
              </span>
              <span className="mt-0.5 text-xs text-[var(--text-muted)]">Nghe trực tiếp trên trình duyệt rồi tóm tắt lại</span>
              <input type="file" accept="audio/*" onChange={handleLocalAudioChange} className="hidden" />
            </label>

            {localAudioUrl && <audio controls src={localAudioUrl} className="w-full" />}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)]">
                Nội dung gốc / transcript bài nghe (để AI tính % hiểu bài chính xác)
              </label>
              <textarea
                rows={5}
                value={customTranscript}
                onChange={(e) => setCustomTranscript(e.target.value)}
                placeholder="Dán nội dung bài nghe (transcript tiếng Anh hoặc tiếng Việt) để hệ thống đối chiếu phần tóm tắt của bạn..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-base)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
              />
            </div>
          </div>
        )}
      </section>

      {/* RIGHT: Write or Speak Summary + AI % Comprehension Result */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[var(--text-primary)]">2. Tóm tắt nội dung bạn hiểu được</h2>

          {/* Vietnamese / English toggle */}
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            {[
              { id: 'vi' as const, label: 'Tiếng Việt' },
              { id: 'en' as const, label: 'English' },
            ].map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSummaryLang(id)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                  summaryLang === id
                    ? 'bg-[var(--brand)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={5}
          value={summaryText}
          onChange={(e) => setSummaryText(e.target.value)}
          placeholder={
            summaryLang === 'vi'
              ? 'Viết hoặc bấm Mic bên dưới để nói tóm tắt những ý chính bạn nghe được bằng tiếng Việt...'
              : 'Write or click the Mic button below to speak your summary in English...'
          }
          className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-base)] p-3.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none"
        />

        {/* Mic + Evaluate action bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {mic.supported && (
              <button
                type="button"
                onClick={mic.toggle}
                disabled={mic.isTranscribing}
                className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  mic.isRecording
                    ? 'bg-red-600 text-white animate-pulse shadow-sm'
                    : 'border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                } ${focusRing}`}
              >
                {mic.isTranscribing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang chuyển giọng nói...</span>
                  </>
                ) : mic.isRecording ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    <span>Dừng ghi âm ({Math.round(mic.level * 100)}%)</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4 text-[var(--brand-text)]" />
                    <span>Bật Mic nói ({summaryLang === 'vi' ? 'Tiếng Việt' : 'English'})</span>
                  </>
                )}
              </button>
            )}
            {summaryText && (
              <button
                type="button"
                onClick={() => {
                  setSummaryText('');
                  setResult(null);
                }}
                className="rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Xóa
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleEvaluate}
            disabled={evaluating || !activeTranscript.trim() || summaryText.trim().length < 5}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--brand)] px-5 text-sm font-bold text-white shadow-sm hover:bg-[var(--brand-hover)] disabled:opacity-50 cursor-pointer ${focusRing}`}
          >
            {evaluating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Chấm % hiểu bài
          </button>
        </div>

        {mic.recordingUrl && (
          <div className="flex items-center gap-2 rounded-xl bg-[var(--bg-subtle)]/70 px-3 py-2 text-xs">
            <span className="font-semibold text-[var(--text-secondary)] shrink-0">Nghe lại giọng nói:</span>
            <audio controls src={mic.recordingUrl} className="h-8 w-full" />
          </div>
        )}

        {(mic.error || evalError) && (
          <p className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{evalError || mic.error}</span>
          </p>
        )}

        {/* Evaluation Result */}
        {result && (
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-base)] p-4 animate-fade-up">
            <div className="flex items-center gap-4">
              <div className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 ${scoreTone}`}>
                <span className="text-2xl font-black tabular-nums">{result.score}%</span>
                <span className="text-[10px] font-bold uppercase tracking-wider">Hiểu bài</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[var(--text-primary)]">{result.verdict}</p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#c81e2c] to-amber-400 transition-all duration-700"
                    style={{ width: `${result.score}%` }}
                  />
                </div>
              </div>
            </div>

            {result.coveredPoints.length > 0 && (
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Ý chính bạn đã nắm được
                </h3>
                <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-secondary)]">
                  {result.coveredPoints.map((pt, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-emerald-600 font-bold">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.missedPoints.length > 0 && (
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  <AlertCircle className="h-3.5 w-3.5" /> Ý còn thiếu / nên nghe kỹ thêm
                </h3>
                <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-secondary)]">
                  {result.missedPoints.map((pt, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-amber-600 font-bold">•</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.idealSummary && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-text)]">
                  Tóm tắt chuẩn tham khảo ({summaryLang === 'vi' ? 'Tiếng Việt' : 'English'})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">{result.idealSummary}</p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
