"use client";

import { BookOpen, Mic, Volume2 } from 'lucide-react';
import { ReadAgainPanel } from './ReadAgainPanel';
import type { Mistakes, MarkedWord } from '@/lib/tutor/mistakes';
import { scoreTone } from '@/lib/speaking/practice';
import type { TutorMessage } from '@/lib/tutorApi';

const pill = 'inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)] hover:border-[var(--brand)] focus-visible:outline-2 focus-visible:outline-[var(--brand)]';
const label = 'text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]';

function Words({ words, tone }: { words: MarkedWord[]; tone: string }) {
  return words.map((w, i) => (
    <span key={i}>
      {w.wrong ? <mark className={`rounded px-0.5 font-bold ${tone}`}>{w.word}</mark> : w.word}{' '}
    </span>
  ));
}

interface Props {
  message: TutorMessage;
  mistakes: Mistakes;
  /** The word or sentence being read aloud, or null. The parent keeps it, since only one recorder may run. */
  practising: string | null;
  onPractise: (target: string | null) => void;
  onListen: (sentence: string) => void;
}

/** What was wrong in one sentence: the score, the better version, words and a grammar pattern to practise. */
export function MistakeCard({ message, mistakes, practising, onPractise, onListen }: Props) {
  const { score, said, better, practise } = mistakes;
  const tone = score === null ? null : scoreTone(score);
  const { structure, tip } = message;
  const target = message.correction!.trim();

  return (
    <div data-testid="mistake-card" className="w-full space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-3 text-left text-xs leading-relaxed text-[var(--text-primary)] shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="font-extrabold">{score === null ? 'Nói bằng tiếng Anh' : 'Sửa lỗi'}</p>
        {tone && <span data-testid="mistake-score" className={`rounded-full px-2.5 py-0.5 font-extrabold ${tone.soft} ${tone.text}`}>{score}/100</span>}
      </div>
      {score !== null && (
        <div>
          <p className={label}>Câu của bạn</p>
          <p className="text-sm"><Words words={said} tone="bg-rose-500/15 text-rose-700 dark:text-rose-300" /></p>
        </div>
      )}
      <div>
        <p className={label}>Nên nói:</p>
        <p className="text-sm font-semibold"><Words words={better} tone="bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" /></p>
        {tip && <p className="text-[var(--text-secondary)]">{tip}</p>}
      </div>
      {practise.length > 0 && (
        <div className="space-y-1">
          <p className={label}>Bấm vào từ để đọc lại</p>
          <div className="flex flex-wrap gap-1.5">
            {practise.map((word) => (
              <button key={word} type="button" onClick={() => onPractise(word)} aria-label={`Đọc lại từ ${word}`} aria-pressed={practising === word} className={`${pill} !text-xs ${practising === word ? '!border-[var(--brand)] !text-[var(--brand-text)]' : ''}`}>
                <Mic className="h-3 w-3" aria-hidden /> {word}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => onPractise(target)} className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-[var(--brand)]">
          <Mic className="h-3 w-3" aria-hidden /> Đọc lại câu này
        </button>
        <button type="button" onClick={() => onListen(target)} className={pill}><Volume2 className="h-3 w-3" aria-hidden /> Nghe mẫu</button>
      </div>

      {structure && (
        <div data-testid="mistake-structure" className="space-y-1.5 rounded-xl bg-[var(--bg-subtle)] p-2.5">
          <p className="flex items-center gap-1.5 font-extrabold text-[var(--brand-text)]"><BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden /> Cấu trúc: {structure.pattern}</p>
          {structure.meaning && <p className="text-[var(--text-secondary)]">{structure.meaning}</p>}
          <ul className="space-y-1.5">
            {structure.examples.map((example) => (
              <li key={example} className="flex items-center gap-1.5">
                <span className="min-w-0 flex-1 text-sm">{example}</span>
                <button type="button" onClick={() => onListen(example)} aria-label={`Nghe: ${example}`} className={pill}><Volume2 className="h-3 w-3" aria-hidden /></button>
                <button type="button" onClick={() => onPractise(example)} aria-label={`Luyện đọc: ${example}`} className={pill}><Mic className="h-3 w-3" aria-hidden /> Luyện</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {practising !== null && <ReadAgainPanel key={practising} target={practising} onListen={onListen} onClose={() => onPractise(null)} />}
    </div>
  );
}
