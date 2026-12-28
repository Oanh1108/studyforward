"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, RotateCcw } from 'lucide-react';
import { speakingApi, SpeakingPromptData, SpeakingSessionData } from '@/lib/speakingApi';
import { errorMessage } from '@/lib/errors';
import { scoreTone, summarize } from '@/lib/speaking/practice';
import { useT } from '@/lib/i18n/useT';
import { SentenceStage, type Graded } from './SentenceStage';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-sm';
const screen = 'min-h-dvh bg-[var(--bg-base)]';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';
const primary = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 font-bold text-white hover:bg-indigo-700 disabled:opacity-50 ${focus}`;
/** A score from here up counts as read well. */
const GOOD = 80;

export function SpeakingSessionLayout({ sessionId }: { sessionId: string }) {
  const t = useT();
  const router = useRouter();
  const [session, setSession] = useState<SpeakingSessionData | null>(null);
  const [prompts, setPrompts] = useState<SpeakingPromptData[]>([]);
  const [index, setIndex] = useState(0);
  /** The furthest sentence reached: everything before it can be gone back to. */
  const [furthest, setFurthest] = useState(0);
  const [attempt, setAttempt] = useState(0);
  // newest first: kept here too, so the summary does not depend on the last save having arrived
  const [graded, setGraded] = useState<Graded[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([speakingApi.getSession(sessionId), speakingApi.getHistory(undefined, sessionId).catch(() => [])])
      .then(([data, history]) => {
        if (!alive) return;
        const serverIdx = Math.min(data.session.currentIndex, data.prompts.length);
        let initialIdx = serverIdx;
        try {
          const raw = window.sessionStorage.getItem(`speaking_session_index_${sessionId}`);
          if (raw !== null) {
            const parsed = Number.parseInt(raw, 10);
            if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= data.prompts.length) {
              initialIdx = parsed;
            }
          }
        } catch {
          // ignore storage errors
        }
        setSession(data.session);
        setPrompts(data.prompts);
        setIndex(initialIdx);
        setFurthest(Math.max(serverIdx, initialIdx));
        setGraded(history.flatMap((h) => (h.promptId ? [{ promptId: h.promptId, sentence: h.sentence, score: h.score }] : [])));
      })
      .catch((err) => alive && setError(errorMessage(err, t('Không tải được lượt luyện này.'))));
    return () => {
      alive = false;
    };
  }, [sessionId, t]);

  const exit = () => router.push('/speaking');

  if (error) {
    return (
      <div className={`${screen} flex flex-col items-center justify-center gap-4 p-8 text-center`}>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('Không tải được lượt luyện')}</h1>
        <p role="alert" className="text-[var(--text-secondary)]">{error}</p>
        <button onClick={exit} className={primary}>{t('Về Luyện nói')}</button>
      </div>
    );
  }
  if (!session) {
    return (
      <div className={`${screen} flex items-center justify-center`} role="status" aria-label={t('Đang tải')}>
        <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  const total = prompts.length;
  const prompt = prompts[index];
  const finished = furthest >= total;
  const scoreOf = (promptId: string) => graded.find((g) => g.promptId === promptId)?.score;

  const show = (i: number) => {
    setIndex(i);
    setAttempt(0);
    try {
      window.sessionStorage.setItem(`speaking_session_index_${sessionId}`, String(i));
    } catch {
      // ignore storage errors
    }
  };

  const next = () => {
    // having finished once, a sentence done again leads back to the summary
    const to = finished ? total : index + 1;
    show(to);
    if (to <= furthest) return; // looking back does not lose the place
    setFurthest(to);
    speakingApi
      .updateSessionProgress(session.id, to)
      .then(() => setSyncError(false))
      .catch(() => setSyncError(true));
  };

  return (
    <div className={`${screen} flex flex-col`}>
      <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--bg-card)]">
        <div className="flex w-full items-center justify-between gap-3 px-6 py-2.5 md:px-10">
          <button type="button" onClick={exit} aria-label={t('Lưu và thoát')} title={t('Lưu và thoát')} className={`-ml-2 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] ${focus}`}>
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </button>
          <div className="min-w-0 text-center">
            <p className="truncate text-sm font-extrabold text-[var(--text-primary)]">
              {session.topic}
              <span className="ml-2 rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">{session.level}</span>
            </p>
            <ol className="mt-0.5 flex flex-wrap items-center justify-center" aria-label={t('Các câu trong lượt')}>
              {prompts.map((p, i) => {
                const score = scoreOf(p.id);
                const state = i === index ? t('đang làm') : score !== undefined ? t('{score} điểm', { score }) : i < furthest ? t('đã bỏ qua') : t('chưa làm');
                const colour =
                  i === index
                    ? 'w-7 bg-indigo-600'
                    : score !== undefined && score >= GOOD
                      ? 'w-4 bg-emerald-500'
                      : score !== undefined && score >= 50
                        ? 'w-4 bg-amber-400'
                        : score !== undefined
                          ? 'w-4 bg-rose-500'
                          : i < furthest
                            ? 'w-4 bg-slate-200'
                            : 'w-4 bg-[var(--border)]';
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => show(i)} disabled={i > furthest} aria-label={t('Câu {num}: {state}', { num: i + 1, state })} aria-current={i === index ? 'step' : undefined} title={t('Câu {num}: {state}', { num: i + 1, state })} className={`flex h-5 cursor-pointer items-center px-0.5 disabled:cursor-default ${focus}`}>
                      <span className={`block h-1.5 rounded-full transition-all ${colour}`} />
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
          <p className="shrink-0 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm font-extrabold tabular-nums text-[var(--text-primary)]">
            {Math.min(index + 1, total)} / {total}
          </p>
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-1 flex-col px-6 py-4 md:px-10 md:py-5">
        {syncError && <p role="status" className="mb-4 rounded-xl bg-amber-500/10 px-4 py-2 text-sm text-amber-800 dark:text-amber-200">{t('Chưa lưu được tiến độ. Kiểm tra mạng; tiến độ sẽ được lưu ở câu tiếp theo.')}</p>}
        {prompt ? (
          <SentenceStage
            key={`${prompt.id}:${attempt}`}
            session={session}
            prompt={prompt}
            earlier={attempt === 0 ? scoreOf(prompt.id) : undefined}
            nextLabel={finished ? t('Về tổng kết') : index === total - 1 ? t('Xem tổng kết') : t('Câu tiếp theo')}
            onGraded={(g) => setGraded((all) => [g, ...all])}
            onRetry={() => setAttempt((a) => a + 1)}
            onNext={next}
          />
        ) : (
          <Summary session={session} prompts={prompts} graded={graded} onRedo={show} onExit={exit} />
        )}
      </main>
    </div>
  );
}

function Summary({ session, prompts, graded, onRedo, onExit }: { session: SpeakingSessionData; prompts: SpeakingPromptData[]; graded: Graded[]; onRedo: (index: number) => void; onExit: () => void }) {
  const t = useT();
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isRead = session.mode === 'read';

  const again = async () => {
    setStarting(true);
    setError(null);
    try {
      const created = await speakingApi.createSession({
        language: session.language || 'en',
        topic: session.topic,
        level: session.level,
        mode: session.mode,
        requestedCount: session.totalSentences,
      });
      router.push(`/speaking/session/${created.id}`);
    } catch (err) {
      setError(errorMessage(err, t('Không tạo được lượt mới.')));
      setStarting(false);
    }
  };

  // the newest attempt of each sentence counts
  const { average } = summarize(graded);
  const latest = (promptId: string) => graded.find((g) => g.promptId === promptId);
  const done = prompts.filter((p) => latest(p.id)).length;
  const tone = average === null ? null : scoreTone(average);

  return (
    <div className={`${card} space-y-3 p-5 md:p-6`}>
      <div className="flex items-center gap-4 border-b border-[var(--border)] pb-3">
        {average !== null && tone && (
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
            style={{ background: `conic-gradient(${tone.ring} ${average * 3.6}deg, var(--bg-subtle) 0)` }}
            title={t('Điểm trung bình được tính trên các câu bạn đã nói (không tính câu bỏ qua)')}
          >
            <span className={`flex h-[66px] w-[66px] items-center justify-center rounded-full bg-[var(--bg-card)] text-2xl font-black ${tone.text}`} aria-label={t('Điểm trung bình {score}', { score: average })}>{average}</span>
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold text-[var(--text-primary)] md:text-2xl">{t('Xong lượt luyện')}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {isRead ? t('{done}/{total} câu đã đọc', { done, total: prompts.length }) : t('{done}/{total} câu đã nói', { done, total: prompts.length })} · {session.topic} · {session.level}
          </p>
          {done < prompts.length && (
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {isRead ? t('Điểm trung bình tính trên các câu bạn đã đọc (không tính câu bỏ qua).') : t('Điểm trung bình tính trên các câu bạn đã nói (không tính câu bỏ qua).')}
            </p>
          )}
        </div>
      </div>

      <ul className="max-h-[calc(100dvh-20rem)] min-h-40 space-y-1.5 overflow-y-auto">
        {prompts.map((p, i) => {
          const g = latest(p.id);
          const actionLabel = g ? (isRead ? t('Đọc lại') : t('Nói lại')) : isRead ? t('Đọc câu này') : t('Nói câu này');
          return (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-[var(--border)] px-3 py-1.5">
              <span className="w-5 shrink-0 text-center text-xs font-bold tabular-nums text-[var(--text-muted)]">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[var(--text-primary)]" title={p.sentence}>{p.sentence}</span>
                <span className="block truncate text-xs text-[var(--text-muted)]" title={g?.sentence}>{g ? g.sentence : t('Đã bỏ qua câu này')}</span>
              </span>
              <span className={`shrink-0 rounded-lg px-2 py-0.5 text-sm font-bold tabular-nums ${g ? `${scoreTone(g.score).soft} ${scoreTone(g.score).text}` : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'}`}>{g ? g.score : '–'}</span>
              <button type="button" onClick={() => onRedo(i)} aria-label={t('{action} câu {num}', { action: actionLabel, num: i + 1 })} className={`shrink-0 cursor-pointer rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-indigo-400 ${focus}`}>
                {actionLabel}
              </button>
            </li>
          );
        })}
      </ul>

      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      <div className="flex flex-col justify-between gap-3 border-t border-[var(--border)] pt-3 sm:flex-row">
        <button onClick={onExit} className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] px-6 font-bold text-[var(--text-primary)] hover:border-indigo-400 ${focus}`}>{t('Về Luyện nói')}</button>
        <button onClick={again} disabled={starting} className={primary}>
          <RotateCcw className="h-4 w-4" aria-hidden /> {t('Luyện bộ câu khác')}
        </button>
      </div>
    </div>
  );
}
