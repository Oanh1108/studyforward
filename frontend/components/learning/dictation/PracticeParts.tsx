"use client";

/** Pieces of the practice screen shared by TOEIC and YouTube lessons. */

import React, { useState } from 'react';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import type { WordComparison } from '@/lib/speechAudio';
import { bareWord } from '@/lib/dictation/words';
import { explainMistakes } from '@/lib/dictation/mistakes';
import { SentenceWords, keepFocus, useWordStudy } from './SentenceWords';
import { SentenceNote, type NoteTarget } from './SentenceNote';

export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]';
export const primaryButton = `inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--brand)] px-6 text-sm font-bold text-[var(--text-inverse)] shadow-[0_8px_20px_-8px_var(--brand)] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${focusRing}`;
export const quietButton = `inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 sm:px-5 ${focusRing}`;

/** Keyboard hint, hidden on narrow screens where there is no keyboard to speak of. */
export function Key({ children, onBrand }: { children: React.ReactNode; onBrand?: boolean }) {
  return (
    <kbd className={`hidden rounded-md px-1.5 py-0.5 font-sans text-[11px] font-semibold md:inline ${onBrand ? 'bg-white/25' : 'border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'}`}>
      {children}
    </kbd>
  );
}

export function PracticeHeader({ title, subtitle, position, total, onExit }: { title: string; subtitle?: string; position: number; total: number; onExit: () => void }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-4">
      <button type="button" onClick={onExit} aria-label="Thoát" title="Thoát" className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="min-w-0 text-center">
        <h1 className="truncate text-base font-extrabold tracking-tight text-[var(--text-primary)] md:text-lg">{title}</h1>
        {subtitle && <p className="truncate text-xs text-[var(--text-secondary)]">{subtitle}</p>}
      </div>
      <p className="shrink-0 rounded-full bg-[var(--brand-light)] px-3 py-1.5 text-sm font-bold tabular-nums text-[var(--brand-text)]" aria-label={`Đoạn ${position + 1} trên ${total}`}>
        Đoạn {position + 1}<span className="font-semibold opacity-70">/{total}</span>
      </p>
    </header>
  );
}

/** Above this many sentences, one mark each would be too thin to see (or vanish on a phone). */
const MAX_MARKS = 24;

