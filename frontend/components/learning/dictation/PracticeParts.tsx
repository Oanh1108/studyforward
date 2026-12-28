"use client";

/** Pieces of the practice screen shared by TOEIC and YouTube lessons. */

import React, { useState } from 'react';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import type { WordComparison } from '@/lib/speechAudio';
import { bareWord } from '@/lib/dictation/words';
import { PASS_SCORE } from '@/lib/dictation/progress';
import { explainMistakes, heardAs } from '@/lib/dictation/mistakes';
import { useT } from '@/lib/i18n/useT';
import type { Vars } from '@/lib/i18n';
import { SentenceWords, keepFocus, useWordStudy } from './SentenceWords';
import { SentenceNote, type NoteTarget } from './SentenceNote';

/** Translates TOEIC subtitles like "Part 1 · Mô tả tranh · Câu 1" or "Part 2 · Hỏi – đáp · cả phần". */
export function translateSubtitle(subtitle: string, t: (vi: string, vars?: Vars) => string): string {
  return subtitle
    .split(' · ')
    .map((part) => {
      const m = part.match(/^Câu\s+(.+)$/);
      if (m) return t('Câu {n}', { n: m[1] });
      return t(part);
    })
    .join(' · ');
}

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

export function PracticeHeader({ title, subtitle, position, total, onExit, children }: { title: string; subtitle?: string; position: number; total: number; onExit: () => void; children?: React.ReactNode }) {
  const t = useT();
  return (
    <header className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
      <button type="button" onClick={onExit} aria-label={t('Thoát')} title={t('Thoát')} className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-extrabold tracking-tight text-[var(--text-primary)] md:text-lg">{title}</h1>
        {subtitle && <p className="text-xs text-[var(--text-secondary)] sm:truncate">{translateSubtitle(subtitle, t)}</p>}
      </div>
      {children && <div className="order-last flex basis-full justify-end sm:order-none sm:basis-auto">{children}</div>}
      <p className="shrink-0 rounded-full bg-[var(--brand-light)] px-3 py-1.5 text-sm font-bold tabular-nums text-[var(--brand-text)]" aria-label={t('Đoạn {current} trên {total}', { current: position + 1, total })}>
        {position + 1}<span className="font-semibold opacity-70">/{total}</span>
      </p>
    </header>
  );
}

/** Above this many sentences, one mark each would be too thin to see (or vanish on a phone). */
const MAX_MARKS = 24;

/** One mark per sentence for a short session, one continuous bar for a long one. */
/** The buttons of a two-column practice card: held at the foot of the left column, so they are always in one place. */
export const actionsCell = 'px-5 pb-5 pt-4 md:px-8 md:pb-6 lg:sticky lg:bottom-0 lg:col-start-1 lg:row-start-3 lg:self-end lg:rounded-bl-[28px] lg:bg-[var(--bg-card)]';

export function ProgressTrack({
  scores,
  current,
  onSelect,
}: {
  scores: (number | undefined)[];
  current: number;
  onSelect?: (index: number) => void;
}) {
  const t = useT();
  const tone = (score: number | undefined, i: number) =>
    // the one being done is only tinted: full colour means done
    score === undefined ? (i === current ? 'bg-[#8C2332]/35' : 'bg-[#EFE4E4]') : score >= 100 ? 'bg-[#15803D]' : 'bg-amber-400';

  if (scores.length <= MAX_MARKS) {
    return (
      <ol className="flex gap-1.5" aria-label={t('Tiến độ bài luyện')}>
        {scores.map((score, i) => (
          <li key={i} className="flex-1">
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(i)}
                aria-label={t('Chuyển sang đoạn {n}', { n: i + 1 })}
                aria-current={i === current ? 'step' : undefined}
                className={`block h-1.5 w-full cursor-pointer rounded-full transition-colors duration-300 ${tone(score, i)} ${
                  i === current ? 'ring-2 ring-[#8C2332] ring-offset-2 ring-offset-white' : 'hover:opacity-80'
                } ${focusRing}`}
              />
            ) : (
              <span
                className={`block h-1.5 w-full rounded-full transition-colors duration-300 ${tone(score, i)} ${
                  i === current ? 'ring-2 ring-[#8C2332] ring-offset-2 ring-offset-white' : ''
                }`}
                aria-current={i === current ? 'step' : undefined}
              />
            )}
          </li>
        ))}
      </ol>
    );
  }
  const answered = scores.filter((s) => s !== undefined).length;
  return (
    <div role="progressbar" aria-label={t('Tiến độ bài luyện')} aria-valuemin={0} aria-valuemax={scores.length} aria-valuenow={answered} className="h-1.5 overflow-hidden rounded-full bg-[#EFE4E4]">
      <div className="h-full rounded-full bg-[#8C2332] transition-all" style={{ width: `${(answered / scores.length) * 100}%` }} />
    </div>
  );
}

