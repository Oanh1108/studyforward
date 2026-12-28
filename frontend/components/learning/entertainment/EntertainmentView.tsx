"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clapperboard, Loader2, Lock, Play, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { useT } from '@/lib/i18n/useT';
import { mediaApi } from '@/lib/mediaApi';
import { userStatsApi } from '@/lib/userStatsApi';
import { errorMessage } from '@/lib/errors';
import { extractYouTubeId, type TranscriptSegment } from '@/lib/youtubeUtils';
import { toLessonSegments } from '@/lib/youtubeLessonState';
import { splitSegments } from '@/lib/listening/split';
import { COVERS, LEVELS, LIBRARY, MUSIC, type Level } from '@/lib/listening/library';
import { useSessionState } from '@/lib/sessionState';
import { clock, goalReached, songCasing } from '@/lib/entertainment/watch';
import { WatchView } from './WatchView';
import { NewsView } from './NewsView';
import { card, focusRing, primary, quiet } from './ui';

interface Picked { id: string; title: string }
const sanitizePicked = (raw: unknown): Picked | null | undefined => {
  if (raw === null) return null;
  const v = raw as Picked | undefined;
  return v && /^[\w-]{11}$/.test(v.id) && typeof v.title === 'string' ? { id: v.id, title: v.title } : undefined;
};

type Goal = { today: number; goal: number } | 'loading' | 'failed';

/** Videos to relax with, opened once today's study goal is done. */
export function EntertainmentView() {
  const { isAdmin } = useAuth();
  const t = useT();
  const [goal, setGoal] = useState<Goal>('loading');
  const load = useCallback(() => {
    userStatsApi.getMyStats().then(
      (s) => setGoal({ today: s.todayMinutes ?? 0, goal: s.dailyGoalMinutes ?? 0 }),
      () => setGoal('failed'),
    );
  }, []);
  useEffect(() => load(), [load]);

  if (goal === 'loading') {
    return <p className="flex items-center justify-center gap-2 p-10 text-sm font-semibold text-[var(--text-secondary)]"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {t('Đang mở góc giải trí...')}</p>;
  }
  const reached = goal !== 'failed' && goalReached(goal.today, goal.goal);
  if (!reached && !isAdmin) {
    return (
      <div className={`${card} mx-auto mt-6 flex max-w-md flex-col items-center gap-4 p-8 text-center`}>
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/15 text-amber-600"><Lock className="h-7 w-7" aria-hidden /></span>
        {goal === 'failed' ? (
          <>
            <p className="text-sm text-[var(--text-secondary)]">{t('Chưa xem được tiến độ hôm nay của bạn.')}</p>
            <button type="button" onClick={() => { setGoal('loading'); load(); }} className={primary}><RefreshCw className="h-4 w-4" aria-hidden /> {t('Thử lại')}</button>
          </>
        ) : (
          <>
            <h1 className="text-xl font-black text-[var(--text-primary)]">{t('Học xong rồi hãy chơi nhé')}</h1>
            <p className="text-sm text-[var(--text-secondary)]">{t('Đạt mục tiêu hôm nay để mở góc giải trí. Còn {n} phút nữa.', { n: goal.goal - goal.today })}</p>
            <div className="w-full space-y-1">
              <div role="progressbar" aria-label={t('Mục tiêu hôm nay')} aria-valuemin={0} aria-valuemax={goal.goal} aria-valuenow={goal.today} className="h-3 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${(goal.today / goal.goal) * 100}%` }} />
              </div>
              <p className="text-xs font-bold tabular-nums text-[var(--text-muted)]">{t('{done} / {goal} phút', { done: goal.today, goal: goal.goal })}</p>
            </div>
            <Link href="/dictation" className={primary}>{t('Đi học tiếp')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </>
        )}
      </div>
    );
  }
  return <Cinema adminPreview={!reached} />;
}

type Tab = 'video' | 'news';
const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'video', label: 'Video' },
  { id: 'news', label: 'Đọc báo' },
];
const sanitizeTab = (raw: unknown): Tab | undefined => (raw === 'video' || raw === 'news' ? raw : undefined);