/** One mark per sentence for a short session, one continuous bar for a long one. */
export function ProgressTrack({ scores, current }: { scores: (number | undefined)[]; current: number }) {
  const tone = (score: number | undefined, i: number) =>
    score === undefined ? (i === current ? 'bg-[var(--brand)]' : 'bg-[var(--border)]') : score >= 100 ? 'bg-emerald-500' : 'bg-amber-400';

  if (scores.length <= MAX_MARKS) {
    return (
      <ol className="mb-5 flex gap-1.5" aria-label="Tiến độ bài luyện">
        {scores.map((score, i) => (
          <li key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${tone(score, i)}`} aria-current={i === current ? 'step' : undefined} />
        ))}
      </ol>
    );
  }
  const answered = scores.filter((s) => s !== undefined).length;
  return (
    <div role="progressbar" aria-label="Tiến độ bài luyện" aria-valuemin={0} aria-valuemax={scores.length} aria-valuenow={answered} className="mb-5 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
      <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${(answered / scores.length) * 100}%` }} />
    </div>
  );
}

export function ResultView({
  result,
  typed,
  translation,
  onRetryTranslation,
  plain = false,
  note,
}: {
  result: WordComparison;
  /** Where a note about this sentence is kept; without it there is no note tab. */
  note?: NoteTarget;
  /** No box of its own, for use directly on a card. */
  plain?: boolean;
  /** What the learner typed; empty when they asked for the answer. */
  typed: string;
  /** undefined while loading, null when it failed */
  translation: string | null | undefined;
  onRetryTranslation: () => void;
}) {
  const perfect = result.score === 100 && result.extra.length === 0;
  const revealed = !typed.trim();
  const study = useWordStudy();
  const sentence = result.words.map((w) => w.text).join(' ');
  const explained = explainMistakes(result);
  const missed = explained.words.some((w) => w.status === 'missing');
  // "where did I go wrong" and "what can I learn" each get the whole height
  const [tab, setTab] = useState<'result' | 'words' | 'note'>('result');
  const [hasNote, setHasNote] = useState(false);
  const [wordCount, setWordCount] = useState<number | null>(null);
  // the word clicked in the marked sentence, shown right there with its transcription
  const [heard, setHeard] = useState<string | null>(null);

  return (
    <div className={`animate-fade-up ${plain ? '' : 'rounded-[20px] border border-[var(--border)] bg-[var(--bg-subtle)] px-4 pb-4'}`}>
      <div role="tablist" aria-label="Sau khi chấm" className={`flex gap-4 border-b border-[var(--border)] ${plain ? 'sticky top-0 z-10 bg-[var(--bg-card)]' : 'pt-1'}`}>
        {([['result', 'Kết quả'], ['words', 'Từ vựng'], ...(note ? ([['note', 'Ghi chú']] as const) : [])] as const).map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            onMouseDown={keepFocus}
            onClick={() => setTab(id)}
            className={`-mb-px inline-flex min-h-10 items-center gap-1.5 border-b-2 px-1 text-sm font-bold ${focusRing} ${tab === id ? 'border-[var(--brand)] text-[var(--brand-text)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
          >
            {name}
            {id === 'note' && hasNote && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" aria-label="đã có ghi chú" />}
            {id === 'words' &&
              (wordCount === null ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--text-muted)]" aria-label="Đang tải từ vựng" />
              ) : (
                <span className="rounded-full bg-[var(--brand-light)] px-1.5 text-xs tabular-nums text-[var(--brand-text)]">{wordCount}</span>
              ))}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-labelledby="tab-result" hidden={tab !== 'result'} className="space-y-3 pt-3">
        <p role="status" className={`flex items-center gap-2 text-sm font-bold ${perfect ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-primary)]'}`}>
          {perfect ? <Check className="h-4 w-4" /> : null}
          {perfect ? 'Chính xác hoàn toàn!' : revealed ? 'Đáp án' : result.score === 100 ? `Đủ các từ, nhưng bạn gõ thừa ${result.extra.length} từ` : `Bạn nghe đúng ${result.score}% số từ`}
        </p>

        <p className="flex flex-wrap gap-x-0.5 text-base leading-7">
          {explained.words.map((word, i) => (
            <button
              type="button"
              key={i}
              onMouseDown={keepFocus}
              onClick={() => {
                const bare = bareWord(word.text);
                if (!bare) return;
                setHeard(bare);
                void study.study(bare);
              }}
              title="Bấm để nghe"
              className={`cursor-pointer rounded px-0.5 hover:bg-[var(--brand-light)] ${focusRing} ${
                revealed
                  ? 'text-[var(--text-primary)]'
                  : word.status === 'wrong'
                    ? 'font-semibold text-rose-600 underline decoration-rose-400 decoration-2 underline-offset-4 dark:text-rose-300'
                    : word.status === 'correct'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-[var(--text-muted)]'
              }`}
            >
              {word.text}
              {!revealed && word.status === 'wrong' && <span className="sr-only"> (gõ sai)</span>}
              {!revealed && word.status === 'missing' && <span className="sr-only"> (chưa gõ)</span>}
            </button>
          ))}
        </p>
        {!revealed && !perfect && (
          <p className="text-xs text-[var(--text-muted)]">
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">Xanh</span> đúng
            {explained.mistakes.length > 0 && <> · <span className="font-semibold text-rose-600 dark:text-rose-300">Đỏ</span> gõ sai</>}
            {missed && <> · <span className="font-semibold">Xám</span> chưa gõ</>}
          </p>
        )}

        {heard && study.word === heard && (
          <p className="flex flex-wrap items-baseline gap-x-2 rounded-xl bg-[var(--brand-light)] px-3 py-1.5">
            <strong className="text-sm text-[var(--text-primary)]">{heard}</strong>
            <span className="text-sm text-[var(--text-secondary)]">{study.sound === undefined ? 'đang tra...' : study.sound?.ipa || 'chưa có phiên âm'}</span>
          </p>
        )}

        {!revealed && explained.mistakes.length > 0 && (
          <ul aria-label="Chỗ gõ sai" className="space-y-1">
            {explained.mistakes.map((m, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="text-[var(--text-secondary)] line-through decoration-rose-400">{m.typed}</span>
                <span aria-label="đúng là" className="text-[var(--text-muted)]">→</span>
                <strong className="text-[var(--text-primary)]">{m.right}</strong>
                {m.split && <span className="text-xs text-[var(--text-muted)]">viết liền</span>}
              </li>
            ))}
          </ul>
        )}
        {!revealed && explained.extra.length > 0 && (
          <p className="text-sm text-[var(--text-secondary)]">
            Gõ thừa:{' '}
            {explained.extra.map((w, i) => (
              <span key={i} className="mr-1.5 inline-block rounded-md bg-amber-100 px-1.5 font-medium text-amber-800 line-through dark:bg-amber-500/15 dark:text-amber-300">
                {w}
              </span>
            ))}
          </p>
        )}

        <div className="space-y-1 border-t border-[var(--border)] pt-3">
          <p className="text-xs font-semibold text-[var(--text-muted)]">Nghĩa tiếng Việt</p>
          {translation === undefined ? (
            <p className="text-sm text-[var(--text-muted)]">Đang dịch...</p>
          ) : translation === null ? (
            <p className="text-sm text-[var(--text-secondary)]">
              Chưa dịch được.{' '}
              <button type="button" onClick={onRetryTranslation} className="font-semibold text-[var(--brand-text)] hover:underline">
                Thử lại
              </button>
            </p>
          ) : (
            <p className="text-sm text-[var(--text-primary)]">{translation}</p>
          )}
        </div>
      </div>

      {/* mounted from the start, so the tab shows whether this sentence already has a note */}
      {note && (
        <div role="tabpanel" aria-labelledby="tab-note" hidden={tab !== 'note'} className="pt-3">
          <SentenceNote
            key={`${note.id}@${note.at}`}
            target={note}
            sentence={sentence}
            translation={translation}
            missedWords={explained.mistakes.map((m) => m.right)}
            onHasNote={setHasNote}
          />
        </div>
      )}

      {/* kept mounted while hidden, so the words are ready and counted when the tab is opened */}
      <div role="tabpanel" aria-labelledby="tab-words" hidden={tab !== 'words'} className="pt-2">
        <SentenceWords key={sentence} sentence={sentence} translation={translation} study={study} onCount={setWordCount} />
      </div>
    </div>
  );
}
