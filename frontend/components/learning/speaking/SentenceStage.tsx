"use client";

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Keyboard, Lightbulb, Loader2, Lock, Mic, Play, RotateCcw, Square, Turtle, Volume2 } from 'lucide-react';
import { speakingApi, SpeakingPromptData, SpeakingSessionData } from '@/lib/speakingApi';
import { errorMessage } from '@/lib/errors';
import { checkDictation, type CellStatus } from '@/lib/landing/dictationCheck';
import { bareWord } from '@/lib/dictation/words';
import { LANGUAGE_LABEL, opening, scoreReading, scoreTone, splitBold } from '@/lib/speaking/practice';
import { useT } from '@/lib/i18n/useT';
import { speakText } from '../speechHelper';
import { useSpeechCapture } from '../useSpeechCapture';
import { useWordStudy } from '../dictation/SentenceWords';
import { SentenceGuide } from './SentenceGuide';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-sm';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
const ghost = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-bold text-[var(--text-primary)] hover:border-indigo-400 disabled:cursor-default disabled:opacity-40 ${focus}`;
const primary = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 font-bold text-white hover:bg-indigo-700 disabled:cursor-default disabled:opacity-50 ${focus}`;

const iconButton = `inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-indigo-400 ${focus}`;
const label = 'text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]';

const CHIP: Record<CellStatus, string> = {
  ok: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  wrong: 'bg-rose-500/10 text-rose-700 underline decoration-rose-400 decoration-2 underline-offset-4 dark:text-rose-300',
  missing: 'bg-[var(--bg-subtle)] text-[var(--text-muted)]',
};
const STATUS_NAME: Record<CellStatus, string> = { ok: 'nghe đúng', wrong: 'nghe khác', missing: 'chưa nghe rõ' };

/** Nobody needs longer than this for one sentence, so a forgotten microphone is switched off. */
const MAX_RECORDING_MS = 30_000;

export interface Graded {
  promptId: string;
  /** What the learner said or typed. */
  sentence: string;
  score: number;
}

interface Result {
  score: number;
  feedback: string;
}

/**
 * One sentence of a speaking session: say it, see how it went, move on. The parent remounts it for every sentence and
 * every retry, so no state or microphone stream can leak from one attempt into the next.
 */