type Filter = 'all' | 'music' | 'vietnam-today' | Level;
const ALL_VIDEOS = [...LIBRARY, ...MUSIC];
const MUSIC_IDS = new Set(MUSIC.map((v) => v.id));
const FILTERS: readonly { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'music', label: 'Âm nhạc' },
  { id: 'vietnam-today', label: 'Vietnam Today' },
  ...LEVELS.map((l) => ({ id: l, label: l })),
];

function Cinema({ adminPreview }: { adminPreview: boolean }) {
  const { currentLanguage } = useAuth();
  const t = useT();
  const [picked, setPicked, restored] = useSessionState<Picked | null>('entertainment:video', null, sanitizePicked);
  const [lines, setLines] = useState<{ id: string; list: TranscriptSegment[] } | null>(null);
  const [tab, setTab] = useSessionState<Tab>('entertainment:tab', 'video', sanitizeTab);
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [link, setLink] = useState('');
  const [badLink, setBadLink] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const linkRef = useRef<HTMLInputElement>(null);
  const error = picked && failure?.id === picked.id ? failure.message : null;

  useEffect(() => {
    if (!picked) return;
    let gone = false;
    const fail = (message: string) => !gone && setFailure({ id: picked.id, message });
    const none = t('Video này không lấy được phụ đề. Bạn thử video khác nhé.');
    mediaApi.fetchTranscript(picked.id).then(
      (res) => {
        if (gone) return;
        // Song lyrics have no punctuation; each caption line is one lyric line.
        const isMusic = MUSIC_IDS.has(picked.id);
        const raw = res.success ? splitSegments(toLessonSegments(res.segments), isMusic ? 'short' : 'sentence') : [];
        const list = isMusic ? raw.map((line) => ({ ...line, text: songCasing(line.text) })) : raw;
        if (list.length) setLines({ id: picked.id, list });
        else fail(none);
      },
      (e) => fail(errorMessage(e, none)),
    );
    return () => {
      gone = true;
    };
  }, [picked, attempt, t]);

  const choose = (next: Picked | null) => {
    setFailure(null);
    setBadLink(false);
    setPicked(next);
    if (!next) setLines(null);
  };
  const open = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractYouTubeId(link.trim());
    if (id) return choose({ id, title: t('Video của bạn') });
    setBadLink(true);
    linkRef.current?.focus();
  };

  if (!restored) return null;

  if (picked) {
    if (lines?.id === picked.id) return <WatchView key={picked.id} videoId={picked.id} title={picked.title} lines={lines.list} song={MUSIC_IDS.has(picked.id)} onBack={() => choose(null)} />;
    return (
      <div className={`${card} mx-auto mt-6 flex max-w-md flex-col items-center gap-3 p-8 text-center`}>
        {error ? (
          <>
            <p role="alert" className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => { setFailure(null); setAttempt((n) => n + 1); }} className={primary}><RefreshCw className="h-4 w-4" aria-hidden /> {t('Thử lại')}</button>
              <button type="button" onClick={() => choose(null)} className={quiet}>{t('Chọn video khác')}</button>
            </div>
          </>
        ) : (
          <>
            <Loader2 className="h-6 w-6 animate-spin text-[var(--brand-text)]" aria-hidden />
            <p role="status" className="text-sm font-semibold text-[var(--text-secondary)]">{t('Đang lấy phụ đề...')}</p>
            <button type="button" onClick={() => choose(null)} className={quiet}>{t('Hủy')}</button>
          </>
        )}
      </div>
    );
  }

  const switcher = (
    <div role="group" aria-label={t('Chọn mục')} className="flex rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
      {TABS.map((item) => (
        <button key={item.id} type="button" aria-pressed={tab === item.id} onClick={() => setTab(item.id)} className={`min-h-9 cursor-pointer rounded-full px-4 text-sm font-extrabold ${focusRing} ${tab === item.id ? 'bg-[var(--brand)] text-[var(--on-brand)]' : 'text-[var(--text-secondary)]'}`}>
          {t(item.label)}
        </button>
      ))}
      <a
        href="/entertainment/farm-25d"
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex min-h-9 items-center rounded-full px-4 text-sm font-extrabold text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${focusRing}`}
      >
        {t('Nông trại 2.5D')}
      </a>
    </div>
  );
  const note = adminPreview && <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">{t('Bạn là quản trị viên nên vào được ngay. Người học khác chỉ vào được khi đạt mục tiêu ngày.')}</p>;
  if (tab === 'news') return <NewsView switcher={switcher} note={note} />;

  const english = currentLanguage === 'en';
  // the ready-made videos are English; other courses start from the link above
  const videos = !english ? [] :
    filter === 'all'
      ? ALL_VIDEOS
      : filter === 'music'
        ? MUSIC
        : filter === 'vietnam-today'
          ? LIBRARY.filter((v) => v.series === 'Vietnam Today')
          : ALL_VIDEOS.filter((v) => v.level === filter);
  return (
    <div className="w-full space-y-4 pb-28">
      <header className={`${card} space-y-3 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-xl font-black text-[var(--text-primary)]"><Clapperboard className="h-6 w-6 text-[var(--brand-text)]" aria-hidden /> {t('Góc giải trí')}</h1>
          {switcher}
        </div>
        <p className="text-sm text-[var(--text-secondary)]">{t('Xem video hoặc nghe nhạc trên YouTube, vừa xem vừa học. Dán đường dẫn bài hát hay video bạn thích, hoặc chọn bên dưới.')}</p>
        {note}
        <form onSubmit={open} className="flex flex-col gap-2 sm:flex-row">
          <input ref={linkRef} value={link} onChange={(e) => { setLink(e.target.value); setBadLink(false); }} aria-label={t('Đường dẫn YouTube')} aria-invalid={badLink} placeholder="https://www.youtube.com/watch?v=..." className={`min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-sm text-[var(--text-primary)] ${focusRing}`} />
          <button type="submit" disabled={!link.trim()} className={`${primary} !min-h-11`}><Play className="h-4 w-4" aria-hidden /> {t('Xem')}</button>
        </form>
        {badLink && <p role="alert" className="text-sm font-semibold text-rose-600">{t('Đường dẫn YouTube chưa đúng.')}</p>}
      </header>

      <div role="group" aria-label={t('Lọc video')} className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className={`min-h-9 cursor-pointer rounded-full border px-3.5 text-xs font-extrabold ${focusRing} ${filter === f.id ? 'border-transparent bg-[var(--brand)] text-[var(--on-brand)]' : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)]'}`}>
            {f.id === 'all' || f.id === 'music' ? t(f.label) : f.label}
          </button>
        ))}
      </div>

      {videos.length === 0 && <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm font-semibold text-[var(--text-secondary)]">{t('Khóa này chưa có video gợi ý. Hãy dán đường dẫn YouTube bằng tiếng bạn đang học ở trên để xem.')}</p>}
      <ul aria-label={t('Video gợi ý')} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {videos.map((v) => (
          <li key={v.id}>
            <button type="button" onClick={() => choose({ id: v.id, title: v.title })} className={`${card} flex h-full w-full cursor-pointer flex-col overflow-hidden !rounded-2xl text-left hover:border-[var(--brand)] ${focusRing}`}>
              <span className="relative block aspect-video w-full overflow-hidden bg-[var(--bg-muted)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail */}
                <img
                  src={COVERS[v.id]?.src ?? `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`}
                  alt=""
                  loading="lazy"
                  onLoad={(e) => {
                    if (e.currentTarget.naturalWidth <= 120 && !e.currentTarget.src.endsWith('hqdefault.jpg')) {
                      e.currentTarget.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
                    }
                  }}
                  onError={(e) => {
                    if (!e.currentTarget.src.endsWith('hqdefault.jpg')) {
                      e.currentTarget.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
                    }
                  }}
                  className={`absolute inset-0 h-full w-full object-cover ${COVERS[v.id]?.zoom ? 'scale-[1.35]' : ''}`}
                />
                <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-black text-[#14532d]">{v.level}</span>
                <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 text-[11px] font-bold tabular-nums text-white">{clock(v.seconds)}</span>
              </span>
              <span className="block space-y-0.5 p-3">
                <span className="line-clamp-2 text-sm font-extrabold text-[var(--text-primary)]">{v.title}</span>
                <span className="block text-xs text-[var(--text-muted)]">{v.series}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
