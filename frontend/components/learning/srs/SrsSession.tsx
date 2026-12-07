"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, RotateCcw, Trophy, Volume2 } from 'lucide-react';
import { myVocabApi, type MyVocabularyWord } from '@/lib/myVocabApi';
import { RATINGS, whenAgain } from '@/lib/vocabulary/srs';
import { getPrimaryReading } from '@/lib/languages';
import { timeId } from '@/lib/ids';
import { speakText, stopSpeech } from '../speechHelper';
import { Key, PracticeHeader, focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';

const TONES: Record<number, string> = {
  1: 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-500/15 dark:text-rose-200',
  2: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-500/15 dark:text-amber-200',
  3: 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-text)]',
  4: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200',
};

const splitList = (v?: string | null) => (v ?? '').split(/[=,;]+/).map((s) => s.trim()).filter(Boolean);

interface Unsaved {
  id: number;
  rating: number;
}

export function SrsSession({
  words,
  title,
  language,
  onExit,
  onAgain,
}: {
  words: MyVocabularyWord[];
  title: string;
  language: string;
  /** Back to the overview. */
  onExit: () => void;
  /** Start the next batch, when there is one. */
  onAgain?: () => void;
}) {
  const [queue, setQueue] = useState(words);
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  // The first answer to each word is the one that counts: later tries in the same session are practice.
  const [firstAnswers, setFirstAnswers] = useState<Record<number, number>>({});
  const [lastNote, setLastNote] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState<Unsaved[]>([]);
  const [finished, setFinished] = useState(false);
  const [xp, setXp] = useState<number | null>(null);
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const reported = useRef(false);

  const word = queue[position];

  const save = useCallback((id: number, rating: number, name: string) => {
    myVocabApi.recordWordStudy(id, rating).then(
      (updated) => {
        const when = whenAgain(updated.nextReviewAt, new Date());
        if (when) setLastNote(`"${name}" sẽ gặp lại ${when}.`);
      },
      () => setUnsaved((list) => [...list.filter((u) => u.id !== id), { id, rating }]),
    );
  }, []);

  /** Records the study time and XP once, for however many words were answered. */
  const report = useCallback(
    (answers: Record<number, number>) => {
      const ratings = Object.values(answers);
      if (reported.current || ratings.length === 0) return;
      reported.current = true;
      myVocabApi
        .completeStudySession({
          sessionId: timeId('srs'),
          mode: 'srs',
          language,
          totalWords: ratings.length,
          correctCount: ratings.filter((r) => r > 1).length,
          durationSeconds: Math.round((Date.now() - startedAt.current) / 1000),
        })
        .then((res) => setXp(res.xpEarned ?? 0))
        .catch(() => setXp(null));
    },
    [language],
  );

  const rate = (rating: number) => {
    if (!word || !flipped) return;
    stopSpeech();
    const counted = firstAnswers[word.id] === undefined;
    const answers = counted ? { ...firstAnswers, [word.id]: rating } : firstAnswers;
    if (counted) {
      setFirstAnswers(answers);
      save(word.id, rating, word.word);
    }
    const next = rating === 1 ? [...queue, word] : queue;
    setQueue(next);
    setFlipped(false);
    if (position + 1 < next.length) setPosition(position + 1);
    else {
      setFinished(true);
      report(answers);
    }
  };

  const speak = () => word && speakText(word.word, word.language || language);

  const exit = () => {
    stopSpeech();
    report(firstAnswers);
    onExit();
  };

  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const onControl = (e.target as HTMLElement | null)?.closest('button, a, input, select, textarea');
      if ((e.key === ' ' || e.key === 'Enter') && !onControl) {
        e.preventDefault();
        setFlipped(true);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        rate(Number(e.key));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => () => stopSpeech(), []);

  const warning = unsaved.length > 0 && (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      Chưa lưu được kết quả của {unsaved.length} từ.
      <button
        type="button"
        onClick={() => {
          const pending = unsaved;
          setUnsaved([]);
          pending.forEach((u) => save(u.id, u.rating, words.find((w) => w.id === u.id)?.word ?? ''));
        }}
        className={`rounded-full px-3 py-1 font-bold underline ${focusRing}`}
      >
        Lưu lại
      </button>
    </div>
  );

  if (finished) {
    const ratings = Object.values(firstAnswers);
    const forgotten = words.filter((w) => firstAnswers[w.id] === 1);
    const percent = ratings.length ? Math.round(((ratings.length - forgotten.length) / ratings.length) * 100) : 0;
    const stats = [
      { label: 'Từ đã ôn', value: ratings.length },
      { label: 'Tỷ lệ nhớ', value: `${percent}%` },
      { label: 'Điểm thưởng', value: xp === null ? '…' : `+${xp} XP` },
    ];
    return (
      <section aria-labelledby="srs-done" className="mx-auto w-full max-w-2xl animate-fade-up space-y-5 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 text-center md:p-8">
        <Trophy className="mx-auto h-10 w-10 text-[var(--brand)]" aria-hidden="true" />
        <h2 id="srs-done" className="text-xl font-extrabold text-[var(--text-primary)]">Hoàn thành phiên ôn tập</h2>
        <dl className="grid grid-cols-3 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl bg-[var(--bg-subtle)] p-3">
              <dd className="text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">{s.value}</dd>
              <dt className="text-xs font-semibold text-[var(--text-muted)]">{s.label}</dt>
            </div>
          ))}
        </dl>
        {warning}
        {forgotten.length > 0 && (
          <div className="text-left">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Từ vừa quên ({forgotten.length})</h3>
            <ul className="mt-2 max-h-56 divide-y divide-[var(--border)] overflow-y-auto rounded-2xl border border-[var(--border)]">
              {forgotten.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-[var(--text-primary)]">{w.word}</span>
                    <span className="block text-sm text-[var(--text-secondary)]">{w.meaning}</span>
                  </span>
                  <button type="button" onClick={() => speakText(w.word, w.language || language)} aria-label={`Nghe ${w.word}`} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${focusRing}`}>
                    <Volume2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onExit} className={quietButton}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Về trang ôn tập
          </button>
          {onAgain && (
            <button type="button" onClick={onAgain} className={primaryButton}>
              Ôn tiếp <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!word) return null;
  const synonyms = splitList(word.synonyms);
  const antonyms = splitList(word.antonyms);
  const reading = getPrimaryReading(word);

  return (
    <div className="mx-auto w-full max-w-2xl animate-fade-up space-y-4">
      <PracticeHeader title="Ôn tập ngắt quãng" subtitle={title} position={position} total={queue.length} onExit={exit} />
      <div role="progressbar" aria-label="Tiến độ phiên ôn" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={position} className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
        <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${(position / queue.length) * 100}%` }} />
      </div>
      {warning}

      <article className="space-y-5 rounded-[28px] border border-[var(--border)] bg-[var(--bg-card)] p-6 text-center shadow-[var(--shadow-md)] md:p-10">
        {word.partOfSpeech && <span className="inline-block rounded-full bg-[var(--bg-muted)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">{word.partOfSpeech}</span>}
        <div>
          <h2 className="break-words text-4xl font-extrabold tracking-tight text-[var(--text-primary)]">{word.word}</h2>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[var(--text-muted)]">
            {reading}
            <button type="button" onClick={speak} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--brand-light)] px-3 text-sm font-semibold text-[var(--brand-text)] ${focusRing}`}>
              <Volume2 className="h-4 w-4" /> Nghe
            </button>
          </p>
        </div>

        {flipped && (
          <div className="space-y-4 border-t border-[var(--border)] pt-5 text-left animate-fade-up">
            <p className="text-center text-xl font-bold text-[var(--text-primary)]">{word.meaning || 'Từ này chưa có nghĩa.'}</p>
            {word.example && (
              <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
                <p className="text-[var(--text-primary)]">{word.example}</p>
                {word.exampleTranslation && <p className="mt-1 text-sm text-[var(--text-secondary)]">{word.exampleTranslation}</p>}
              </div>
            )}
            {synonyms.length > 0 && <p className="text-sm text-[var(--text-secondary)]"><strong className="text-[var(--text-primary)]">Đồng nghĩa:</strong> {synonyms.join(', ')}</p>}
            {antonyms.length > 0 && <p className="text-sm text-[var(--text-secondary)]"><strong className="text-[var(--text-primary)]">Trái nghĩa:</strong> {antonyms.join(', ')}</p>}
            {word.notes && <p className="text-sm text-[var(--text-muted)]">Ghi chú: {word.notes}</p>}
          </div>
        )}

        {!flipped && (
          <button type="button" onClick={() => setFlipped(true)} className={primaryButton}>
            <Eye className="h-4 w-4" /> Hiện đáp án <Key onBrand>Space</Key>
          </button>
        )}
      </article>

      {flipped && (
        <div role="group" aria-label="Bạn nhớ từ này thế nào?" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RATINGS.map((r) => (
            <button key={r.value} type="button" onClick={() => rate(r.value)} className={`min-h-16 rounded-2xl border px-3 py-2 text-left transition hover:brightness-95 ${focusRing} ${TONES[r.value]}`}>
              <span className="flex items-center justify-between text-sm font-extrabold">
                {r.label} <Key>{r.value}</Key>
              </span>
              <span className="block text-xs opacity-80">{r.hint}</span>
            </button>
          ))}
        </div>
      )}
      <p role="status" className="min-h-5 text-center text-xs text-[var(--text-muted)]">{lastNote}</p>
    </div>
  );
}
