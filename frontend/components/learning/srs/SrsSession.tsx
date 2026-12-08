"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, Pencil, RotateCcw, Trophy, Volume2, X } from 'lucide-react';
import { myVocabApi, type MyVocabularyWord, type VocabularyFolder } from '@/lib/myVocabApi';
import { RATINGS, whenAgain } from '@/lib/vocabulary/srs';
import { getPrimaryReading } from '@/lib/languages';
import { timeId } from '@/lib/ids';
import { speakText, stopSpeech } from '../speechHelper';
import { WordModal } from '../my-vocabulary/WordModal';
import { Key, focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';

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

  // Words corrected during the session, shown in place of what was loaded.
  const [edits, setEdits] = useState<Record<number, MyVocabularyWord>>({});
  const [editor, setEditor] = useState<{ word: MyVocabularyWord; folders: VocabularyFolder[] } | null>(null);
  const queued = queue[position];
  const word = queued && (edits[queued.id] ?? queued);

  const openEditor = async () => {
    if (!word) return;
    stopSpeech();
    // the form starts over if its folders arrive later, so they are fetched first
    const folders = await myVocabApi.getFolders(word.language || language).then((r) => r.folders ?? [], () => []);
    setEditor({ word, folders });
  };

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
    if (finished || editor) return;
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
    const forgotten = words.filter((w) => firstAnswers[w.id] === 1).map((w) => edits[w.id] ?? w);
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
  const related = [
    { name: 'Từ đồng nghĩa', list: synonyms, tone: 'border-[var(--brand)]/20 bg-[var(--brand-light)] text-[var(--brand-text)]' },
    { name: 'Từ trái nghĩa', list: antonyms, tone: 'border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300' },
  ].filter((group) => group.list.length > 0);

  const listenButton = (
    <button type="button" onClick={speak} className={`inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 text-sm font-semibold text-[var(--brand-text)] shadow-xs ${focusRing}`}>
      <Volume2 className="h-4 w-4" aria-hidden="true" /> Nghe phát âm
    </button>
  );
  const partOfSpeech = word.partOfSpeech && <span className="rounded-lg border border-[var(--brand)]/20 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[var(--brand-text)]">{word.partOfSpeech}</span>;
  const editButton = (
    <button type="button" onClick={openEditor} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--bg-card)]/70 px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${focusRing}`}>
      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Sửa từ
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-5xl animate-fade-up space-y-4">
      <header className="flex items-center gap-4">
        <h1 className="sr-only">Ôn tập ngắt quãng: {title}</h1>
        <button type="button" onClick={exit} aria-label="Thoát" title="Thoát" className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <div role="progressbar" aria-label="Tiến độ phiên ôn" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={position + 1} className="mx-auto h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[var(--bg-muted)]">
          <div className="h-full rounded-full bg-[var(--brand)] transition-all" style={{ width: `${((position + 1) / queue.length) * 100}%` }} />
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-[var(--text-secondary)]">{position + 1} / {queue.length}</span>
      </header>
      {warning}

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
              <p className={label}>Nghĩa tiếng Việt</p>
              <p className="mt-1.5 break-words text-2xl font-bold leading-snug text-[var(--text-primary)]">{word.meaning || 'Từ này chưa có nghĩa.'}</p>
            </div>
            {word.example && (
              <div>
                <p className={label}>Ví dụ trong ngữ cảnh</p>
                <div className="mt-2 rounded-r-lg border-l-[3px] border-[var(--brand)] bg-[var(--bg-subtle)] px-4 py-2">
                  <p className="font-semibold text-[var(--text-primary)]">{marked(word.example, word.word)}</p>
                  {word.exampleTranslation && <p className="mt-1 text-sm text-[var(--text-secondary)]">{word.exampleTranslation}</p>}
                </div>
              </div>
            )}
            {word.notes && (
              <div>
                <p className={label}>Ghi chú</p>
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
              <Eye className="h-4 w-4" aria-hidden="true" /> Hiện đáp án <Key onBrand>Space</Key>
            </button>
          ) : (
            <div role="group" aria-label="Bạn nhớ từ này thế nào?" className="grid w-full max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              {RATINGS.map((r) => (
                <button key={r.value} type="button" onClick={() => rate(r.value)} className={`rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2 text-left shadow-xs transition hover:border-[var(--brand)] ${focusRing}`}>
                  <span className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${DOTS[r.value]}`} />
                    {r.label}
                    <span className="ml-auto"><Key>{r.value}</Key></span>
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">{r.hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <p role="status" className="mt-2 min-h-5 text-center text-xs text-[var(--text-secondary)]">{lastNote}</p>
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
