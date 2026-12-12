"use client";

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Keyboard, Lightbulb, Loader2, Lock, Mic, Play, RotateCcw, Square, Turtle, Volume2 } from 'lucide-react';
import { speakingApi, SpeakingPromptData, SpeakingSessionData } from '@/lib/speakingApi';
import { errorMessage } from '@/lib/errors';
import { checkDictation, type CellStatus } from '@/lib/landing/dictationCheck';
import { bareWord } from '@/lib/dictation/words';
import { LANGUAGE_LABEL, opening, scoreReading, scoreTone, splitBold } from '@/lib/speaking/practice';
import { speakText } from '../speechHelper';
import { useSpeechCapture } from '../useSpeechCapture';
import { useWordStudy } from '../dictation/SentenceWords';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-sm';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
const ghost = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-bold text-[var(--text-primary)] hover:border-indigo-400 disabled:cursor-default disabled:opacity-40 ${focus}`;
const primary = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 font-bold text-white hover:bg-indigo-700 disabled:cursor-default disabled:opacity-50 ${focus}`;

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
  const [comparing, setComparing] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const compareRun = useRef(0);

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
      audio.onerror = () => resolve({ success: false, message: 'Không phát được audio mẫu.' });
      audio.play().catch(() => resolve({ success: false, message: 'Không phát được audio mẫu.' }));
    });
  };

  /** Stops anything being played, so it is not recorded or talked over. */
  const hush = () => {
    compareRun.current++;
    setComparing(false);
    audioRef.current?.pause();
    modelRef.current?.pause();
    window.speechSynthesis?.cancel();
  };
  useEffect(
    () => () => {
      compareRun.current++;
      modelRef.current?.pause();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const listen = async (rate: number) => {
    hush();
    const res = await sayModel(rate);
    setVoiceNote(res.success ? null : res.message ?? 'Thiết bị này không phát được giọng đọc.');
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

  const compare = async () => {
    hush();
    const run = compareRun.current;
    setComparing(true);
    await sayModel(0.95);
    if (run !== compareRun.current) return; // something else was pressed meanwhile
    setComparing(false);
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
      setGradeError(errorMessage(err, 'AI chưa chấm được câu này.'));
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

  const latest = useRef({ grade, record });
  useEffect(() => {
    latest.current = { grade, record };
  });

  // a reading is checked as soon as it has been recognised, without another button to press
  useEffect(() => {
    if (instant && finalTranscript) void latest.current.grade(finalTranscript.trim());
  }, [instant, finalTranscript]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setTimeout(() => latest.current.record(), MAX_RECORDING_MS);
    return () => clearTimeout(timer);
  }, [isRecording]);

  useEffect(() => {
    if (result) nextRef.current?.focus();
  }, [result]);

  // Space starts and stops the recording when nothing else is focused.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.target !== document.body || typing || result || busy) return;
      e.preventDefault();
      latest.current.record();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [typing, result, busy]);

  const cells = result && instant ? checkDictation(prompt.sentence, answer).cells : null;

  /** The sentence in the language being learnt: every word can be clicked to hear it. */
  const sentence = (
    <p lang={prompt.language} className="flex flex-wrap justify-center gap-x-1.5 gap-y-1 text-2xl font-extrabold leading-snug tracking-tight text-[var(--text-primary)] md:text-[1.75rem]">
      {words.map((token, i) => {
        const cell = cells?.[i];
        return (
          <button
            key={i}
            type="button"
            onClick={() => hear(token)}
            disabled={isRecording}
            title={cell?.typed ? `nghe thành "${cell.typed}". Bấm để nghe` : 'Bấm để nghe từ này'}
            aria-label={cell ? `${token}: ${STATUS_NAME[cell.status]}` : undefined}
            className={`cursor-pointer rounded-lg px-1.5 disabled:cursor-default ${focus} ${cell ? CHIP[cell.status] : `border-b-2 border-dashed border-[var(--border)] hover:bg-indigo-500/10 ${picked === bareWord(token) ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300' : ''}`}`}
          >
            {token}
          </button>
        );
      })}
    </p>
  );

  const wordRow = picked && !isRecording && (
    <div aria-live="polite" className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5">
      <strong lang={prompt.language} className="text-[var(--text-primary)]">{picked}</strong>
      <span className="text-sm text-[var(--text-secondary)]">{study.word !== picked || study.sound === undefined ? 'đang tra...' : study.sound?.ipa || 'chưa có phiên âm'}</span>
      <button type="button" onClick={() => hear(picked)} className={`${ghost} !min-h-8 !px-3 !text-xs`}><Volume2 className="h-3.5 w-3.5" aria-hidden /> Nghe</button>
      <button type="button" onClick={() => hear(picked, true)} className={`${ghost} !min-h-8 !px-3 !text-xs`}><Turtle className="h-3.5 w-3.5" aria-hidden /> Chậm</button>
    </div>
  );

  const notes = (
    <>
      {voiceNote && <p role="status" className="text-center text-sm text-amber-700 dark:text-amber-400">{voiceNote}</p>}
      {saveError && <p role="status" className="text-center text-sm text-amber-700 dark:text-amber-400">Chưa lưu được kết quả này vào lịch sử.</p>}
    </>
  );

  if (result) {
    const tone = scoreTone(result.score);
    return (
      <div className={`${card} space-y-4 p-5 md:p-6`}>
        <div className="flex items-center gap-4 border-b border-[var(--border)] pb-4" aria-live="polite">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(${tone.ring} ${result.score * 3.6}deg, var(--bg-subtle) 0)` }}>
            <span className={`flex h-[66px] w-[66px] items-center justify-center rounded-full bg-[var(--bg-card)] text-2xl font-black ${tone.text}`}>{result.score}</span>
          </div>
          <div className="min-w-0">
            <h2 className={`text-xl font-extrabold ${tone.text}`}>{tone.label}</h2>
            <p className="text-sm text-[var(--text-secondary)]">{isRead ? prompt.meaningVi : `Câu gốc: “${prompt.meaningVi}”`}</p>
          </div>
        </div>

        {!isRead && <p className="text-center text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Câu tham khảo</p>}
        {sentence}
        {cells && (
          <p className="flex flex-wrap justify-center gap-x-4 text-xs text-[var(--text-muted)]">
            <span className="text-emerald-600 dark:text-emerald-400">● Nghe đúng</span>
            <span className="text-rose-600 dark:text-rose-400">● Nghe khác</span>
            <span>● Chưa nghe rõ</span>
          </p>
        )}
        {wordRow}

        <p className="rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm text-[var(--text-secondary)]">
          {typing ? 'Bạn đã gõ' : 'Máy nghe được'}: <span lang={prompt.language} className="font-bold text-[var(--text-primary)]">{answer}</span>
        </p>

        {!instant && (
          <div className="rounded-2xl border border-[var(--border)] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Nhận xét chi tiết</p>
            <p className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
              {splitBold(result.feedback).map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
            </p>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2">
          {recordingUrl && !typing ? (
            <>
              <button type="button" onClick={compare} disabled={comparing} className={ghost}><Volume2 className="h-4 w-4" aria-hidden /> {comparing ? 'Đang đọc mẫu...' : 'Nghe mẫu rồi nghe bạn'}</button>
              <button type="button" onClick={playMine} className={ghost}><Play className="h-4 w-4" aria-hidden /> Nghe giọng bạn</button>
              <audio ref={audioRef} src={recordingUrl} />
            </>
          ) : (
            <>
              <button type="button" onClick={() => listen(0.95)} className={ghost}><Volume2 className="h-4 w-4" aria-hidden /> Nghe mẫu</button>
              <button type="button" onClick={() => listen(0.7)} className={ghost}><Turtle className="h-4 w-4" aria-hidden /> Nghe chậm</button>
            </>
          )}
        </div>
        {notes}

        <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--border)] pt-4">
          <button type="button" onClick={() => { hush(); onRetry(); }} className={ghost}><RotateCcw className="h-4 w-4" aria-hidden /> {isRead ? 'Đọc lại' : 'Thử lại'}</button>
          <button type="button" ref={nextRef} onClick={onNext} className={primary}>
            {nextLabel} <span className="rounded-md bg-white/20 px-1.5 text-xs">Enter</span>
          </button>
        </div>
      </div>
    );
  }

  const status = isRecording
    ? 'Đang nghe bạn nói, bấm lần nữa để dừng'
    : speech.isTranscribing
      ? speech.modelStatus === 'loading'
        ? `Đang tải bộ nhận diện (chỉ lần đầu, ${Math.round(speech.modelProgress)}%)...`
        : 'Đang nhận diện giọng nói...'
      : grading
        ? 'Đang chấm...'
        : answer
          ? 'Kiểm tra lại rồi bấm Chấm điểm. Chưa đúng ý thì bấm micro nói lại.'
          : `Bấm micro hoặc phím cách rồi ${isRead ? 'đọc' : 'nói'}`;

  return (
    <div className="space-y-3">
      <div className={`${card} p-5 text-center md:p-6`}>
        <div className="space-y-3">
          <p className="mx-auto w-fit rounded-full bg-indigo-500/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            {isRead ? 'Đọc to câu sau' : `Nói câu này bằng tiếng ${LANGUAGE_LABEL[prompt.language] ?? 'nước ngoài'}`}
          </p>
          {isRead ? (
            <>
              {sentence}
              {prompt.ipa && <p className="text-sm text-[var(--text-secondary)]">{prompt.ipa}</p>}
              {!picked && <p className="text-xs text-[var(--text-muted)]">Bấm vào từ để nghe cách đọc</p>}
              {wordRow}
              <p className="text-[var(--text-secondary)]">{prompt.meaningVi}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => listen(0.95)} disabled={isRecording} className={ghost}><Volume2 className="h-4 w-4" aria-hidden /> Nghe mẫu</button>
                <button type="button" onClick={() => listen(0.7)} disabled={isRecording} className={ghost}><Turtle className="h-4 w-4" aria-hidden /> Nghe chậm</button>
              </div>
            </>
          ) : (
            <h1 className="text-2xl font-extrabold leading-snug text-[var(--text-primary)] md:text-[1.75rem]">“{prompt.meaningVi}”</h1>
          )}
          {(prompt.hint || !isRead) && (
            <div>
              <button type="button" aria-expanded={showHint} onClick={() => setShowHint((v) => !v)} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-amber-700 hover:bg-amber-500/10 dark:text-amber-300 ${focus}`}>
                <Lightbulb className="h-3.5 w-3.5" aria-hidden /> {showHint ? 'Ẩn gợi ý' : 'Gợi ý'}
              </button>
              {showHint && <p className="mx-auto mt-1 max-w-xl text-sm text-amber-800 dark:text-amber-200">{isRead ? prompt.hint : <>Câu bắt đầu bằng: <strong>{opening(prompt.sentence)}</strong></>}</p>}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col items-center gap-2 border-t border-[var(--border)] pt-5">
          {typing ? (
            <div className="w-full max-w-xl text-left">
              <label htmlFor="speaking-typed" className="text-sm font-bold text-[var(--text-primary)]">Câu trả lời của bạn</label>
              <textarea id="speaking-typed" autoFocus rows={2} value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-[var(--text-primary)] focus:border-indigo-500 focus:outline-none" />
            </div>
          ) : (
            <button
              type="button"
              onClick={record}
              disabled={!speech.supported || busy}
              aria-label={isRecording ? 'Dừng ghi âm' : answer ? 'Ghi âm lại' : 'Bắt đầu ghi âm'}
              className={`flex h-20 w-20 cursor-pointer items-center justify-center rounded-full text-white ring-8 disabled:cursor-default disabled:opacity-50 ${focus} ${isRecording ? 'bg-rose-600 ring-rose-500/15' : 'bg-indigo-600 ring-indigo-500/10 hover:bg-indigo-700'}`}
              // grows with the voice, so a silent microphone is noticed at once
              style={isRecording ? { boxShadow: `0 0 0 ${8 + speech.level * 22}px rgba(225,29,72,0.14)` } : undefined}
            >
              {busy ? <Loader2 className="h-8 w-8 animate-spin" aria-hidden /> : isRecording ? <Square className="h-7 w-7 fill-current" aria-hidden /> : <Mic className="h-8 w-8" aria-hidden />}
            </button>
          )}
          <p className="mt-1 text-sm font-bold text-[var(--text-primary)]" aria-live="polite">{typing ? 'Gõ câu rồi bấm Chấm điểm' : status}</p>
          {!typing && !answer && (
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              {earlier !== undefined ? `Lần trước bạn được ${earlier} điểm` : <><Lock className="h-3 w-3" aria-hidden /> Bản ghi không được lưu lại</>}
            </p>
          )}
          {!speech.supported && !typing && <p className="text-sm text-rose-600">Trình duyệt này không ghi âm được. {isRead ? 'Bạn vẫn nghe mẫu và đọc theo được.' : 'Hãy gõ câu trả lời.'}</p>}
          {speech.error && !typing && (
            <p role="alert" className="max-w-xl rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-700 dark:text-rose-300">{speech.error}</p>
          )}
          {!instant && answer && !typing && !isRecording && (
            <p className="max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 font-semibold text-[var(--text-primary)]">{answer}</p>
          )}
          {gradeError && <p role="alert" className="max-w-xl rounded-xl bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-700 dark:text-rose-300">{gradeError}</p>}
          {gradeError && !isRead && (
            <p className="text-sm text-[var(--text-secondary)]">Câu tham khảo: <strong className="text-[var(--text-primary)]">{prompt.sentence}</strong></p>
          )}
          {answer && !isRecording && (!instant || gradeError) && (
            <button type="button" onClick={() => void grade(answer)} disabled={busy} className={primary}>
              {grading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {gradeError ? 'Thử chấm lại' : 'Chấm điểm'}
            </button>
          )}
          {notes}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 px-2 text-sm font-semibold">
        {/* typing a sentence that is on screen would prove nothing, so only translations can be typed */}
        {isRead ? (
          <span />
        ) : (
          <button type="button" onClick={() => { setTyping((v) => !v); setGradeError(null); }} disabled={isRecording} className={`inline-flex cursor-pointer items-center gap-2 text-indigo-700 hover:underline disabled:opacity-40 dark:text-indigo-300 ${focus}`}>
            <Keyboard className="h-4 w-4" aria-hidden /> {typing ? 'Quay lại dùng micro' : 'Không dùng được micro? Gõ câu trả lời'}
          </button>
        )}
        <button type="button" onClick={() => { hush(); onNext(); }} disabled={busy} className={`inline-flex cursor-pointer items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 ${focus}`}>
          {gradeError || earlier !== undefined ? nextLabel : 'Bỏ qua câu này'} <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