export function SentenceStage({
  session,
  prompt,
  nextLabel,
  earlier,
  onGraded,
  onRetry,
  onNext,
}: {
  session: SpeakingSessionData;
  prompt: SpeakingPromptData;
  nextLabel: string;
  /** The score this sentence got before, if it was already done. */
  earlier?: number;
  onGraded: (graded: Graded) => void;
  onRetry: () => void;
  onNext: () => void;
}) {
  const t = useT();
  const isRead = session.mode === 'read';
  // Reading English aloud is checked word by word on the spot; the rest needs the AI to judge the meaning.
  const instant = isRead && prompt.language === 'en';
  const speech = useSpeechCapture(prompt.language, true);
  const { toggle, isRecording, finalTranscript, recordingUrl } = speech;
  const study = useWordStudy();
  const [picked, setPicked] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [grading, setGrading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const answer = (typing ? typed : finalTranscript ?? '').trim();
  const busy = speech.isTranscribing || grading;
  const words = prompt.sentence.split(/\s+/).filter(Boolean);

  /** The recording an admin uploaded for this sentence, while it plays. */
  const modelRef = useRef<HTMLAudioElement | null>(null);

  /** Says the sentence: with the admin's recording if there is one, otherwise with the device's voice. */
  const sayModel = (rate: number): Promise<{ success: boolean; message?: string }> => {
    if (!prompt.audioUrl) return speakText(prompt.sentence, prompt.language, rate);
    return new Promise((resolve) => {
      const audio = new Audio(prompt.audioUrl!);
      audio.playbackRate = rate;
      modelRef.current = audio;
      audio.onended = () => resolve({ success: true });
      audio.onpause = () => resolve({ success: true });
      audio.onerror = () => resolve({ success: false, message: t('Không phát được audio mẫu.') });
      audio.play().catch(() => resolve({ success: false, message: t('Không phát được audio mẫu.') }));
    });
  };

  /** Stops anything being played, so it is not recorded or talked over. */
  const hush = () => {
    audioRef.current?.pause();
    modelRef.current?.pause();
    window.speechSynthesis?.cancel();
  };
  useEffect(
    () => () => {
      modelRef.current?.pause();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const listen = async (rate: number) => {
    hush();
    const res = await sayModel(rate);
    setVoiceNote(res.success ? null : res.message ?? t('Thiết bị này không phát được giọng đọc.'));
  };

  const hear = (token: string, slow = false) => {
    const word = bareWord(token);
    if (!word || isRecording) return;
    hush();
    setPicked(word);
    void study.study(word, slow);
  };

  const record = () => {
    if (!isRecording) hush();
    setGradeError(null);
    toggle();
  };

  const playMine = () => {
    hush();
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => {});
  };

  const grade = async (said: string) => {
    if (!said || grading) return;
    setGrading(true);
    setGradeError(null);
    let graded: Result;
    try {
      if (instant) {
        graded = scoreReading(prompt.sentence, said);
      } else {
        const ai = await speakingApi.evaluateTranscript({
          transcript: said,
          targetSentence: prompt.sentence,
          targetLanguage: prompt.language,
          meaningVi: prompt.meaningVi,
          mode: session.mode,
        });
        graded = { score: ai.score, feedback: ai.feedback };
      }
    } catch (err) {
      setGradeError(errorMessage(err, t('AI chưa chấm được câu này.')));
      setGrading(false);
      return;
    }
    setResult(graded);
    setGrading(false);
    onGraded({ promptId: prompt.id, sentence: said, score: graded.score });
    try {
      await speakingApi.recordHistory({
        sessionId: session.id,
        promptId: prompt.id,
        sentence: said,
        score: graded.score,
        fluency: null,
        pronunciation: null,
        feedback: graded.feedback,
        language: prompt.language,
      });
    } catch {
      setSaveError(true); // the grade is still valid, so keep showing it
    }
  };

  const latest = useRef({ grade, record, next: onNext, retry: onRetry });
  useEffect(() => {
    latest.current = { grade, record, next: onNext, retry: onRetry };
  });

  // Auto-grade as soon as speech recognition finishes after stopping the microphone
  const lastAutoGradedRef = useRef<string | null>(null);
  useEffect(() => {
    if (isRecording) {
      lastAutoGradedRef.current = null;
      return;
    }
    const clean = finalTranscript?.trim();
    if (
      !typing &&
      !speech.isTranscribing &&
      clean &&
      !result &&
      !grading &&
      !gradeError &&
      lastAutoGradedRef.current !== clean
    ) {
      lastAutoGradedRef.current = clean;
      void latest.current.grade(clean);
    }
  }, [typing, isRecording, speech.isTranscribing, finalTranscript, result, grading, gradeError]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setTimeout(() => latest.current.record(), MAX_RECORDING_MS);
    return () => clearTimeout(timer);
  }, [isRecording]);

  useEffect(() => {
    if (result) primaryRef.current?.focus();
  }, [result]);

  // Space starts/stops recording; Enter advances (or retries when weak) on the result view.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) {
        return;
      }
      if (result && e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.repeat) {
        e.preventDefault();
        if (result.score < 50) {
          hush();
          latest.current.retry();
        } else {
          latest.current.next();
        }
        return;
      }
      if (e.code !== 'Space' || e.repeat || e.target !== document.body || typing || result || busy) return;
      e.preventDefault();
      latest.current.record();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [typing, result, busy]);

  const cells = result && instant ? checkDictation(prompt.sentence, answer).cells : null;

  /** The sentence in the language being learnt: every word can be clicked to hear it. */
  const sentence = (inResult: boolean, after?: ReactNode) => (
    <p lang={prompt.language} className={`flex flex-wrap items-center gap-y-1 ${inResult ? 'gap-x-1.5 text-xl md:text-2xl' : 'justify-center gap-x-2 text-3xl md:text-4xl'} font-bold leading-snug tracking-tight text-[var(--text-primary)]`}>
      {words.map((token, i) => {
        const cell = cells?.[i];
        return (
          <button
            key={i}
            type="button"
            onClick={() => hear(token)}
            disabled={isRecording}
            title={cell?.typed ? t('nghe thành "{typed}". Bấm để nghe', { typed: cell.typed }) : t('Bấm để nghe từ này')}
            aria-label={cell ? `${token}: ${t(STATUS_NAME[cell.status])}` : undefined}
            className={`cursor-pointer rounded-lg ${inResult && !cell ? '' : 'px-1.5'} disabled:cursor-default ${focus} ${cell ? CHIP[cell.status] : `border-b-2 border-dashed ${inResult ? 'border-transparent hover:border-[var(--border)]' : 'border-[var(--border)]'} hover:bg-indigo-500/10 ${picked === bareWord(token) ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300' : ''}`}`}
          >
            {token}
          </button>
        );
      })}
      {after}
    </p>
  );

  const wordRow = picked && !isRecording && (
    <div aria-live="polite" className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5">
      <strong lang={prompt.language} className="text-[var(--text-primary)]">{picked}</strong>
      <span className="text-sm text-[var(--text-secondary)]">{study.word !== picked || study.sound === undefined ? t('đang tra...') : study.sound?.ipa || t('chưa có phiên âm')}</span>
      <button type="button" onClick={() => hear(picked)} className={`${ghost} !min-h-8 !px-3 !text-xs`}><Volume2 className="h-3.5 w-3.5" aria-hidden /> {t('Nghe')}</button>
      <button type="button" onClick={() => hear(picked, true)} className={`${ghost} !min-h-8 !px-3 !text-xs`}><Turtle className="h-3.5 w-3.5" aria-hidden /> {t('Chậm')}</button>
    </div>
  );

  const notes = (
    <>
      {voiceNote && <p role="status" className="text-center text-sm text-amber-700 dark:text-amber-400">{voiceNote}</p>}
      {saveError && <p role="status" className="text-center text-sm text-amber-700 dark:text-amber-400">{t('Chưa lưu được kết quả này vào lịch sử.')}</p>}
    </>
  );

  if (result) {
    const tone = scoreTone(result.score);
    const perfect = result.score >= 100;
    // a weak answer is worth another go, so that is what Enter does
    const weak = result.score < 50;
    const VerdictIcon = weak ? AlertCircle : CheckCircle2;
    const longFeedback = result.feedback.length > 160;
    const retry = (
      <button type="button" ref={weak ? primaryRef : undefined} onClick={() => { hush(); onRetry(); }} className={weak ? primary : ghost}>
        <RotateCcw className="h-4 w-4" aria-hidden /> {isRead ? t('Đọc lại') : t('Thử lại')}
      </button>
    );
    const forward = (
      <button
        type="button"
        ref={weak ? undefined : primaryRef}
        onClick={onNext}
        className={weak ? `${ghost} !border-transparent bg-transparent hover:!border-transparent hover:bg-[var(--bg-subtle)]` : primary}
      >
        {nextLabel} {weak && <ArrowRight className="h-4 w-4" aria-hidden />}
      </button>
    );
    return (
      <div className={`${card} mx-auto w-full max-w-4xl space-y-3 p-5 md:p-6`}>
        <div className="space-y-1.5 border-b border-[var(--border)] pb-3" aria-live="polite">
          <h2 className={`flex items-center gap-2 text-base font-extrabold ${tone.text}`}>
            <VerdictIcon className="h-5 w-5 shrink-0" aria-hidden /> {tone.label} · {t('{score} điểm', { score: result.score })}
          </h2>
          <p className="text-base font-bold leading-snug text-[var(--text-primary)] md:text-lg">{prompt.meaningVi}</p>
        </div>

        <div className="space-y-1">
          <p className={label}>{isRead ? t('Câu cần đọc') : result.score >= 90 ? t('Câu mẫu chuẩn') : t('Nên nói')}</p>
          {sentence(
            true,
            <span className="ml-1 inline-flex items-center gap-1.5">
              <button type="button" onClick={() => listen(0.95)} aria-label={t('Nghe mẫu')} title={t('Nghe mẫu')} className={iconButton}><Volume2 className="h-4 w-4" aria-hidden /></button>
              <button
                type="button"
                onClick={() => listen(0.75)}
                aria-label={t('Nghe chậm (0.75x)')}
                title={t('Nghe chậm (0.75x)')}
                className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-bold text-[var(--text-primary)] hover:border-rose-400 ${focus}`}
              >
                <Turtle className="h-4 w-4" aria-hidden />
                <span>0.75x</span>
              </button>
            </span>,
          )}
          {cells && (
            <p className="flex flex-wrap gap-x-4 text-xs text-[var(--text-muted)]">
              <span className="text-emerald-600 dark:text-emerald-400">● {t('Nghe đúng')}</span>
              <span className="text-rose-600 dark:text-rose-400">● {t('Nghe khác')}</span>
              <span>● {t('Chưa nghe rõ')}</span>
            </p>
          )}
          {!picked && <p className="text-xs text-[var(--text-muted)]">{t('Bấm vào từ để nghe.')}</p>}
          <div className="[&>div]:mx-0">{wordRow}</div>
        </div>

        {!perfect && (
          <div className="space-y-1">
            <p className={label}>{typing ? t('Bạn đã gõ') : t('Bạn nói')}</p>
            <div className="flex items-center gap-2">
              <p lang={prompt.language} className="min-w-0 break-words text-base font-semibold text-[var(--text-secondary)]">{answer}</p>
              {recordingUrl && !typing && (
                <button
                  type="button"
                  onClick={playMine}
                  aria-label={t('Nghe lại bản ghi của bạn')}
                  title={t('Nghe lại bản ghi của bạn')}
                  className={iconButton}
                >
                  <Play className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
            {recordingUrl && !typing && <audio ref={audioRef} src={recordingUrl} />}
          </div>
        )}

        {!perfect && !instant && (
          <div className="border-t border-[var(--border)] pt-3">
            <p className={label}>{t('Nhận xét chi tiết')}</p>
            <div className={`mt-1 overflow-hidden transition-all duration-200 ease-out ${longFeedback && !showFeedback ? 'max-h-12' : 'max-h-40 overflow-y-auto pr-1'}`}>
              <p className={`whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)] ${longFeedback && !showFeedback ? 'line-clamp-2' : ''}`}>
                {splitBold(result.feedback).map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
              </p>
            </div>
            {longFeedback && (
              <button type="button" aria-expanded={showFeedback} onClick={() => setShowFeedback((v) => !v)} className={`mt-1 cursor-pointer rounded text-sm font-bold text-indigo-700 hover:underline dark:text-indigo-300 ${focus}`}>
                {showFeedback ? t('Thu gọn') : t('Xem thêm')}
              </button>
            )}
          </div>
        )}

        {!perfect && !isRead && (
          <div className="border-t border-[var(--border)] pt-3">
            <SentenceGuide promptId={prompt.id} lang={prompt.language} />
          </div>
        )}
        {notes}

        <div className="-mx-5 -mb-5 flex flex-wrap justify-between gap-2 rounded-b-3xl border-t border-[var(--border)] bg-[var(--bg-card)] px-5 py-3 md:-mx-6 md:-mb-6 md:px-6 md:py-3.5">
          {weak ? <>{forward}{retry}</> : <>{retry}{forward}</>}
        </div>
      </div>
    );
  }

  const statusNode = isRecording ? (
    t('Đang nghe bạn nói, bấm lần nữa để dừng')
  ) : speech.isTranscribing ? (
    speech.modelStatus === 'loading'
      ? t('Đang tải bộ nhận diện (chỉ lần đầu, {progress}%)...', { progress: Math.round(speech.modelProgress) })
      : t('Đang nhận diện giọng nói...')
  ) : grading || (answer && !typing && !gradeError) ? (
    t('Đang chấm...')
  ) : answer ? (
    t('Kiểm tra lại rồi bấm Chấm điểm.')
  ) : (
    <>
      {t('Bấm micro hoặc')}{' '}
      <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-sans text-xs font-medium text-slate-600">
        Space
      </kbd>{' '}
      {isRead ? t('rồi đọc') : t('rồi nói')}
    </>
  );

  return (
    <div className="flex flex-1 flex-col justify-between gap-3.5">
      <div className={`${card} flex flex-1 flex-col items-center justify-center p-5 text-center md:p-8`}>
        <div
          className={`flex w-full flex-col items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            showHint ? 'lg:flex-row lg:items-center lg:gap-8' : ''
          }`}
        >
          <div
            className={`w-full space-y-3.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              showHint ? 'lg:w-[58%]' : 'max-w-3xl lg:w-full'
            }`}
          >
            <p className="mx-auto w-fit rounded-full bg-rose-500/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-rose-700">
              {isRead ? t('Đọc to câu sau') : t('Nói câu này bằng tiếng {language}', { language: LANGUAGE_LABEL[prompt.language] ?? t('nước ngoài') })}
            </p>
            {isRead ? (
              <>
                {sentence(false)}
                {prompt.ipa && <p className="text-sm text-[var(--text-secondary)]">{prompt.ipa}</p>}
                {!picked && <p className="text-xs text-[var(--text-muted)]">{t('Bấm vào từ để nghe cách đọc')}</p>}
                {wordRow}
                <p className="text-[var(--text-secondary)]">{prompt.meaningVi}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => listen(0.95)} disabled={isRecording} className={ghost}><Volume2 className="h-4 w-4" aria-hidden /> {t('Nghe mẫu')}</button>
                  <button type="button" onClick={() => listen(0.7)} disabled={isRecording} className={ghost}><Turtle className="h-4 w-4" aria-hidden /> {t('Nghe chậm')}</button>
                </div>
              </>
            ) : (
              <h1 className={`font-bold leading-snug text-[var(--text-primary)] transition-all duration-300 ${showHint ? 'text-2xl md:text-3xl' : 'text-3xl md:text-4xl'}`}>
                “{prompt.meaningVi}”
              </h1>
            )}
            <div>
              <button
                type="button"
                aria-expanded={showHint}
                onClick={() => setShowHint((v) => !v)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-200/70 bg-amber-50/70 px-3.5 py-1.5 text-xs font-bold text-amber-800 transition-colors hover:bg-amber-100/80 ${focus}`}
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden /> {showHint ? t('Ẩn gợi ý') : t('Gợi ý')}
              </button>
              <div
                aria-hidden={!showHint}
                className={`grid transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  showHint ? 'mt-3 grid-rows-[1fr] opacity-100' : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="mx-auto max-w-xl space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-left">
                    <SentenceGuide promptId={prompt.id} lang={prompt.language} />
                    {(!isRead || prompt.hint) && (
                      <p className="border-t border-[var(--border)] pt-2.5 text-sm text-amber-800 dark:text-amber-200">
                        {isRead ? prompt.hint : <>{t('Câu bắt đầu bằng:')} <strong lang={prompt.language}>{opening(prompt.sentence)}</strong></>}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            aria-hidden
            className={`mx-auto w-full max-w-md border-t border-slate-100 transition-all duration-300 ${
              showHint ? 'my-5 lg:hidden' : 'my-7'
            }`}
          />

          <div
            className={`flex w-full flex-col items-center gap-3 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              showHint ? 'lg:w-[42%] lg:border-l lg:border-slate-100 lg:pl-8' : 'max-w-2xl lg:w-full'
            }`}
          >
          {typing ? (
            <div className="w-full max-w-xl text-left">
              <label htmlFor="speaking-typed" className="text-sm font-bold text-[var(--text-primary)]">{t('Câu trả lời của bạn')}</label>
              <textarea id="speaking-typed" autoFocus rows={2} value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-[var(--text-primary)] focus:border-rose-500 focus:outline-none" />
            </div>
          ) : (
            <div className="relative flex items-center justify-center">
              {isRecording && (
                <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-rose-500/30" />
              )}
              <button
                type="button"
                onClick={record}
                disabled={!speech.supported || busy}
                aria-label={isRecording ? t('Dừng ghi âm') : answer ? t('Ghi âm lại') : t('Bắt đầu ghi âm')}
                className={`relative flex h-24 w-24 cursor-pointer items-center justify-center rounded-full text-white ring-8 transition-all duration-200 hover:scale-105 hover:shadow-lg disabled:cursor-default disabled:opacity-50 disabled:hover:scale-100 ${focus} ${isRecording ? 'bg-rose-600 ring-rose-500/20' : 'bg-[var(--brand)] ring-[var(--brand)]/15 hover:brightness-105'}`}
                // grows with the voice, so a silent microphone is noticed at once
                style={isRecording ? { boxShadow: `0 0 0 ${8 + speech.level * 22}px rgba(225,29,72,0.14)` } : undefined}
              >
                {busy ? <Loader2 className="h-9 w-9 animate-spin" aria-hidden /> : isRecording ? <Square className="h-8 w-8 fill-current" aria-hidden /> : <Mic className="h-9 w-9" aria-hidden />}
              </button>
            </div>
          )}
          <p className="mt-1 text-sm font-bold text-[var(--text-primary)]" aria-live="polite">{typing ? t('Gõ câu rồi bấm Chấm điểm') : statusNode}</p>
          {!typing && !answer && (
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              {earlier !== undefined ? t('Lần trước bạn được {score} điểm', { score: earlier }) : <><Lock className="h-3 w-3" aria-hidden /> {t('Bản ghi không được lưu lại')}</>}
            </p>
          )}
          {!speech.supported && !typing && <p className="text-sm text-rose-600">{t('Trình duyệt này không ghi âm được.')} {isRead ? t('Bạn vẫn nghe mẫu và đọc theo được.') : t('Hãy gõ câu trả lời.')}</p>}
          {speech.error && !typing && (
            <p role="alert" className="max-w-xl rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-700 dark:text-rose-300">{speech.error}</p>
          )}
          {!instant && answer && !typing && !isRecording && (
            <p className="max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 font-semibold text-[var(--text-primary)]">{answer}</p>
          )}
          {gradeError && <p role="alert" className="max-w-xl rounded-xl bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-700 dark:text-rose-300">{gradeError}</p>}
          {gradeError && !isRead && (
            <p className="text-sm text-[var(--text-secondary)]">{t('Câu tham khảo:')} <strong className="text-[var(--text-primary)]">{prompt.sentence}</strong></p>
          )}
          {answer && !isRecording && (typing || Boolean(gradeError)) && (
            <button type="button" onClick={() => void grade(answer)} disabled={busy} className={primary}>
              {grading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {gradeError ? t('Thử chấm lại') : t('Chấm điểm')}
            </button>
          )}
          {notes}
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-3 pb-1 text-sm font-semibold">
        {/* typing a sentence that is on screen would prove nothing, so only translations can be typed */}
        {isRead ? (
          <span />
        ) : (
          <button type="button" onClick={() => { setTyping((v) => !v); setGradeError(null); }} disabled={isRecording} className={`inline-flex cursor-pointer items-center gap-2 text-rose-700 hover:underline disabled:opacity-40 ${focus}`}>
            <Keyboard className="h-4 w-4" aria-hidden /> {typing ? t('Quay lại dùng micro') : t('Không dùng được micro? Gõ câu trả lời')}
          </button>
        )}
        <button type="button" onClick={() => { hush(); onNext(); }} disabled={busy} className={`inline-flex cursor-pointer items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 ${focus}`}>
          {gradeError || earlier !== undefined ? nextLabel : t('Bỏ qua câu này')} <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
