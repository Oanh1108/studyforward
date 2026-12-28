"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, Pencil, RotateCcw, Trophy, Undo2, Volume2, X } from 'lucide-react';
import { myVocabApi, type MyVocabularyWord, type VocabularyFolder, type WordSchedulePreview, type WordScheduleSnapshot } from '@/lib/myVocabApi';
import { RATINGS, afterAnswer, bumpDaily, formatInterval, kindOf, pickNext, remaining, unbumpDaily, type CardKind, type Engine } from '@/lib/vocabulary/srs';
import { getPrimaryReading } from '@/lib/languages';
import { timeId } from '@/lib/ids';
import { speakText, stopSpeech } from '../speechHelper';
import { WordModal } from '../my-vocabulary/WordModal';
import { Key, focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { useT } from '@/lib/i18n/useT';

/** The colour that tells the four answers apart. */
const DOTS: Record<number, string> = { 1: 'bg-rose-500', 2: 'bg-amber-500', 3: 'bg-blue-500', 4: 'bg-emerald-500' };

const label = 'text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]';

/** The example sentence with the word being learnt picked out. */
function marked(sentence: string, word: string) {
  if (!word.trim()) return sentence;
  const pattern = new RegExp(`(${word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return sentence.split(pattern).map((part, i) =>
    i % 2 ? <mark key={i} className="rounded-md bg-[var(--brand-light)] px-1 font-bold text-[var(--brand-text)]">{part}</mark> : part,
  );
}

const splitList = (v?: string | null) => (v ?? '').split(/[=,;]+/).map((s) => s.trim()).filter(Boolean);

interface Unsaved {
  id: number;
  rating: number;
}

/** What it takes to take an answer back: the screen as it was, and the schedule the server had before. */
interface Step {
  id: number;
  rating: number;
  engine: Engine<MyVocabularyWord>;
  current: { word: MyVocabularyWord; kind: CardKind };
  firstAnswers: Record<number, number>;
  counted: boolean;
  /** Resolves to the schedule before the answer, or null when the answer never reached the server. */
  request: Promise<WordScheduleSnapshot | null>;
}

const ANSWERS = ['again', 'hard', 'good', 'easy'] as const;

/** The three numbers Anki shows over a card: new words, words in their steps, reviews. */
const COUNTS: { key: 'fresh' | 'learning' | 'reviews'; kind: CardKind; tone: string; name: string }[] = [
  { key: 'fresh', kind: 'new', tone: 'text-sky-600 dark:text-sky-400', name: 'Mới' },
  { key: 'learning', kind: 'learning', tone: 'text-rose-600 dark:text-rose-400', name: 'Đang học' },
  { key: 'reviews', kind: 'review', tone: 'text-emerald-600 dark:text-emerald-400', name: 'Ôn' },
];

export function SrsSession({
  learning,
  base,
  title,
  language,
  onExit,
  onAgain,
}: {
  /** Words in their minute-long steps that are already due. */
  learning: MyVocabularyWord[];
  /** The reviews, then the new words, in the order to show them. */
  base: MyVocabularyWord[];
  title: string;
  language: string;
  /** Back to the overview. */
  onExit: () => void;
  /** Start the next batch, when there is one. */
  onAgain?: () => void;
}) {
  const t = useT();
  const words = React.useMemo(() => [...learning, ...base], [learning, base]);
  // What is waiting, and the card on screen. A word forgotten comes back after its step, as in Anki.
  const [engine, setEngine] = useState<Engine<MyVocabularyWord>>(() => ({
    base,
    learning: learning.map((word) => ({ word, dueAt: new Date(word.nextReviewAt ?? 0).getTime() })),
  }));
  const [current, setCurrent] = useState<{ word: MyVocabularyWord; kind: CardKind } | null>(() => {
    const first = pickNext({ base, learning: learning.map((word) => ({ word, dueAt: new Date(word.nextReviewAt ?? 0).getTime() })) }, Date.now());
    return first && { word: first.word, kind: first.from === 'learning' ? 'learning' : kindOf(first.word) };
  });
  const [flipped, setFlipped] = useState(false);
  // How each word was first answered: that is what the summary and the XP are about
  const [firstAnswers, setFirstAnswers] = useState<Record<number, number>>({});
  const [unsaved, setUnsaved] = useState<Unsaved[]>([]);
  const [finished, setFinished] = useState(false);
  const [history, setHistory] = useState<Step[]>([]);
  const [undoFailed, setUndoFailed] = useState(false);
  const [xp, setXp] = useState<number | null>(null);
  // when each answer would bring the shown word back, asked of the server so it is exactly what the answer then does
  const [previewed, setPreviewed] = useState<{ card: unknown; schedule: WordSchedulePreview } | null>(null);
  const saving = useRef(new Map<number, Promise<unknown>>());
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const reported = useRef(false);

  // Words corrected during the session, shown in place of what was loaded.
  const [edits, setEdits] = useState<Record<number, MyVocabularyWord>>({});
  const [editor, setEditor] = useState<{ word: MyVocabularyWord; folders: VocabularyFolder[] } | null>(null);
  const queued = current?.word;
  const word = queued && (edits[queued.id] ?? queued);

  const openEditor = async () => {
    if (!word) return;
    stopSpeech();
    // the form starts over if its folders arrive later, so they are fetched first
    const folders = await myVocabApi.getFolders(word.language || language).then((r) => r.folders ?? [], () => []);
    setEditor({ word, folders });
  };

  const save = useCallback((id: number, rating: number): Promise<WordScheduleSnapshot | null> => {
    const request = myVocabApi
      .recordWordStudy(id, rating)
      .then((saved) => saved.previous ?? null)
      .catch(() => {
        setUnsaved((list) => [...list.filter((u) => u.id !== id), { id, rating }]);
        return null;
      });
    saving.current.set(id, request);
    return request;
  }, []);

  // The intervals under the buttons. A word that just came back for its next step must be asked about only after
  // its last answer reached the server, or the answer would be worked out from the old step.
  useEffect(() => {
    if (!current) return;
    let alive = true;
    Promise.resolve(saving.current.get(current.word.id))
      .then(() => myVocabApi.previewWordSchedule(current.word.id))
      .then((schedule) => alive && setPreviewed({ card: current, schedule }), () => {});
    return () => {
      alive = false;
    };
  }, [current]);
  // only the preview of the card on screen: the same word coming back for its next step has a new one
  const preview = previewed && previewed.card === current ? previewed.schedule : null;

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
    if (!word || !current || !flipped) return;
    stopSpeech();
    const now = Date.now();
    // every answer is saved: the steps (1m, 10m) are only worked through if each one reaches the server
    const request = save(word.id, rating);

    const first = firstAnswers[word.id] === undefined;
    setHistory((list) => [...list, { id: word.id, rating, engine, current, firstAnswers, counted: first, request }]);
    setUndoFailed(false);
    const answers = first ? { ...firstAnswers, [word.id]: rating } : firstAnswers;
    if (first) {
      setFirstAnswers(answers);
      // today's limit counts new words and reviews once each, not their steps
      bumpDaily(typeof window === 'undefined' ? undefined : window.localStorage, language, current.kind, new Date());
    }

    const outcome = preview?.[ANSWERS[rating - 1]];
    // without the preview a forgotten word still comes back shortly, as the 1-minute step would
    const next = outcome ? { due: new Date(outcome.due).getTime(), state: outcome.state } : rating === 1 ? { due: now + 60000, state: 1 } : null;
    const after = pickNext(afterAnswer(engine, current.word, next, now), now);
    setFlipped(false);
    if (after) {
      setEngine(after.engine);
      setCurrent({ word: after.word, kind: after.from === 'learning' ? 'learning' : kindOf(after.word) });
    } else {
      setCurrent(null);
      setFinished(true);
      report(answers);
    }
  };

  /** Ctrl+Z: puts the last answer back, on screen and on the server, as in Anki. */
  const undo = () => {
    const last = history[history.length - 1];
    if (!last || finished) return;
    stopSpeech();
    setHistory((list) => list.slice(0, -1));
    setEngine(last.engine);
    setCurrent(last.current);
    setFirstAnswers(last.firstAnswers);
    setFlipped(true);
    if (last.counted) unbumpDaily(typeof window === 'undefined' ? undefined : window.localStorage, language, last.current.kind, new Date());
    const undone = last.request.then(async (previous) => {
      if (previous) await myVocabApi.undoWordStudy(last.id, previous);
      // an answer that never reached the server has nothing to take back there, and nothing left to retry
      else setUnsaved((list) => list.filter((u) => !(u.id === last.id && u.rating === last.rating)));
    });
    // the next preview of this word waits for the server to be back at the old schedule
    saving.current.set(last.id, undone.catch(() => setUndoFailed(true)));
  };

  const speak = () => word && speakText(word.word, word.language || language);

  const exit = () => {
    stopSpeech();
    report(firstAnswers);
    onExit();
  };

  useEffect(() => {
    if (finished || editor) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (history.length === 0) return;
        e.preventDefault();
        undo();
        return;
      }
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
      {t('Chưa lưu được kết quả của {count} từ.', { count: unsaved.length })}
      <button
        type="button"
        onClick={() => {
          const pending = unsaved;
          setUnsaved([]);
          pending.forEach((u) => save(u.id, u.rating));
        }}
        className={`rounded-full px-3 py-1 font-bold underline ${focusRing}`}
      >
        {t('Lưu lại')}
      </button>
    </div>
  );

  if (finished) {
    const ratings = Object.values(firstAnswers);
    const forgotten = words.filter((w) => firstAnswers[w.id] === 1).map((w) => edits[w.id] ?? w);
    const percent = ratings.length ? Math.round(((ratings.length - forgotten.length) / ratings.length) * 100) : 0;
    const stats = [
      { label: t('Từ đã ôn'), value: ratings.length },
      { label: t('Tỷ lệ nhớ'), value: `${percent}%` },
      { label: t('Điểm thưởng'), value: xp === null ? '…' : `+${xp} XP` },
    ];
    return (
      <section aria-labelledby="srs-done" className="mx-auto w-full max-w-2xl animate-fade-up space-y-5 rounded-[24px] border border-[var(--border)] bg-[var(--bg-card)] p-5 text-center md:p-8">
        <Trophy className="mx-auto h-10 w-10 text-[var(--brand)]" aria-hidden="true" />
        <h2 id="srs-done" className="text-xl font-extrabold text-[var(--text-primary)]">{t('Hoàn thành phiên ôn tập')}</h2>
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
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{t('Từ vừa quên ({count})', { count: forgotten.length })}</h3>
            <ul className="mt-2 max-h-56 divide-y divide-[var(--border)] overflow-y-auto rounded-2xl border border-[var(--border)]">
              {forgotten.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-[var(--text-primary)]">{w.word}</span>
                    <span className="block text-sm text-[var(--text-secondary)]">{w.meaning}</span>
                  </span>
                  <button type="button" onClick={() => speakText(w.word, w.language || language)} aria-label={t('Nghe {word}', { word: w.word })} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--brand-text)] hover:bg-[var(--brand-light)] ${focusRing}`}>
                    <Volume2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onExit} className={quietButton}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t('Về trang ôn tập')}
          </button>
          {onAgain && (
            <button type="button" onClick={onAgain} className={primaryButton}>
              {t('Ôn tiếp')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!word) return null;
  const answered = Object.keys(firstAnswers).length;
  // the card on screen belongs to its own count, as it does in Anki
  const waiting = remaining(engine);
  const own = COUNTS.find((c) => c.kind === current?.kind)?.key;
  const left = own ? { ...waiting, [own]: waiting[own] + 1 } : waiting;
  const synonyms = splitList(word.synonyms);
  const antonyms = splitList(word.antonyms);
  const reading = getPrimaryReading(word);
  const related = [
    { name: t('Từ đồng nghĩa'), list: synonyms, tone: 'border-[var(--brand)]/20 bg-[var(--brand-light)] text-[var(--brand-text)]' },
    { name: t('Từ trái nghĩa'), list: antonyms, tone: 'border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300' },
  ].filter((group) => group.list.length > 0);

  const listenButton = (
    <button type="button" onClick={speak} className={`inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-semibold text-[var(--brand-text)] shadow-xs ${focusRing}`}>
      <Volume2 className="h-4 w-4" aria-hidden="true" /> {t('Nghe phát âm')}
    </button>
  );
  const partOfSpeech = word.partOfSpeech && <span className="rounded-lg border border-[var(--brand)]/20 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[var(--brand-text)]">{word.partOfSpeech}</span>;
  const editButton = (
    <button type="button" onClick={openEditor} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--bg-card)]/70 px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${focusRing}`}>
      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> {t('Sửa từ')}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up space-y-4">
      <header className="flex items-center gap-4">
        <h1 className="sr-only">{t('Ôn tập ngắt quãng: {title}', { title })}</h1>
        <button type="button" onClick={exit} aria-label={t('Thoát')} title={t('Thoát')} className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <div role="progressbar" aria-label={t('Tiến độ phiên ôn')} aria-valuemin={0} aria-valuemax={words.length} aria-valuenow={answered} className="mx-auto h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[var(--bg-muted)]">
          <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${words.length ? (answered / words.length) * 100 : 0}%` }} />
        </div>
        <button
          type="button"
          onClick={undo}
          disabled={history.length === 0}
          aria-label={t('Hoàn tác')}
          title={`${t('Hoàn tác')} (Ctrl+Z)`}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:pointer-events-none disabled:opacity-40 ${focusRing}`}
        >
          <Undo2 className="h-5 w-5" aria-hidden="true" />
        </button>
        <dl aria-label={t('Còn lại')} className="flex shrink-0 items-center gap-3 text-sm font-extrabold tabular-nums">
          {COUNTS.map((c) => (
            <div key={c.key} className="flex items-center gap-1">
              <dt className="sr-only">{t(c.name)}</dt>
              <dd className={`${c.tone} ${current?.kind === c.kind ? 'underline decoration-2 underline-offset-4' : ''}`} title={t(c.name)}>{left[c.key]}</dd>
            </div>
          ))}
        </dl>
      </header>
      {warning}
      {undoFailed && (
        <div role="alert" className="rounded-2xl bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          {t('Chưa hoàn tác được trên máy chủ. Kiểm tra mạng rồi thử lại.')}
        </div>
      )}

      {/* the word on the left, what it means on the right; before the answer the word has the whole card */}
      <article className={`grid overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-md)] md:min-h-96 ${flipped ? 'md:grid-cols-2' : ''}`}>
        <div className={`flex min-h-72 flex-col justify-between gap-6 bg-gradient-to-br from-[var(--bg-subtle)] to-[var(--brand-light)] p-6 md:p-9 ${flipped ? 'border-b border-[var(--border)] md:border-b-0 md:border-r' : 'items-center text-center'}`}>
          <div className="flex w-full items-start justify-between gap-3">
            <span>{partOfSpeech}</span>
            {editButton}
          </div>
          <div className="min-w-0 max-w-full">
            <h2 className="break-words text-4xl font-bold tracking-tight text-[var(--text-primary)] md:text-5xl">{word.word}</h2>
            {reading && <p className="mt-2 break-words text-lg text-[var(--text-secondary)]">{reading}</p>}
          </div>
          <div>{listenButton}</div>
        </div>

        {flipped && (
          <div className="flex min-w-0 animate-fade-up flex-col justify-between gap-3 p-6 md:px-8 md:py-5">
            <div>
              <p className={label}>{t('Nghĩa tiếng Việt')}</p>
              <p className="mt-1.5 break-words text-2xl font-bold leading-snug text-[var(--text-primary)]">{word.meaning || t('Từ này chưa có nghĩa.')}</p>
            </div>
            {word.example && (
              <div>
                <p className={label}>{t('Ví dụ trong ngữ cảnh')}</p>
                <div className="mt-2 rounded-r-lg border-l-[3px] border-[var(--brand)] bg-[var(--bg-subtle)] px-4 py-2">
                  <p className="font-semibold text-[var(--text-primary)]">{marked(word.example, word.word)}</p>
                  {word.exampleTranslation && <p className="mt-1 text-sm text-[var(--text-secondary)]">{word.exampleTranslation}</p>}
                </div>
              </div>
            )}
            {word.notes && (
              <div>
                <p className={label}>{t('Ghi chú')}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-[var(--text-primary)]">{word.notes}</p>
              </div>
            )}
            {related.length > 0 && (
              <div className="grid gap-4 border-t border-[var(--border)] pt-3 sm:grid-cols-2">
                {related.map((group) => (
                  <div key={group.name}>
                    <p className={label}>{group.name}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {group.list.map((item) => <span key={item} className={`rounded-full border px-3 py-0.5 text-sm font-medium ${group.tone}`}>{item}</span>)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </article>

      <div>
        <div className="flex justify-center">
          {!flipped ? (
            <button type="button" onClick={() => setFlipped(true)} className={`${primaryButton} !px-10`}>
              <Eye className="h-4 w-4" aria-hidden="true" /> {t('Hiện đáp án')} <Key onBrand>Space</Key>
            </button>
          ) : (
            <div role="group" aria-label={t('Bạn nhớ từ này thế nào?')} className="grid w-full max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              {RATINGS.map((r) => {
                const outcome = preview?.[ANSWERS[r.value - 1]];
                return (
                  <button key={r.value} type="button" onClick={() => rate(r.value)} className={`rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2 text-left shadow-xs transition hover:border-[var(--brand)] ${focusRing}`}>
                    <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${DOTS[r.value]}`} />
                      {t(r.label)}
                      <span className="ml-auto"><Key>{r.value}</Key></span>
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                      {outcome ? formatInterval(new Date(outcome.due).getTime() - Date.now()) : '…'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {editor && (
        <WordModal
          isOpen
          onClose={() => setEditor(null)}
          wordToEdit={editor.word}
          folders={editor.folders}
          activeFolderId={editor.word.folderId ?? null}
          onSuccess={(updated) => setEdits((all) => ({ ...all, [updated.id]: { ...editor.word, ...updated } }))}
        />
      )}
    </div>
  );
}
