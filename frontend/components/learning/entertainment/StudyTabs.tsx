"use client";

import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, Check, ChevronLeft, ChevronRight, Loader2, Play, RefreshCw, RotateCcw, Turtle, Volume2, X } from 'lucide-react';
import type { TranscriptSegment } from '@/lib/youtubeUtils';
import { myVocabApi, type VideoWord } from '@/lib/myVocabApi';
import { folderNamed } from '@/lib/vocabulary/namedFolder';
import { clock, diffAnswer, hasWords, makeGaps, makeQuiz, sameWord, type Question } from '@/lib/entertainment/watch';
import { PASS_SCORE, ShadowingPanel } from '../listening/ShadowingPanel';
import { useWordStudy } from '../dictation/SentenceWords';
import type { Player } from './WatchView';
import type { VideoWords } from './useVideoWords';
import type { Translations } from './useTranslations';
import type { Practice } from './LineList';
import { quizDone, type QuizResult } from '@/lib/entertainment/practice';
import { FOLDER, focusRing, primary, quiet } from './ui';

const arrow = `flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--brand)] disabled:cursor-default disabled:opacity-30 disabled:hover:border-[var(--border)] ${focusRing}`;

function Stepper({ index, count, onGo }: { index: number; count: number; onGo: (i: number) => void }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <button type="button" onClick={() => onGo(index - 1)} disabled={index === 0} aria-label="Câu trước" className={arrow}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
      <p className="shrink-0 text-sm font-extrabold tabular-nums text-[var(--text-secondary)]">Câu {index + 1} / {count}</p>
      <div role="progressbar" aria-label="Vị trí câu trong video" aria-valuemin={1} aria-valuemax={count} aria-valuenow={index + 1} className="h-1.5 min-w-6 flex-1 overflow-hidden rounded-full bg-[var(--bg-muted)]">
        <div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${((index + 1) / count) * 100}%` }} />
      </div>
      <button type="button" onClick={() => onGo(index + 1)} disabled={index >= count - 1} aria-label="Câu sau" className={arrow}><ChevronRight className="h-4 w-4" aria-hidden /></button>
    </div>
  );
}

export function SpeakTab({ videoId, title, lines, song, player, translations, practice, onPractice }: { videoId: string; title: string; lines: TranscriptSegment[]; song?: boolean; player: Player; translations: Translations; practice: Practice; onPractice: (change: (now: Practice) => Practice) => void }) {
  // the video's list of lines shows the same place, so it is kept by the page around them
  const { index, reads, hard } = practice;
  const line = lines[index];
  const translation = translations.of(index);
  const go = (i: number) => {
    player.pause();
    onPractice((now) => ({ ...now, index: Math.min(lines.length - 1, Math.max(0, i)) }));
  };
  const speakLine = () => {
    player.pause();
    window.speechSynthesis?.cancel();
    if (typeof SpeechSynthesisUtterance === 'undefined') return;
    const utterance = new SpeechSynthesisUtterance(line.text);
    utterance.lang = 'en-US';
    window.speechSynthesis?.speak(utterance);
  };
  const read = reads[index];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
      <div className="flex shrink-0 flex-col gap-2">
        <Stepper index={index} count={lines.length} onGo={go} />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => player.playLine(index)} className={`${quiet} flex-1 whitespace-nowrap`}><Play className="h-4 w-4 shrink-0" aria-hidden /> {song ? 'Nghe câu hát' : 'Nghe mẫu'}</button>
          <button type="button" onClick={() => player.playLine(index, 0.75)} className={`${quiet} flex-1 whitespace-nowrap`}><Turtle className="h-4 w-4 shrink-0" aria-hidden /> Chậm</button>
          {song && <button type="button" onClick={speakLine} className={`${quiet} flex-1 whitespace-nowrap`}><Volume2 className="h-4 w-4 shrink-0" aria-hidden /> Giọng đọc</button>}
        </div>
      </div>
      <ShadowingPanel
        key={index}
        hideWords
        text={line.text}
        note={{ type: 'video', id: videoId, name: title, at: Math.floor(line.startTime) }}
        translation={translation}
        earlier={read === undefined ? undefined : read === null || read >= PASS_SCORE ? 100 : 0}
        compact={{ hard: !!hard[index], onToggleHard: () => onPractice((now) => ({ ...now, hard: { ...now.hard, [index]: !now.hard[index] } })), onPrevious: () => go(index - 1) }}
        isLast={index === lines.length - 1}
        modelSeconds={line.endTime - line.startTime}
        onPlayModel={() => player.playLine(index)}
        onStopModel={player.pause}
        onRecordingChange={(recording) => { if (recording) player.pause(); }}
        onMark={(_passed, score) => onPractice((now) => ({ ...now, reads: { ...now.reads, [index]: score ?? null } }))}
        onNext={() => go(index + 1)}
      />
    </div>
  );
}

/** Fill in the missing words of a line, as with the words of a song. */
export function FillTab({ lines, start, player, results, onResult }: { lines: TranscriptSegment[]; start: number; player: Player; results: Record<number, boolean>; onResult: (index: number, right: boolean) => void }) {
  const [index, setIndex] = useState(start);
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const parts = useMemo(() => makeGaps(lines[index].text), [lines, index]);
  const gaps = parts.map((p, i) => ({ ...p, i })).filter((p) => p.answer);
  const right = gaps.every((g) => sameWord(typed[g.i] ?? '', g.answer!));
  const last = index === lines.length - 1;
  const go = (i: number) => {
    player.pause();
    setIndex(Math.min(lines.length - 1, Math.max(0, i)));
    setTyped({});
    setChecked(false);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (checked || !gaps.length) return go(index + 1);
    setChecked(true);
    // the first try is the one counted: after it the answer has been shown
    if (!(index in results)) onResult(index, right);
  };
  const answered = Object.keys(results).length;

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
      <Stepper index={index} count={lines.length} onGo={go} />
      <div className="flex shrink-0 gap-2">
        <button type="button" onClick={() => player.playLine(index)} className={`${primary} flex-1`}><Play className="h-4 w-4" aria-hidden /> Nghe câu này</button>
        <button type="button" onClick={() => player.playLine(index, 0.75)} className={`${quiet} flex-1`}><Turtle className="h-4 w-4" aria-hidden /> Chậm</button>
      </div>
      <p lang="en" className="flex shrink-0 flex-wrap items-center gap-x-1.5 gap-y-3 rounded-2xl bg-[var(--bg-subtle)] p-4 text-lg font-bold leading-loose text-[var(--text-primary)]">
        {parts.map((part, i) =>
          part.answer ? (
            <span key={`${index}:${i}`} className="inline-flex items-center">
              {part.before}
              <input
                value={typed[i] ?? ''}
                onChange={(e) => setTyped((all) => ({ ...all, [i]: e.target.value }))}
                readOnly={checked}
                size={Math.max(4, part.answer.length)}
                aria-label={`Chỗ trống ${gaps.findIndex((g) => g.i === i) + 1}`}
                placeholder="?"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                className={`rounded-lg border-2 border-b-4 bg-[var(--bg-card)] px-2 text-center placeholder:text-[var(--text-muted)] ${focusRing} ${!checked ? 'border-[var(--brand)]' : sameWord(typed[i] ?? '', part.answer) ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300' : 'border-rose-500 text-rose-600'}`}
              />
              {part.after}
            </span>
          ) : (
            <span key={`${index}:${i}`}>{part.text}</span>
          ),
        )}
      </p>
      {!gaps.length && <p className="text-sm text-[var(--text-secondary)]">Câu này ngắn quá, không có chỗ trống.</p>}
      {checked && (
        <p role="status" className={`flex items-center gap-2 text-sm font-bold ${right ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600'}`}>
          {right ? <Check className="h-4 w-4" aria-hidden /> : <X className="h-4 w-4" aria-hidden />}
          {right ? (
            'Đúng rồi!'
          ) : (
            <span>
              Đáp án:{' '}
              {gaps.map((g, n) => {
                const [before, differs, after] = diffAnswer(typed[g.i] ?? '', g.answer!);
                return (
                  <span key={g.i} lang="en">
                    {n > 0 && ', '}
                    {before}
                    {differs && <mark className="rounded bg-amber-300/60 px-0.5 text-inherit underline">{differs}</mark>}
                    {after}
                  </span>
                );
              })}
            </span>
          )}
        </p>
      )}
      </div>
      <div className="shrink-0 space-y-2 border-t border-[var(--border)] p-3">
      {answered > 0 && <p className="text-center text-xs font-bold text-[var(--text-muted)]">Đúng ngay lần đầu {Object.values(results).filter(Boolean).length} / {answered} câu</p>}
      <div className="flex gap-2">
        {checked && !right && <button type="button" onClick={() => { setChecked(false); setTyped({}); }} className={`${quiet} flex-1`}><RotateCcw className="h-4 w-4" aria-hidden /> Làm lại</button>}
        <button type="submit" disabled={checked || !gaps.length ? last : gaps.some((g) => !typed[g.i]?.trim())} className={`${primary} flex-1`}>
          {checked || !gaps.length ? 'Câu tiếp' : 'Kiểm tra đáp án'}
        </button>
      </div>
      </div>
    </form>
  );
}