/** The score of a sentence read aloud. The sentence itself is marked where it is shown, above the microphone. */
function SpokenVerdict({ result, heard }: { result: WordComparison; heard: string }) {
  const t = useT();
  const { swaps, unheard, extra } = heardAs(result);
  const passed = result.score >= PASS_SCORE;
  const perfect = result.score === 100 && result.extra.length === 0;
  const tone = passed ? '#10b981' : '#d97706';
  // not one word matched: listing the whole sentence as "heard as oh" helps nobody
  const nothing = result.score === 0;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 rounded-2xl border border-[#E5C6CA] bg-white p-4 shadow-2xs dark:border-[var(--border)] dark:bg-[var(--bg-subtle)]">
        <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${tone} ${result.score}%, #E5C6CA 0)` }}>
          <span className="grid h-[66px] w-[66px] place-items-center rounded-full bg-[var(--bg-card)] text-xl font-extrabold tabular-nums text-[var(--text-primary)]">{result.score}%</span>
        </span>
        <div className="min-w-0">
          <p role="status" className="text-base font-extrabold text-[var(--text-primary)]">
            {nothing ? t('Máy chưa nghe được câu này') : perfect ? t('Đọc chính xác!') : passed ? t('Đọc được rồi') : t('Cần đọc lại')}
          </p>
          <p className="text-sm text-[var(--text-secondary)]">
            {t('Máy nghe được:')} <span lang="en" className="font-medium text-[var(--text-primary)]">{heard}</span>
          </p>
          {nothing && <p className="text-sm text-[var(--text-secondary)]">{t('Đọc to, gần mic hơn rồi thử lại.')}</p>}
        </div>
      </div>
      {!nothing && (swaps.length > 0 || unheard.length > 0 || extra.length > 0) && (
        <ul aria-label={t('Chỗ đọc chưa đúng')} className="space-y-1 text-sm text-[var(--text-secondary)]">
          {swaps.map((m, i) => (
            <li key={i}>
              <strong lang="en" className="text-[var(--text-primary)]">{m.right}</strong> → {t('máy nghe thành')} <span lang="en" className="font-semibold text-amber-800 dark:text-amber-300">“{m.heard}”</span>
            </li>
          ))}
          {unheard.length > 0 && (
            <li>
              {t('Chưa nghe rõ:')} <strong lang="en" className="text-[var(--text-primary)]">{unheard.join(', ')}</strong>
            </li>
          )}
          {extra.length > 0 && (
            <li>
              {t('Đọc thừa:')} <span lang="en" className="font-semibold text-amber-800 dark:text-amber-300">{extra.join(', ')}</span>
            </li>
          )}
        </ul>
      )}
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
  spoken = false,
  echo = false,
}: {
  result: WordComparison;
  /** Where a note about this sentence is kept; without it there is no note tab. */
  note?: NoteTarget;
  /** No box of its own, for use directly on a card. */
  plain?: boolean;
  /** What the learner typed; empty when they asked for the answer. */
  typed: string;
  /** The sentence was read aloud (shadowing), so the wording is about speaking. */
  spoken?: boolean;
  /** Also repeat what was typed or heard, under the right sentence. */
  echo?: boolean;
  /** undefined while loading, null when it failed */
  translation: string | null | undefined;
  onRetryTranslation: () => void;
}) {
  const t = useT();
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
      <div role="tablist" aria-label={t('Sau khi chấm')} className={`flex gap-4 border-b border-[var(--border)] ${plain ? 'sticky top-0 z-10 bg-[var(--bg-card)]' : 'pt-1'}`}>
        {([['result', t('Kết quả')], ['words', t('Từ vựng')], ...(note ? ([['note', t('Ghi chú')]] as const) : [])] as const).map(([id, name]) => (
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
            {id === 'note' && hasNote && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" aria-label={t('đã có ghi chú')} />}
            {id === 'words' &&
              (wordCount === null ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--text-muted)]" aria-label={t('Đang tải từ vựng')} />
              ) : (
                <span className="rounded-full bg-[var(--brand-light)] px-1.5 text-xs tabular-nums text-[var(--brand-text)]">{wordCount}</span>
              ))}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-labelledby="tab-result" hidden={tab !== 'result'} className="space-y-3 pt-3">
        {spoken ? <SpokenVerdict result={result} heard={typed.trim()} /> : (
        <>
        <p role="status" className={`flex items-center gap-2 text-sm font-bold ${perfect ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-primary)]'}`}>
          {perfect ? <Check className="h-4 w-4" /> : null}
          {perfect ? t('Chính xác hoàn toàn!') : revealed ? t('Đáp án') : result.score === 100 ? (spoken ? t('Đủ các từ, nhưng bạn đọc thừa {n} từ', { n: result.extra.length }) : t('Đủ các từ, nhưng bạn gõ thừa {n} từ', { n: result.extra.length })) : (spoken ? t('Bạn đọc đúng {score}% số từ', { score: result.score }) : t('Bạn nghe đúng {score}% số từ', { score: result.score }))}
        </p>

        <div className="flex flex-wrap gap-1.5">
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
              title={t('Bấm để nghe')}
              className={`cursor-pointer rounded-lg px-2 py-1 text-sm font-semibold transition-colors ${focusRing} ${
                revealed
                  ? 'bg-zinc-100 text-zinc-900 hover:bg-[#F8E7E9]'
                  : word.status === 'wrong'
                    ? 'bg-rose-50 text-rose-700 line-through decoration-rose-500 decoration-2'
                    : word.status === 'correct'
                      ? 'bg-[#E6F4EC] text-[#146C32] hover:brightness-95'
                      : 'bg-[#FDF1D6] text-[#9A5B00] hover:brightness-95'
              }`}
            >
              {word.text}
              {!revealed && word.status === 'wrong' && <span className="sr-only"> ({spoken ? t('đọc khác') : t('gõ sai')})</span>}
              {!revealed && word.status === 'missing' && <span className="sr-only"> ({spoken ? t('chưa nghe rõ') : t('chưa gõ')})</span>}
            </button>
          ))}
        </div>
        {!revealed && !perfect && (
          <p className="mt-2.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500">
            <span className="font-semibold text-emerald-700">{t('Xanh đúng')}</span>
            {explained.mistakes.length > 0 && (
              <>
                <span aria-hidden="true">•</span>
                <span className="font-semibold text-rose-600">{spoken ? t('Đỏ đọc khác') : t('Đỏ gõ sai')}</span>
              </>
            )}
            {missed && (
              <>
                <span aria-hidden="true">•</span>
                <span className="font-semibold text-amber-700">{spoken ? t('Cam chưa nghe rõ') : t('Cam chưa gõ')}</span>
              </>
            )}
          </p>
        )}

        {heard && study.word === heard && (
          <p className="flex flex-wrap items-baseline gap-x-2 rounded-xl bg-[var(--brand-light)] px-3 py-1.5">
            <strong className="text-sm text-[var(--text-primary)]">{heard}</strong>
            <span className="text-sm text-[var(--text-secondary)]">{study.sound === undefined ? t('đang tra...') : study.sound?.ipa || t('chưa có phiên âm')}</span>
          </p>
        )}

        {!revealed && explained.mistakes.length > 0 && (
          <ul aria-label={spoken ? t('Chỗ đọc sai') : t('Chỗ gõ sai')} className="space-y-1">
            {explained.mistakes.map((m, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="text-[var(--text-secondary)] line-through decoration-rose-400">{m.typed}</span>
                <span aria-label={t('đúng là')} className="text-[var(--text-muted)]">→</span>
                <strong className="text-[var(--text-primary)]">{m.right}</strong>
                {m.split && !spoken && <span className="text-xs text-[var(--text-muted)]">{t('viết liền')}</span>}
              </li>
            ))}
          </ul>
        )}
        {!revealed && explained.extra.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-[var(--text-secondary)]">
            <span>{spoken ? t('Đọc thừa') : t('Gõ thừa')}:</span>
            {explained.extra.map((w, i) => (
              <span
                key={i}
                className="inline-block rounded bg-rose-50 px-1.5 py-0.5 text-sm font-medium text-rose-600 line-through"
              >
                {w}
              </span>
            ))}
          </div>
        )}

        {echo && typed.trim() && (
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {spoken ? t('Máy nghe được') : t('Câu bạn đã gõ')}
            </p>
            <p className="mt-1 text-sm font-medium text-zinc-800">{typed.trim()}</p>
          </div>
        )}

        </>
        )}

        <div className="space-y-1 border-t border-[var(--border)] pt-3">
          <p className="text-xs font-semibold text-[var(--text-muted)]">{t('Nghĩa tiếng Việt')}</p>
          {translation === undefined ? (
            <p className="text-sm text-[var(--text-muted)]">{t('Đang dịch...')}</p>
          ) : translation === null ? (
            <p className="text-sm text-[var(--text-secondary)]">
              {t('Chưa dịch được.')}{' '}
              <button type="button" onClick={onRetryTranslation} className="font-semibold text-[var(--brand-text)] hover:underline">
                {t('Thử lại')}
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
            missedWords={explained.mistakes.flatMap((m) => m.right.split(' '))}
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
