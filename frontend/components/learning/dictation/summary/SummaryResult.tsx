"use client";

import { AlertCircle, ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SummaryEvaluation } from '@/lib/mediaApi';
import { scriptLines } from '@/lib/dictation/script';
import { translateToVietnamese } from '@/lib/dictation/translate';
import { PASS_SCORE } from '@/lib/dictation/progress';
import { focusRing, primaryButton, quietButton } from '../PracticeParts';

/** "W:", "M1:" at the start of a line of a TOEIC script. */
const SPEAKER = /^([WM])(\d?):\s*/;

function ScriptLine({ line, meaning, playing, onPlay }: { line: string; meaning?: string; playing?: boolean; onPlay?: () => void }) {
  const who = SPEAKER.exec(line);
  const text = (
    <>
      <span lang="en" className="block">
        {who && <strong className="font-extrabold text-[var(--brand-text)]">{who[1] === 'W' ? 'Nữ' : 'Nam'}{who[2] && ` ${who[2]}`}: </strong>}
        {who ? line.slice(who[0].length) : line}
      </span>
      {meaning && <span className="block text-[var(--text-secondary)]">{meaning}</span>}
    </>
  );
  if (!onPlay) return <div>{text}</div>;
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-pressed={playing}
      title={playing ? 'Bấm để dừng' : 'Bấm để nghe câu này'}
      className={`-mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-1 text-left cursor-pointer ${focusRing} ${playing ? 'bg-[var(--brand-light)]' : 'hover:bg-[var(--bg-subtle)]'}`}
    >
      {text}
    </button>
  );
}

/** The Vietnamese of each line, by its text without the speaker mark; a line that cannot be had is left out. */
function useLineMeanings(original: string) {
  const [meanings, setMeanings] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let gone = false;
    setFailed(false);
    // one after another: the translation service turns away a burst
    void (async () => {
      for (const text of scriptLines(original)) {
        try {
          const out = await translateToVietnamese(text);
          if (gone) return;
          setMeanings((all) => ({ ...all, [text]: out }));
        } catch {
          if (!gone) setFailed(true);
          return;
        }
      }
    })();
    return () => {
      gone = true;
    };
  }, [original, attempt]);
  return { meanings, failed, retry: () => setAttempt((n) => n + 1) };
}

export function OriginalScript({ original, playingLine, onPlayLine }: { original: string; playingLine?: number | null; onPlayLine?: (index: number) => void }) {
  const { meanings, failed, retry } = useLineMeanings(original);
  return (
    <section aria-label="Bản gốc và bản dịch" className="min-w-0">
      <h3 className="text-sm font-extrabold text-[var(--text-primary)]">Bản gốc và bản dịch</h3>
      {onPlayLine && <p className="text-xs text-[var(--text-secondary)]">Bấm vào một câu để nghe lại</p>}
      <div className="mt-3 space-y-2.5 text-sm leading-6 text-[var(--text-primary)]">
        {original.split('\n').map((line, i) => (
          <ScriptLine key={i} line={line} meaning={meanings[scriptLines(line)[0] ?? '']} playing={playingLine === i} onPlay={onPlayLine && (() => onPlayLine(i))} />
        ))}
        {failed && (
          <p role="alert" className="text-[var(--text-secondary)]">
            Chưa dịch được hết.{' '}
            <button type="button" onClick={retry} className="font-semibold text-[var(--brand-text)] hover:underline">
              Thử lại
            </button>
          </p>
        )}
      </div>
    </section>
  );
}

export function SummaryResult({
  result,
  onRetry,
  onNext,
  embedded = false,
}: {
  result: SummaryEvaluation;
  onRetry: () => void;
  onNext?: () => void;
  embedded?: boolean;
}) {
  const tone = result.score >= 80 ? '#10b981' : result.score >= 50 ? '#f59e0b' : '#e11d48';
  // below the pass mark the thing to do is try again; from it, move on
  const passed = result.score >= PASS_SCORE;
  const lists = [
    { title: 'Bạn đã nắm', points: result.coveredPoints, Icon: CheckCircle2, color: 'text-emerald-700 dark:text-emerald-300' },
    { title: 'Còn thiếu', points: result.missedPoints, Icon: AlertCircle, color: 'text-amber-700 dark:text-amber-300' },
  ].filter((list) => list.points.length > 0);

  return (
    <section
      aria-label="Kết quả"
      className={embedded ? 'space-y-4 animate-fade-up' : 'space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 animate-fade-up'}
    >
      {/* score, advice and what to do about it read as one thing */}
      <div className="flex items-start gap-4 rounded-2xl bg-[var(--bg-subtle)] p-4">
        <div role="img" aria-label={`Hiểu ${result.score}%`} className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(${tone} ${result.score}%, var(--border) 0)` }}>
          <div className="flex h-[66px] w-[66px] items-center justify-center rounded-full bg-[var(--bg-card)] text-xl font-black tabular-nums text-[var(--text-primary)]">{result.score}%</div>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-sm font-medium leading-6 text-[var(--text-primary)]">{result.verdict}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onRetry} className={`${passed && onNext ? quietButton : primaryButton} !min-h-10`}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Làm lại
            </button>
            {onNext && (
              <button type="button" onClick={onNext} className={`${passed ? primaryButton : quietButton} !min-h-10`}>
                Đoạn tiếp theo <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className={`grid gap-3 ${lists.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {lists.map(({ title, points, Icon, color }) => (
          <div key={title} className="rounded-2xl bg-[var(--bg-subtle)] p-3">
            <h3 className={`flex items-center gap-1.5 text-sm font-extrabold ${color}`}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {title}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--text-secondary)]">
              {points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