/** What the word tabs show while the list is not there. */
function Waiting({ state }: { state: VideoWords }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      {state.error ? (
        <>
          <p role="alert" className="text-sm font-semibold text-[var(--text-primary)]">{state.error}</p>
          <button type="button" onClick={state.reload} className={primary}><RefreshCw className="h-4 w-4" aria-hidden /> Thử lại</button>
        </>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Đang soạn từ vựng của video...</p>
      )}
    </div>
  );
}

const saveWord = (folderId: number, w: VideoWord, example: string | undefined) =>
  myVocabApi.addMyWord({ folderId, language: 'en', word: w.word, meaning: w.meaning, partOfSpeech: w.pos, example, notes: `${w.level}: ${w.definition}` });

export function WordsTab({ state, lines, player }: { state: VideoWords; lines: TranscriptSegment[]; player: Player }) {
  const study = useWordStudy();
  const [level, setLevel] = useState('all');
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!state.words) return <Waiting state={state} />;

  const lineOf = (w: VideoWord) => lines.findIndex((l) => hasWords(l.text, w.form));
  const shown = state.words.filter((w) => level === 'all' || w.level === level);
  const unsaved = shown.filter((w) => !saved.has(w.word));
  const keep = async (list: VideoWord[]) => {
    setBusy(true);
    setFailed(false);
    try {
      const folderId = await folderNamed(FOLDER);
      for (const w of list) {
        await saveWord(folderId, w, lines[lineOf(w)]?.text);
        setSaved((all) => new Set(all).add(w.word));
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const levels = [...new Set(state.words.map((w) => w.level))].sort();

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[var(--border)] p-2">
        {['all', ...levels].map((l) => (
          <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)} className={`min-h-8 cursor-pointer rounded-full px-3 text-xs font-extrabold ${focusRing} ${level === l ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'}`}>
            {l === 'all' ? `Tất cả (${state.words!.length})` : l}
          </button>
        ))}
        <button type="button" onClick={() => void keep(unsaved)} disabled={busy || !unsaved.length} className={`${quiet} ml-auto !min-h-8 !text-xs`}>
          <BookmarkCheck className="h-3.5 w-3.5" aria-hidden /> {unsaved.length ? `Lưu bộ từ (${unsaved.length})` : 'Đã lưu hết'}
        </button>
      </div>
      {failed && <p role="alert" className="shrink-0 px-3 pt-2 text-xs font-semibold text-rose-600">Chưa lưu được, bạn thử lại nhé.</p>}
      <ul aria-label="Từ vựng trong video" className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
        {shown.map((w) => {
          const at = lineOf(w);
          return (
            <li key={w.word} className="rounded-2xl border border-[var(--border)] px-3 py-2">
              <div className="flex items-center gap-2">
                <strong lang="en" className="text-base text-[var(--text-primary)]">{w.word}</strong>
                <span className="text-xs italic text-[var(--text-muted)]">{w.pos}</span>
                <span className="rounded-full bg-[var(--brand-light)] px-2 text-[11px] font-black text-[var(--brand-text)]">{w.level}</span>
                {at >= 0 && (
                  <button type="button" onClick={() => player.playLine(at)} aria-label={`Xem đoạn có từ ${w.word}, ${clock(lines[at].startTime)}`} className={`ml-auto inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 text-xs font-bold tabular-nums text-[var(--text-secondary)] hover:text-[var(--brand-text)] ${focusRing}`}><Play className="h-3 w-3" aria-hidden /> {clock(lines[at].startTime)}</button>
                )}
                <button type="button" onClick={() => void study.study(w.word)} aria-label={`Nghe ${w.word}`} className={`${at >= 0 ? '' : 'ml-auto '}cursor-pointer rounded-full p-1.5 text-[var(--text-muted)] hover:text-[var(--brand-text)] ${focusRing}`}><Volume2 className="h-4 w-4" aria-hidden /></button>
                <button type="button" onClick={() => void keep([w])} disabled={busy || saved.has(w.word)} aria-label={saved.has(w.word) ? `Đã lưu ${w.word}` : `Lưu ${w.word}`} className={`cursor-pointer rounded-full p-1.5 ${focusRing} ${saved.has(w.word) ? 'text-[var(--brand-text)]' : 'text-[var(--text-muted)] hover:text-[var(--brand-text)]'}`}>
                  {saved.has(w.word) ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />}
                </button>
              </div>
              <p className="text-sm font-bold text-[var(--brand-text)]">{w.meaning}</p>
              <p lang="en" className="text-xs text-[var(--text-secondary)]">{w.definition}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Quiz({ words, lines, player, result, onFinish, onRetry }: { words: VideoWord[]; lines: TranscriptSegment[]; player: Player; result: QuizResult | null; onFinish: (result: QuizResult) => void; onRetry: () => void }) {
  const study = useWordStudy();
  // made once per attempt: the parent gives a new key to start over
  const [quiz] = useState<Question[]>(() => makeQuiz(words.map((w) => ({ ...w, definition: w.meaning || w.definition }))));
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  if (!quiz.length) return <p className="p-6 text-center text-sm text-[var(--text-secondary)]">Video này ít từ quá, chưa đủ để làm bài kiểm tra.</p>;

  if (index >= quiz.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-4xl font-black tabular-nums text-[var(--brand-text)]">{right} / {quiz.length}</p>
        <p className="text-sm font-semibold text-[var(--text-secondary)]">{right === quiz.length ? 'Tuyệt vời, đúng hết!' : 'Làm lại để nhớ lâu hơn nhé.'}</p>
        {result && <p className="text-xs font-bold text-[var(--text-muted)]">Cao nhất: {result.best}%</p>}
        <button type="button" onClick={onRetry} className={primary}><RotateCcw className="h-4 w-4" aria-hidden /> Làm lại</button>
      </div>
    );
  }
  const q = quiz[index];
  const item = words.find((w) => w.word === q.word);
  const at = item ? lines.findIndex((l) => hasWords(l.text, item.form)) : -1;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
      <div className="flex items-center gap-2">
        <div role="progressbar" aria-label="Tiến độ bài kiểm tra" aria-valuemin={0} aria-valuemax={quiz.length} aria-valuenow={index} className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
          <div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${(index / quiz.length) * 100}%` }} />
        </div>
        <span className="text-xs font-bold tabular-nums text-[var(--text-muted)]">{index + 1}/{quiz.length}</span>
      </div>
      {result && index === 0 && chosen === null && <p className="text-xs font-bold text-[var(--text-muted)]">Lần trước đúng {result.right}/{result.total} · cao nhất {result.best}%</p>}
      <p className="text-sm font-bold text-[var(--text-secondary)]">Chọn nghĩa đúng của từ</p>
      <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
        <p lang="en" className="min-w-0 flex-1 text-xl font-black text-[var(--text-primary)]">{q.word}</p>
        {item && <span className="text-xs italic text-[var(--text-muted)]">{item.pos}</span>}
        <button type="button" onClick={() => void study.study(q.word)} aria-label={`Nghe ${q.word}`} className={`${quiet} !px-2.5`}><Volume2 className="h-4 w-4" aria-hidden /></button>
      </div>
      <ul aria-label="Đáp án" className="space-y-2">
        {q.options.map((option, i) => {
          const tone = chosen === null ? 'border-[var(--border)] hover:border-[var(--brand)]' : i === q.correct ? 'border-emerald-500 bg-emerald-500/10' : i === chosen ? 'border-rose-500 bg-rose-500/10' : 'border-[var(--border)] opacity-60';
          return (
            <li key={option}>
              <button type="button" disabled={chosen !== null} onClick={() => { setChosen(i); if (i === q.correct) setRight((n) => n + 1); }} className={`flex w-full cursor-pointer items-start gap-3 rounded-2xl border-2 p-3 text-left text-sm font-semibold text-[var(--text-primary)] disabled:cursor-default ${tone} ${focusRing}`}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-muted)] text-xs font-black">{'ABCD'[i]}</span>
                {option}
                {chosen !== null && i === q.correct && <Check className="ml-auto h-4 w-4 shrink-0 text-emerald-600" aria-label="đúng" />}
                {chosen === i && i !== q.correct && <X className="ml-auto h-4 w-4 shrink-0 text-rose-600" aria-label="sai" />}
              </button>
            </li>
          );
        })}
      </ul>
      {chosen !== null && item && (
        <div role="status" className="space-y-1.5 rounded-2xl bg-[var(--bg-subtle)] p-3">
          <p className="text-sm font-bold text-[var(--brand-text)]">{item.word}: {item.meaning}</p>
          {at >= 0 && (
            <button type="button" onClick={() => player.playLine(at)} className={`flex w-full cursor-pointer items-start gap-2 rounded-lg text-left text-sm text-[var(--text-primary)] hover:text-[var(--brand-text)] ${focusRing}`}>
              <Play className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span lang="en">{lines[at].text}</span>
            </button>
          )}
        </div>
      )}
    </div>
    {chosen !== null && (
      <div className="flex shrink-0 border-t border-[var(--border)] p-3">
        <button type="button" onClick={() => { player.pause(); if (index === quiz.length - 1) onFinish(quizDone(result, right, quiz.length)); setIndex((n) => n + 1); setChosen(null); }} className={`${primary} flex-1`}>Tiếp</button>
      </div>
    )}
    </div>
  );
}

export function QuizTab({ state, lines, player, result, onFinish }: { state: VideoWords; lines: TranscriptSegment[]; player: Player; result: QuizResult | null; onFinish: (result: QuizResult) => void }) {
  const [attempt, setAttempt] = useState(0);
  if (!state.words) return <Waiting state={state} />;
  return <Quiz key={attempt} words={state.words} lines={lines} player={player} result={result} onFinish={onFinish} onRetry={() => setAttempt((n) => n + 1)} />;
}
