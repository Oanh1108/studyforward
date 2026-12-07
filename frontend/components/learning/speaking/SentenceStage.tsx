"use client";

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Keyboard, Lightbulb, Loader2, Mic, RotateCcw, Square, Turtle, Volume2 } from 'lucide-react';
import { speakingApi, SpeakingPromptData, SpeakingSessionData } from '@/lib/speakingApi';
import { errorMessage } from '@/lib/errors';
import { LANGUAGE_LABEL, opening, scoreReading, scoreTone, splitBold } from '@/lib/speaking/practice';
import { speakText } from '../speechHelper';
import { useSpeechCapture } from '../useSpeechCapture';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-sm';
const ghost = 'inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)] hover:border-indigo-400';
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white hover:bg-indigo-700 disabled:opacity-50';

interface Result {
  score: number;
  feedback: string;
  /** true when the device scored it because the AI could not */
  local: boolean;
}

/**
 * One sentence of a speaking session: record (or type), grade, then move on. The parent remounts it for every sentence
 * and every retry, so no state or microphone stream can leak from one attempt into the next.
 */
export function SentenceStage({
  session,
  prompt,
  isLast,
  onRetry,
  onNext,
}: {
  session: SpeakingSessionData;
  prompt: SpeakingPromptData;
  isLast: boolean;
  onRetry: () => void;
  onNext: () => void;
}) {
  const isRead = session.mode === 'read';
  const speech = useSpeechCapture(prompt.language, true);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [grading, setGrading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const answer = (typing ? typed : speech.finalTranscript ?? '').trim();
  const busy = speech.isTranscribing || grading;

  const listen = async (rate: number) => {
    const res = await speakText(prompt.sentence, prompt.language, rate);
    setVoiceNote(res.success ? null : res.message ?? 'Thiết bị này không phát được giọng đọc.');
  };

  const grade = async () => {
    if (!answer) return;
    setGrading(true);
    setGradeError(null);
    let graded: Result;
    try {
      const ai = await speakingApi.evaluateTranscript({
        transcript: answer,
        targetSentence: prompt.sentence,
        targetLanguage: prompt.language,
        meaningVi: prompt.meaningVi,
        mode: session.mode,
      });
      graded = { score: ai.score, feedback: ai.feedback, local: false };
    } catch (err) {
      // Reading aloud can be checked word by word without the AI; a free translation cannot.
      if (!isRead || prompt.language !== 'en') {
        setGradeError(errorMessage(err, 'AI chưa chấm được câu này.'));
        setGrading(false);
        return;
      }
      graded = { ...scoreReading(prompt.sentence, answer), local: true };
    }
    setResult(graded);
    setGrading(false);
    try {
      await speakingApi.recordHistory({
        sessionId: session.id,
        promptId: prompt.id,
        sentence: answer,
        score: graded.score,
        fluency: null,
        pronunciation: null,
        feedback: graded.feedback,
        language: prompt.language,
      });
    } catch {
      // the grade is still valid, so keep showing it
      setSaveError(true);
    }
  };

  useEffect(() => {
    if (result) nextRef.current?.focus();
  }, [result]);

  // Space starts and stops the recording when nothing else is focused.
  const { toggle } = speech;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.target !== document.body || typing || result || busy) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, typing, result, busy]);

  const reference = (
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-900 dark:bg-indigo-950/40">
      <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Câu tham khảo</p>
      <p className="mt-2 text-xl font-bold text-[var(--text-primary)]">{prompt.sentence}</p>
      {prompt.ipa && <p className="mt-1 text-sm text-[var(--text-secondary)]">{prompt.ipa}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => listen(0.95)} className={ghost}><Volume2 className="h-4 w-4" aria-hidden /> Nghe</button>
        <button type="button" onClick={() => listen(0.7)} className={ghost}><Turtle className="h-4 w-4" aria-hidden /> Nghe chậm</button>
      </div>
    </div>
  );

  if (result) {
    const tone = scoreTone(result.score);
    return (
      <div className={`${card} space-y-5 p-5 md:p-8`}>
        <div className="flex items-center gap-5 border-b border-[var(--border)] pb-5" aria-live="polite">
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(${tone.ring} ${result.score * 3.6}deg, var(--bg-subtle) 0)` }}>
            <div className="flex h-[78px] w-[78px] flex-col items-center justify-center rounded-full bg-[var(--bg-card)]">
              <span className={`text-2xl font-black ${tone.text}`}>{result.score}</span>
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">/ 100</span>
            </div>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Kết quả <span className={`ml-2 rounded-lg px-2 py-0.5 text-xs ${tone.soft} ${tone.text}`}>{tone.label}</span>
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{isRead ? prompt.meaningVi : `Câu gốc: “${prompt.meaningVi}”`}</p>
            {result.local && <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-400">AI đang không chấm được, điểm này tính theo số từ máy nghe khớp.</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Bạn đã {typing ? 'gõ' : 'nói'}</p>
          <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">{answer}</p>
          {speech.recordingUrl && !typing && <audio controls src={speech.recordingUrl} className="mt-3 w-full" aria-label="Nghe lại giọng của bạn" />}
        </div>

        <div className="rounded-2xl border border-[var(--border)] p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Nhận xét</p>
          <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[var(--text-primary)]">
            {splitBold(result.feedback).map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
          </p>
        </div>

        {reference}
        {voiceNote && <p role="status" className="text-sm text-amber-700 dark:text-amber-400">{voiceNote}</p>}
        {saveError && <p role="status" className="text-sm text-amber-700 dark:text-amber-400">Chưa lưu được kết quả này vào lịch sử.</p>}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onRetry} className={ghost}><RotateCcw className="h-4 w-4" aria-hidden /> Thử lại</button>
          <button type="button" ref={nextRef} onClick={onNext} className={primary}>
            {isLast ? 'Xem tổng kết' : 'Câu tiếp theo'} <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    );
  }

  const status = speech.isRecording
    ? 'Đang ghi âm... bấm lần nữa để dừng'
    : speech.isTranscribing
      ? speech.modelStatus === 'loading'
        ? `Đang tải mô hình nhận diện (chỉ lần đầu, ${Math.round(speech.modelProgress)}%)...`
        : 'Đang nhận diện giọng nói...'
      : grading
        ? 'Đang chấm...'
        : answer
          ? 'Kiểm tra lại rồi bấm Chấm điểm'
          : 'Bấm micro (hoặc phím cách) rồi nói';

  return (
    <div className={`${card} p-6 text-center md:p-10`}>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
          {isRead ? 'Đọc to câu sau' : `Nói câu này bằng tiếng ${LANGUAGE_LABEL[prompt.language] ?? 'nước ngoài'}`}
        </span>
      </div>

      <h1 className="mx-auto mt-6 max-w-2xl text-2xl font-black leading-snug tracking-tight text-[var(--text-primary)] md:text-4xl">
        {isRead ? prompt.sentence : `“${prompt.meaningVi}”`}
      </h1>
      {isRead && (
        <>
          {prompt.ipa && <p className="mt-2.5 text-sm font-medium text-[var(--text-secondary)]">{prompt.ipa}</p>}
          <p className="mt-2 text-base text-[var(--text-secondary)]">{prompt.meaningVi}</p>
        </>
      )}

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {isRead && (
          <>
            <button type="button" onClick={() => listen(0.95)} className={ghost}><Volume2 className="h-4 w-4" aria-hidden /> Nghe mẫu</button>
            <button type="button" onClick={() => listen(0.7)} className={ghost}><Turtle className="h-4 w-4" aria-hidden /> Nghe chậm</button>
          </>
        )}
        <button
          type="button"
          aria-expanded={showHint}
          onClick={() => setShowHint((v) => !v)}
          className={`${ghost} ${showHint ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200' : ''}`}
        >
          <Lightbulb className="h-4 w-4" aria-hidden /> {showHint ? 'Ẩn gợi ý' : 'Gợi ý'}
        </button>
      </div>
      {showHint && (
        <p className="mx-auto mt-3 max-w-xl rounded-2xl border border-amber-500/30 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {isRead ? prompt.hint || 'Nghe mẫu rồi đọc theo từng cụm.' : <>Câu bắt đầu bằng: <strong>{opening(prompt.sentence)}</strong></>}
        </p>
      )}
      {voiceNote && <p role="status" className="mt-2 text-sm text-amber-700 dark:text-amber-400">{voiceNote}</p>}

      {typing ? (
        <div className="mx-auto mt-8 max-w-xl text-left">
          <label htmlFor="speaking-typed" className="text-sm font-bold text-[var(--text-primary)]">Câu trả lời của bạn</label>
          <textarea id="speaking-typed" autoFocus rows={3} value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-2 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-[var(--text-primary)] focus:border-indigo-500 focus:outline-none" />
        </div>
      ) : (
        <div className="mt-8 flex flex-col items-center">
          <div className={`rounded-full p-2 transition-all ${speech.isRecording ? 'bg-rose-500/15' : 'bg-indigo-500/10'}`}>
            <button
              type="button"
              onClick={() => speech.toggle()}
              disabled={!speech.supported || busy}
              aria-label={speech.isRecording ? 'Dừng ghi âm' : answer ? 'Ghi âm lại' : 'Bắt đầu ghi âm'}
              className={`flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition-all hover:scale-[1.03] active:scale-95 disabled:opacity-50 ${speech.isRecording ? 'bg-rose-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}
              style={speech.isRecording ? { boxShadow: `0 0 0 ${6 + speech.level * 22}px rgba(225,29,72,0.18)` } : undefined}
            >
              {speech.isTranscribing ? <Loader2 className="h-9 w-9 animate-spin" aria-hidden /> : speech.isRecording ? <Square className="h-8 w-8 fill-current" aria-hidden /> : <Mic className="h-10 w-10" aria-hidden />}
            </button>
          </div>
        </div>
      )}
      <p className="mt-4 text-sm font-semibold text-[var(--text-secondary)]" aria-live="polite">{typing ? 'Gõ câu rồi bấm Chấm điểm' : status}</p>

      {!speech.supported && !typing && <p className="mt-2 text-sm text-rose-600">Trình duyệt này không ghi âm được. Hãy gõ câu trả lời.</p>}
      {speech.error && !typing && (
        <p role="alert" className="mx-auto mt-3 max-w-xl rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-700 dark:text-rose-300">
          {speech.error}
        </p>
      )}
      {speech.recordingUrl && !typing && !speech.isRecording && <audio controls src={speech.recordingUrl} className="mx-auto mt-3 w-full max-w-md" aria-label="Nghe lại giọng của bạn" />}

      {answer && !typing && !speech.isRecording && (
        <p className="mx-auto mt-4 max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-lg font-semibold text-[var(--text-primary)]">{answer}</p>
      )}

      {gradeError && (
        <div role="alert" className="mx-auto mt-5 max-w-xl space-y-3 text-left">
          <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{gradeError} Bạn có thể tự so với câu tham khảo rồi sang câu tiếp.</p>
          {reference}
        </div>
      )}

      {answer && !speech.isRecording && (
        <button type="button" onClick={grade} disabled={busy} className={`${primary} mt-5`}>
          {grading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {gradeError ? 'Thử chấm lại' : 'Chấm điểm'}
        </button>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-[var(--border)] pt-5 text-sm font-semibold">
        <button type="button" onClick={() => { setTyping((v) => !v); setGradeError(null); }} disabled={speech.isRecording} className="inline-flex items-center gap-2 text-indigo-700 hover:underline disabled:opacity-40 dark:text-indigo-300">
          <Keyboard className="h-4 w-4" aria-hidden /> {typing ? 'Quay lại dùng micro' : 'Không dùng được micro? Gõ câu trả lời'}
        </button>
        <button type="button" onClick={onNext} disabled={busy} className="inline-flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40">
          {gradeError ? (isLast ? 'Xem tổng kết' : 'Câu tiếp theo') : 'Bỏ qua câu này'} <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
