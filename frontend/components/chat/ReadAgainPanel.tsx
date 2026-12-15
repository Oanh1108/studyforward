"use client";

import { useEffect, useMemo, useRef } from 'react';
import { Headphones, Mic, RotateCcw, Square, Volume2, X } from 'lucide-react';
import { useSpeechCapture } from '@/components/learning/useSpeechCapture';
import { useAuth } from '@/lib/authContext';
import { scoreReading, scoreTone } from '@/lib/speaking/practice';

/**
 * Read the tutor's corrected sentence (or one word of it) aloud and see how much of it the microphone caught.
 * The score is the share of words heard, so the screen also shows what was heard: a word the machine
 * missed may be the machine's fault, and the learner can judge that by listening to themselves.
 */
export function ReadAgainPanel({ target, onListen, onClose }: { target: string; onListen: (sentence: string) => void; onClose: () => void }) {
  // the server engine writes down what it heard, mistakes included; the sentence is not given to it as a hint
  const { currentLanguage } = useAuth();
  const cap = useSpeechCapture(currentLanguage, false, { engine: 'server' });
  const result = useMemo(() => (cap.finalTranscript ? scoreReading(target, cap.finalTranscript) : null), [target, cap.finalTranscript]);
  const tone = result ? scoreTone(result.score) : null;
  const busy = cap.isRecording || cap.isTranscribing;
  // it opens below the card, which may be below the fold; the result makes it taller still
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [result, busy]);

  const hearMyself = () => {
    if (cap.recordingUrl) void new Audio(cap.recordingUrl).play().catch(() => {});
  };

  return (
    <div ref={box} data-testid="read-again" className="w-full space-y-2 text-left rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3 text-xs shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-[var(--text-secondary)]">Đọc to {target.includes(' ') ? 'câu' : 'từ'} này:</p>
        <button type="button" onClick={onClose} aria-label="Đóng phần đọc lại" className="-m-1 cursor-pointer rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"><X className="h-3.5 w-3.5" /></button>
      </div>
      <p className="text-sm font-bold text-[var(--text-primary)]">{target}</p>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onListen(target)} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 font-bold text-[var(--text-secondary)] hover:border-[var(--brand)]"><Volume2 className="h-3 w-3" aria-hidden /> Nghe mẫu</button>
        <button
          type="button"
          onClick={cap.toggle}
          disabled={!cap.supported || cap.isTranscribing}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 font-extrabold disabled:opacity-50 ${cap.isRecording ? 'bg-rose-600 text-white' : 'bg-[var(--brand)] text-[var(--on-brand)]'}`}
        >
          {cap.isRecording ? <><Square className="h-3 w-3 fill-current" aria-hidden /> Dừng</> : result ? <><RotateCcw className="h-3 w-3" aria-hidden /> Đọc lại</> : <><Mic className="h-3 w-3" aria-hidden /> Bấm để đọc</>}
        </button>
        {result && cap.recordingUrl && (
          <button type="button" onClick={hearMyself} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 font-bold text-[var(--text-secondary)] hover:border-[var(--brand)]"><Headphones className="h-3 w-3" aria-hidden /> Nghe giọng tôi</button>
        )}
      </div>

      {cap.isRecording && <p role="status" className="flex items-center gap-2 font-semibold text-[var(--brand-text)]"><span aria-hidden="true" className="h-2 rounded-full bg-rose-500 transition-all" style={{ width: `${8 + Math.min(1, cap.level) * 40}px` }} /> Đang nghe... đọc xong thì bấm Dừng</p>}
      {cap.isTranscribing && <p role="status" className="font-semibold text-[var(--brand-text)]">Đang chấm...</p>}
      {cap.error && !busy && <p role="alert" className="font-medium text-rose-600 dark:text-rose-400">{cap.error}</p>}

      {result && tone && !busy && (
        <div data-testid="read-again-result" className={`space-y-1 rounded-xl px-3 py-2 ${tone.soft}`}>
          <p className={`font-extrabold ${tone.text}`}>{result.score}% · {tone.label}</p>
          <p className="text-[var(--text-secondary)]"><span className="font-bold">Máy nghe được:</span> {cap.finalTranscript}</p>
          <p className="whitespace-pre-line text-[var(--text-primary)]">{result.feedback}</p>
          <p className="text-[11px] text-[var(--text-muted)]">Điểm tính theo số từ máy nghe thấy. Nếu bạn thấy mình đọc đúng, bấm &quot;Nghe giọng tôi&quot; để tự kiểm tra.</p>
        </div>
      )}
    </div>
  );
}
