"use client";

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronDown, Languages, Loader2, Shuffle, Sparkles, Volume2 } from 'lucide-react';
import { speakingApi, SpeakingStatData } from '@/lib/speakingApi';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { toast, useToastStore } from '@/lib/toastStore';
import { errorMessage } from '@/lib/errors';
import { LANGUAGE_LABEL } from '@/lib/speaking/practice';
import { useSuppressTetMusic } from './tet/useTetMusic';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const COUNTS = [5, 10, 20];
const CHOICE_KEY = 'speakingChoice';

const TOPIC_IMAGES: Record<string, string> = {
  'Giới thiệu bản thân': '/images/speaking/intro.jpg',
  'Sinh hoạt': '/images/speaking/daily.jpg',
  'Gia đình': '/images/speaking/family.jpg',
  'Công việc': '/images/speaking/work.jpg',
  'Học tập': '/images/speaking/study.jpg',
  'Mua sắm': '/images/speaking/shopping.jpg',
  'Nhà hàng': '/images/speaking/restaurant.jpg',
  'Du lịch': '/images/speaking/travel.jpg',
  'Giao thông': '/images/speaking/transport.jpg',
  'Sức khỏe': '/images/speaking/health.jpg',
  'Sở thích': '/images/speaking/hobbies.jpg',
  'Công nghệ': '/images/speaking/tech.jpg',
  'Phỏng vấn xin việc': '/images/speaking/work.jpg',
  'Thời tiết & Môi trường': '/images/speaking/weather.jpg',
  'Thể thao & Giải trí': '/images/speaking/health.jpg',
  'Tài chính cá nhân': '/images/speaking/finance.jpg',
  'Cảm xúc & Giao tiếp': '/images/speaking/intro.jpg',
  'Văn hóa & Lễ hội': '/images/speaking/family.jpg',
};

const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[var(--shadow-sm)]';

interface Data {
  language: string;
  stats: SpeakingStatData[];
}

