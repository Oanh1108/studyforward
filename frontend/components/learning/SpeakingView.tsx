"use client";

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronDown, Languages, Loader2, Shuffle, Sparkles, Trash2, Volume2 } from 'lucide-react';
import { speakingApi, SpeakingHistoryData, SpeakingSessionData, SpeakingStatData } from '@/lib/speakingApi';
import { useAuth } from '@/lib/authContext';
import { errorMessage } from '@/lib/errors';
import { LANGUAGE_LABEL, scoreTone, summarize } from '@/lib/speaking/practice';
import { useSuppressTetMusic } from './tet/useTetMusic';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const COUNTS = [5, 10, 20];
const CHOICE_KEY = 'speakingChoice';

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-sm';
const label = 'text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]';
const pick = (selected: boolean) =>
  selected
    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
    : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-indigo-300';

interface Data {
  language: string;
  stats: SpeakingStatData[];
  sessions: SpeakingSessionData[];
  history: SpeakingHistoryData[];
}

export function SpeakingView() {
  useSuppressTetMusic(true);
  const { currentLanguage } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [stats, sessions, history] = await Promise.all([
        speakingApi.getStats(currentLanguage),
        speakingApi.getActiveSessions(),
        // the page still works without the recent results
        speakingApi.getHistory(currentLanguage).catch(() => []),
      ]);
      setData({
        language: currentLanguage,
        stats: stats.stats,
        sessions: sessions.filter((s) => (s.language || 'en') === currentLanguage),
        history,
      });
    } catch (err) {
      setError(errorMessage(err, 'Không tải được dữ liệu luyện nói.'));
    }
  }, [currentLanguage]);

  useEffect(() => {
    // loading data on mount; state is only set after the requests resolve
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (error) {
    return (
      <div role="alert" className={`${card} mx-auto max-w-md p-8 text-center`}>
        <p className="font-semibold text-rose-600 dark:text-rose-400">{error}</p>
        <button onClick={load} className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">Thử lại</button>
      </div>
    );
  }
  if (!data || data.language !== currentLanguage) {
    return (
      <div className="flex justify-center p-12" role="status" aria-label="Đang tải">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }
  return <Setup key={data.language} data={data} onReload={load} />;
}

/** The last choice if it still has sentences, otherwise the first combination that does. */
function initialChoice(stats: SpeakingStatData[]) {
  let saved: { topic?: string; level?: string; mode?: string; count?: number } = {};
  try {
    saved = JSON.parse(localStorage.getItem(CHOICE_KEY) || '{}');
  } catch {
    // ignore a damaged value
  }
  const has = (topic?: string, level?: string) => stats.some((s) => s.topic === topic && s.level === level && s.count > 0);
  const fallback = stats.find((s) => s.count > 0 && s.level === 'B1') ?? stats.find((s) => s.count > 0) ?? stats[0];
  const useSaved = has(saved.topic, saved.level);
  return {
    topic: useSaved ? saved.topic! : fallback?.topic ?? '',
    level: useSaved ? saved.level! : fallback?.level ?? 'B1',
    mode: saved.mode === 'read' ? 'read' : 'translate',
    count: COUNTS.includes(saved.count ?? 0) ? saved.count! : 5,
  };
}

function Setup({ data, onReload }: { data: Data; onReload: () => Promise<void> }) {
  const router = useRouter();
  const { language, stats, sessions, history } = data;
  const [choice, setChoice] = useState(() => initialChoice(stats));
  const [busy, setBusy] = useState<'start' | 'seed' | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [showAllTopics, setShowAllTopics] = useState(false);

  const { topic, level, mode } = choice;
  const countOf = (t: string, l: string) => stats.find((s) => s.topic === t && s.level === l)?.count ?? 0;
  const topics = [...new Set(stats.map((s) => s.topic))];
  const available = countOf(topic, level);
  const count = Math.min(choice.count, available);
  const set = (patch: Partial<typeof choice>) => {
    setMessage(null);
    setChoice((c) => ({ ...c, ...patch }));
  };

  const start = async (settings: { topic: string; level: string; mode: string; count: number }) => {
    setBusy('start');
    setMessage(null);
    try {
      localStorage.setItem(CHOICE_KEY, JSON.stringify(choice));
      const session = await speakingApi.createSession({
        language,
        topic: settings.topic,
        level: settings.level,
        mode: settings.mode,
        requestedCount: settings.count,
      });
      router.push(`/speaking/session/${session.id}`);
    } catch (err) {
      setMessage({ text: errorMessage(err, 'Không tạo được phiên luyện.'), error: true });
      setBusy(null);
    }
  };

  const seed = async () => {
    setBusy('seed');
    setMessage(null);
    try {
      const res = await speakingApi.seedAiPrompts(topic, level, language);
      await onReload();
      setMessage({ text: res.message, error: false });
    } catch (err) {
      setMessage({ text: errorMessage(err, 'Chưa tạo thêm được câu.'), error: true });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (id: string) => {
    if (confirmDelete !== id) {
      setConfirmDelete(id);
      return;
    }
    try {
      await speakingApi.deleteSession(id);
      await onReload();
    } catch (err) {
      setMessage({ text: errorMessage(err, 'Không xóa được phiên.'), error: true });
    }
  };

  const recent = summarize(history);
  const modes = [
    { id: 'read', title: 'Đọc câu mẫu', text: 'Nghe rồi đọc to câu có sẵn để rèn phát âm, trọng âm và ngữ điệu.', Icon: Volume2 },
    { id: 'translate', title: `Dịch nói Việt → ${LANGUAGE_LABEL[language] ?? 'ngoại ngữ'}`, text: 'Nhìn câu tiếng Việt rồi tự nói lại, để luyện phản xạ.', Icon: Languages },
  ];

  return (
    <div className="space-y-6 pb-16">
      <div>
        <h1 className="text-3xl font-extrabold text-[var(--text-primary)]">Luyện nói</h1>
        <p className="mt-1 text-[var(--text-secondary)]">Chọn chế độ, chủ đề và trình độ để bắt đầu một lượt luyện.</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className={`${card} min-w-0 space-y-7 p-5 md:p-8 lg:col-span-8`}>
          <fieldset>
            <legend className={label}>Chế độ luyện</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {modes.map((m) => (
                <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => set({ mode: m.id })} className={`flex gap-3 rounded-2xl border p-4 text-left transition-colors ${pick(mode === m.id)}`}>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${mode === m.id ? 'bg-indigo-600 text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'}`}>
                    <m.Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-bold">{m.title}</span>
                    <span className="mt-1 block text-sm text-[var(--text-secondary)]">{m.text}</span>
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className={label}>
                Chủ đề <span className="ml-1 font-semibold normal-case text-[var(--text-muted)]">({topics.length})</span>
              </legend>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const withSentences = topics.filter((t) => countOf(t, level) > 0 && t !== topic);
                    const candidates = withSentences.length > 0 ? withSentences : topics.filter((t) => t !== topic);
                    if (candidates.length === 0) return;
                    const picked = candidates[Math.floor(Math.random() * candidates.length)];
                    set({ topic: picked });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold text-[var(--brand-text)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-light)] cursor-pointer"
                  title="Chọn ngẫu nhiên một chủ đề để luyện"
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden />
                  Ngẫu nhiên
                </button>
                {topics.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAllTopics((v) => !v)}
                    aria-expanded={showAllTopics}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showAllTopics ? 'Thu gọn' : `Xem tất cả (${topics.length})`}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAllTopics ? 'rotate-180' : ''}`} aria-hidden />
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {(() => {
                const base = showAllTopics ? topics : topics.slice(0, 8);
                const visible = showAllTopics || base.includes(topic) ? base : [...base.slice(0, 7), topic];
                return visible.map((t) => (
                  <button key={t} type="button" aria-pressed={topic === t} onClick={() => set({ topic: t })} className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${pick(topic === t)}`}>
                    {t}
                    <span className="ml-2 text-xs font-bold text-[var(--text-secondary)]">{countOf(t, level)}</span>
                  </button>
                ));
              })()}
            </div>
          </fieldset>

          <div className="grid gap-7 md:grid-cols-[1.4fr_1fr]">
            <fieldset>
              <legend className={label}>Trình độ</legend>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {LEVELS.map((l) => (
                  <button key={l} type="button" aria-pressed={level === l} onClick={() => set({ level: l })} className={`rounded-xl border py-2 text-center transition-colors ${pick(level === l)}`}>
                    <span className="block text-sm font-bold">{l}</span>
                    <span className="block text-[11px] text-[var(--text-secondary)]">{countOf(topic, l)} câu</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className={label}>Số câu mỗi lượt</legend>
              <div className="mt-3 flex gap-2">
                {COUNTS.map((n) => {
                  const disabled = n !== 5 && available < n;
                  return (
                    <button key={n} type="button" disabled={disabled} aria-pressed={choice.count === n} onClick={() => set({ count: n })} className={`flex-1 rounded-xl border py-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${pick(choice.count === n && !disabled)}`}>
                      {n} câu
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="flex flex-col gap-4 border-t border-[var(--border)] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm" aria-live="polite">
              <p className="text-[var(--text-secondary)]">
                Số câu khả dụng: <strong className={available ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>{available}</strong>
              </p>
              {available === 0 && <p className="mt-1 text-[var(--text-secondary)]">Chọn chủ đề hoặc trình độ khác, hoặc nhờ AI tạo thêm.</p>}
              {message && <p className={`mt-1 font-semibold ${message.error ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>{message.text}</p>}
            </div>
            <div className="flex gap-3">
              {available < 20 && (
                <button type="button" onClick={seed} disabled={busy !== null} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-50 px-5 py-3 text-sm font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:bg-indigo-950/40 dark:text-indigo-300 sm:flex-none">
                  {busy === 'seed' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />} AI tạo thêm câu
                </button>
              )}
              <button type="button" onClick={() => start({ topic, level, mode, count })} disabled={busy !== null || available === 0} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-7 py-3 font-bold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none">
                {busy === 'start' ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Đang tạo" /> : <>Bắt đầu luyện <ArrowRight className="h-4 w-4" aria-hidden /></>}
              </button>
            </div>
          </div>
        </div>

        <aside className="min-w-0 space-y-6 lg:col-span-4">
          <section className={`${card} p-5`} aria-labelledby="speaking-open">
            <div className="flex items-center justify-between">
              <h2 id="speaking-open" className="font-bold text-[var(--text-primary)]">Đang học dở</h2>
              <span className="rounded-lg bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-bold text-[var(--text-secondary)]">{sessions.length}</span>
            </div>
            {sessions.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-secondary)]">Chưa có lượt nào đang dở.</p>
            ) : (
              <ul className="mt-3 max-h-[340px] space-y-3 overflow-y-auto">
                {sessions.map((s) => (
                  <li key={s.id} className="rounded-2xl border border-[var(--border)] p-4">
                    <div className="flex items-start gap-2">
                      <button type="button" onClick={() => router.push(`/speaking/session/${s.id}`)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-sm font-bold text-[var(--text-primary)]">{s.topic} · {s.level}</span>
                        <span className="block text-xs text-[var(--text-secondary)]">{s.mode === 'read' ? 'Đọc câu mẫu' : 'Dịch nói'} · bấm để học tiếp</span>
                      </button>
                      <button type="button" onClick={() => remove(s.id)} onBlur={() => setConfirmDelete(null)} aria-label={confirmDelete === s.id ? 'Bấm lần nữa để xóa' : `Xóa lượt ${s.topic} ${s.level}`} className={`flex h-8 shrink-0 items-center justify-center rounded-lg border px-2 text-xs font-bold ${confirmDelete === s.id ? 'border-rose-500 text-rose-600' : 'border-[var(--border)] text-[var(--text-secondary)] hover:text-rose-600'}`}>
                        {confirmDelete === s.id ? 'Xóa?' : <Trash2 className="h-4 w-4" aria-hidden />}
                      </button>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${(s.currentIndex / s.totalSentences) * 100}%` }} />
                      </div>
                      <span className="text-xs font-bold text-[var(--text-secondary)]">{s.currentIndex}/{s.totalSentences}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${card} p-5`} aria-labelledby="speaking-recent">
            <h2 id="speaking-recent" className="font-bold text-[var(--text-primary)]">Kết quả gần đây</h2>
            {recent.average === null ? (
              <p className="mt-3 text-sm text-[var(--text-secondary)]">Luyện câu đầu tiên để thấy điểm ở đây.</p>
            ) : (
              <>
                <div className="mt-3 flex items-center justify-between rounded-2xl bg-indigo-50 px-4 py-3 dark:bg-indigo-950/40">
                  <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">Điểm trung bình</span>
                  <span className="text-3xl font-black text-indigo-700 dark:text-indigo-300">{recent.average}</span>
                </div>
                <ul className="mt-3 space-y-2">
                  {recent.items.slice(0, 4).map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-3 py-2">
                      <span className="truncate text-sm text-[var(--text-primary)]">{h.sentence}</span>
                      <span className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold ${scoreTone(h.score).soft} ${scoreTone(h.score).text}`}>{h.score}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
