"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, RotateCcw } from 'lucide-react';
import { speakingApi, SpeakingHistoryData, SpeakingPromptData, SpeakingSessionData } from '@/lib/speakingApi';
import { errorMessage } from '@/lib/errors';
import { scoreTone, summarize } from '@/lib/speaking/practice';
import { SentenceStage } from './SentenceStage';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-sm';
const screen = 'min-h-screen bg-[var(--bg-base)]';
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white hover:bg-indigo-700 disabled:opacity-50';

export function SpeakingSessionLayout({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [session, setSession] = useState<SpeakingSessionData | null>(null);
  const [prompts, setPrompts] = useState<SpeakingPromptData[]>([]);
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState(false);

  useEffect(() => {
    let alive = true;
    speakingApi
      .getSession(sessionId)
      .then((data) => {
        if (!alive) return;
        setSession(data.session);
        setPrompts(data.prompts);
        setIndex(data.session.currentIndex);
      })
      .catch((err) => alive && setError(errorMessage(err, 'Không tải được lượt luyện này.')));
    return () => {
      alive = false;
    };
  }, [sessionId]);

  const exit = () => router.push('/speaking');

  const next = () => {
    if (!session) return;
    const nextIndex = index + 1;
    setIndex(nextIndex);
    setAttempt(0);
    speakingApi
      .updateSessionProgress(session.id, nextIndex)
      .then(() => setSyncError(false))
      .catch(() => setSyncError(true));
  };

  if (error) {
    return (
      <div className={`${screen} flex flex-col items-center justify-center gap-4 p-8 text-center`}>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Không tải được lượt luyện</h1>
        <p role="alert" className="text-[var(--text-secondary)]">{error}</p>
        <button onClick={exit} className={primary}>Về Luyện nói</button>
      </div>
    );
  }
  if (!session) {
    return (
      <div className={`${screen} flex items-center justify-center`} role="status" aria-label="Đang tải">
        <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  const total = prompts.length;
  const prompt = prompts[index];

  return (
    <div className={screen}>
      <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--bg-card)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <button onClick={exit} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand)] hover:text-[var(--text-primary)]">
            <ArrowLeft className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Lưu & thoát</span>
            <span className="sr-only sm:hidden">Lưu và thoát</span>
          </button>
          <div className="min-w-0 text-center">
            <p className="truncate text-sm font-extrabold text-[var(--text-primary)]">
              {session.topic}
              <span className="ml-2 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">{session.level}</span>
            </p>
            {total > 0 && (
              <div className="mt-1.5 flex items-center justify-center gap-1.5" aria-hidden="true">
                {Array.from({ length: total }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i < index
                        ? 'w-5 bg-emerald-500'
                        : i === index
                          ? 'w-7 bg-indigo-600'
                          : 'w-4 bg-[var(--border)]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
          <p className="shrink-0 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm font-extrabold text-[var(--text-primary)]">
            {Math.min(index + 1, total)} / {total}
          </p>
        </div>
        <div role="progressbar" aria-label="Tiến độ lượt luyện" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(index, total)} className="h-1 bg-[var(--bg-subtle)]">
          <div className="h-full bg-indigo-600 transition-all" style={{ width: `${total ? (Math.min(index, total) / total) * 100 : 0}%` }} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-6 md:py-10">
        {syncError && <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">Chưa lưu được tiến độ. Kiểm tra mạng; tiến độ sẽ được lưu ở câu tiếp theo.</p>}
        {prompt ? (
          <SentenceStage
            key={`${prompt.id}:${attempt}`}
            session={session}
            prompt={prompt}
            isLast={index === total - 1}
            onRetry={() => setAttempt((a) => a + 1)}
            onNext={next}
          />
        ) : (
          <Summary session={session} onExit={exit} />
        )}
      </main>
    </div>
  );
}

function Summary({ session, onExit }: { session: SpeakingSessionData; onExit: () => void }) {
  const router = useRouter();
  const [history, setHistory] = useState<SpeakingHistoryData[] | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    speakingApi
      .getHistory(undefined, session.id)
      .then((h) => alive && setHistory(h))
      .catch(() => alive && setHistory([]));
    return () => {
      alive = false;
    };
  }, [session.id]);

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
      setError(errorMessage(err, 'Không tạo được lượt mới.'));
      setStarting(false);
    }
  };

  const { items, average } = summarize(history ?? []);

  return (
    <div className={`${card} space-y-6 p-6 text-center md:p-10`}>
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--text-primary)] md:text-3xl">Xong lượt luyện</h1>
        <p className="mt-2 text-[var(--text-secondary)]">{session.topic} · {session.level} · {session.mode === 'read' ? 'Đọc câu mẫu' : 'Dịch nói'}</p>
      </div>

      {history === null ? (
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-600" aria-label="Đang tính điểm" />
      ) : average === null ? (
        <p className="text-[var(--text-secondary)]">Lượt này chưa có câu nào được chấm điểm.</p>
      ) : (
        <>
          <div>
            <p className={`text-6xl font-black ${scoreTone(average).text}`}>{average}</p>
            <p className="text-sm font-semibold text-[var(--text-secondary)]">điểm trung bình · {items.length}/{session.totalSentences} câu được chấm</p>
          </div>
          <ul className="space-y-2 text-left">
            {items.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-4 py-3">
                <span className="text-sm text-[var(--text-primary)]">{h.sentence}</span>
                <span className={`shrink-0 rounded-lg px-2 py-0.5 text-sm font-bold ${scoreTone(h.score).soft} ${scoreTone(h.score).text}`}>{h.score}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <button onClick={again} disabled={starting} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-6 py-3 font-bold text-[var(--text-primary)] hover:border-indigo-400 disabled:opacity-50">
          <RotateCcw className="h-4 w-4" aria-hidden /> Luyện bộ câu khác
        </button>
        <button onClick={onExit} className={primary}>Về Luyện nói</button>
      </div>
    </div>
  );
}