export function SpeakingView() {
  useSuppressTetMusic(true);
  const t = useT();
  const { currentLanguage } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const stats = await speakingApi.getStats(currentLanguage);
      setData({
        language: currentLanguage,
        stats: stats.stats,
      });
    } catch (err) {
      setError(errorMessage(err, t('Không tải được dữ liệu luyện nói.')));
    }
  }, [currentLanguage, t]);

  useEffect(() => {
    // loading data on mount; state is only set after the requests resolve
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (error) {
    return (
      <div role="alert" className={`${card} mx-auto max-w-md p-8 text-center`}>
        <p className="font-semibold text-rose-600 dark:text-rose-400">{error}</p>
        <button onClick={load} className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">{t('Thử lại')}</button>
      </div>
    );
  }
  if (!data || data.language !== currentLanguage) {
    return (
      <div className="flex justify-center p-12" role="status" aria-label={t('Đang tải')}>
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
  const t = useT();
  const router = useRouter();
  const { language, stats } = data;
  const [choice, setChoice] = useState(() => initialChoice(stats));
  const [busy, setBusy] = useState<'start' | 'seed' | null>(null);
  const [showAllTopics, setShowAllTopics] = useState(false);

  const { topic, level, mode } = choice;
  const countOf = (t: string, l: string) => stats.find((s) => s.topic === t && s.level === l)?.count ?? 0;
  const topics = [...new Set(stats.map((s) => s.topic))];
  const available = countOf(topic, level);
  const count = Math.min(choice.count, available);

  // said once per empty choice; moving to another one takes the old notice away instead of stacking them
  const emptyNotice = available === 0 ? t('Chưa có câu ở {topic} ({level}). Hãy chọn chủ đề/trình độ khác hoặc bấm AI tạo thêm câu.', { topic: t(topic), level }) : null;
  useEffect(() => {
    if (!emptyNotice) return;
    toast.warning(emptyNotice);
    return () => {
      const { toasts, removeToast } = useToastStore.getState();
      toasts.filter((t) => t.message === emptyNotice).forEach((t) => removeToast(t.id));
    };
  }, [emptyNotice]);
  const set = (patch: Partial<typeof choice>) => {
    setChoice((c) => ({ ...c, ...patch }));
  };

  const start = async (settings: { topic: string; level: string; mode: string; count: number }) => {
    setBusy('start');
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
      toast.error(errorMessage(err, t('Không tạo được phiên luyện.')));
      setBusy(null);
    }
  };

  const seed = async () => {
    setBusy('seed');
    try {
      const res = await speakingApi.seedAiPrompts(topic, level, language);
      await onReload();
      toast.success(res.message);
    } catch (err) {
      toast.error(errorMessage(err, t('Chưa tạo thêm được câu.')));
    } finally {
      setBusy(null);
    }
  };

  const modes = [
    { id: 'read', title: t('Đọc câu mẫu'), Icon: Volume2 },
    { id: 'translate', title: t('Dịch nói Việt → {lang}', { lang: t(LANGUAGE_LABEL[language] ?? 'ngoại ngữ') }), Icon: Languages },
  ];

  return (
    <div className="space-y-5 pb-16">
      {/* Transparent Top Control Header */}
      <header className="space-y-4 py-1">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--text-primary)]">
              {t('Phòng luyện nói AI')}
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
              {t('Chủ đề đang chọn:')} <strong className="text-[var(--brand-text)]">{t(topic)}</strong> · {t('{n} câu khả dụng', { n: available })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {available < 20 && (
              <button
                type="button"
                onClick={seed}
                disabled={busy !== null}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--brand)]/25 bg-[var(--brand-light)]/70 px-3.5 text-xs sm:text-sm font-bold text-[var(--brand-text)] hover:bg-[var(--brand-light)] disabled:opacity-50 cursor-pointer"
              >
                {busy === 'seed' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
                {t('AI tạo thêm câu')}
              </button>
            )}
            <button
              type="button"
              onClick={() => start({ topic, level, mode, count })}
              disabled={busy !== null || available === 0}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-5 text-sm font-bold text-[var(--on-brand)] shadow-sm hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              {busy === 'start' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-label={t('Đang tạo')} />
              ) : (
                <>
                  {t('Bắt đầu luyện')} <ArrowRight className="h-4 w-4" aria-hidden />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Inline Mode + Level + Count Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div role="group" aria-label={t('Chế độ luyện')} className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-card)]/90 p-1 shadow-2xs backdrop-blur-md">
            {modes.map((m) => {
              const selected = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => set({ mode: m.id })}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--brand)] text-[var(--on-brand)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <m.Icon className="h-3.5 w-3.5" aria-hidden />
                  {m.title}
                </button>
              );
            })}
          </div>

          <div role="group" aria-label={t('Trình độ')} className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)]/90 p-1 shadow-2xs backdrop-blur-md">
            {LEVELS.map((l) => {
              const cnt = countOf(topic, l);
              const selected = level === l;
              const empty = cnt === 0 && !selected;
              return (
                <button
                  key={l}
                  type="button"
                  aria-pressed={selected}
                  title={empty ? t('Chưa có câu hỏi ở trình độ này') : undefined}
                  onClick={() => set({ level: l })}
                  className={`h-8 rounded-full px-3 text-xs font-bold transition-colors ${
                    selected
                      ? 'cursor-pointer bg-[var(--brand)] text-[var(--on-brand)] shadow-xs'
                      : empty
                        ? 'cursor-not-allowed text-[var(--text-primary)] opacity-45'
                        : 'cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
                  }`}
                >
                  {l}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 sm:ml-auto">
            <span className="text-xs font-semibold text-zinc-400">{t('Số câu:')}</span>
            <div role="group" aria-label={t('Số câu mỗi lượt')} className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-card)]/90 p-1 shadow-2xs backdrop-blur-md">
              {COUNTS.map((n) => {
                const disabled = n !== 5 && available < n;
                const selected = choice.count === n && !disabled;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    onClick={() => set({ count: n })}
                    className={`h-8 rounded-full px-3 text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? 'bg-[var(--brand)] text-[var(--on-brand)] shadow-xs'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
                    }`}
                  >
                    {t('{n} câu', { n })}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

      </header>

      {/* Main Illustrated Topic Card Gallery */}
      <section className={`${card} p-5 md:p-6`} aria-labelledby="speaking-topics-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="speaking-topics-title" className="text-base font-extrabold text-[var(--text-primary)]">
              {t('Chọn chủ đề luyện nói')} <span className="ml-1 text-sm font-semibold text-[var(--text-muted)]">({topics.length})</span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {t('Chọn một chủ đề bên dưới để cập nhật số câu khả dụng theo trình độ {level}.', { level })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const withSentences = topics.filter((item) => countOf(item, level) > 0 && item !== topic);
                const candidates = withSentences.length > 0 ? withSentences : topics.filter((item) => item !== topic);
                if (candidates.length === 0) return;
                const picked = candidates[Math.floor(Math.random() * candidates.length)];
                set({ topic: picked });
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-bold text-[var(--brand-text)] transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand-light)] cursor-pointer"
              title={t('Chọn ngẫu nhiên một chủ đề để luyện')}
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden />
              {t('Ngẫu nhiên')}
            </button>
            {topics.length > 12 && (
              <button
                type="button"
                onClick={() => setShowAllTopics((v) => !v)}
                aria-expanded={showAllTopics}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showAllTopics ? t('Thu gọn') : t('Xem tất cả ({n})', { n: topics.length })}
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAllTopics ? 'rotate-180' : ''}`} aria-hidden />
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {(() => {
            const base = showAllTopics ? topics : topics.slice(0, 12);
            const visible = showAllTopics || base.includes(topic) ? base : [...base.slice(0, 11), topic];
            return visible.map((topicName) => {
              const selected = topic === topicName;
              const cnt = countOf(topicName, level);
              const imgSrc = TOPIC_IMAGES[topicName] ?? '/images/speaking/intro.jpg';
              return (
                <button
                  key={topicName}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => set({ topic: topicName })}
                  className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all cursor-pointer hover:-translate-y-0.5 hover:shadow-md ${
                    selected
                      ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)] ring-2 ring-[var(--brand)]/30 shadow-sm'
                      : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--brand)]/50'
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]">
                    <Image
                      src={imgSrc}
                      alt={t(topicName)}
                      width={320}
                      height={200}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span
                      className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold backdrop-blur-xs shadow-2xs ${
                        selected
                          ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                          : 'bg-black/65 text-white'
                      }`}
                    >
                      {t('{n} câu', { n: cnt })}
                    </span>
                  </div>
                  <div className="flex flex-1 items-center p-2.5 sm:p-3">
                    <span className="line-clamp-2 text-xs sm:text-sm font-bold leading-snug">{t(topicName)}</span>
                  </div>
                </button>
              );
            });
          })()}
        </div>
      </section>
    </div>
  );
}
