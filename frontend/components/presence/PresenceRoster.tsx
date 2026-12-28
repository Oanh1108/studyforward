"use client";

import { useCallback, useEffect, useState } from 'react';
import { adminApi, type PresenceEntry, type PresenceRoster as Roster } from '@/lib/adminApi';
import { useAuth } from '@/lib/authContext';
import { UI_LOCALE } from '@/lib/i18n';
import { useT } from '@/lib/i18n/useT';
import { spans, startOfVietnamDayMs } from '@/lib/presenceFormat';

const REFRESH_MS = 30_000;
const TICK_MS = 15_000;

const STATUS = {
  studying: { label: 'Đang học', dot: 'bg-blue-500', chip: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25' },
  online: { label: 'Online', dot: 'bg-emerald-500', chip: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25' },
  offline: { label: 'Offline', dot: 'bg-slate-400', chip: 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border)]' },
} as const;

type Filter = 'all' | 'online' | 'offline';

function Row({ entry, now }: { entry: PresenceEntry; now: number }) {
  const { currentLanguage } = useAuth();
  const t = useT();
  const s = STATUS[entry.status];
  const span = spans(entry, now);
  return (
    <tr className="hover:bg-[var(--bg-subtle)] transition-colors">
      <td className="p-3">
        <div className="font-bold text-[var(--text-primary)]">
          {entry.name}
          {entry.role === 'admin' && (
            <span className="ml-1.5 rounded-full border border-purple-500/20 bg-purple-500/10 px-1.5 py-0.5 text-[9px] font-bold text-purple-600 dark:text-purple-400">
              ADMIN
            </span>
          )}
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">{entry.email}</div>
      </td>
      <td className="p-3">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${s.chip}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
          {t(s.label)}
        </span>
      </td>
      <td className="p-3 tabular-nums text-[var(--text-secondary)]">{span.here ?? '—'}</td>
      <td className="p-3 tabular-nums text-[var(--text-secondary)]">
        {span.gone ?? '—'}
        {span.lastVisit && <div className="text-[10px] text-[var(--text-muted)]">{t('lần trước online {time}', { time: span.lastVisit })}</div>}
      </td>
      <td className="p-3 tabular-nums text-[var(--text-secondary)]">
        {entry.studyMinutesToday > 0 ? t('{n} phút', { n: entry.studyMinutesToday }) : '—'}
      </td>
      <td className="p-3 whitespace-nowrap tabular-nums text-[var(--text-muted)]">
        {new Date(entry.lastSeenAt).toLocaleTimeString(UI_LOCALE[currentLanguage], { hour: '2-digit', minute: '2-digit' })}
      </td>
    </tr>
  );
}

/** Who is around and who left, refreshed on its own while the admin has the page open. */
export function PresenceRoster() {
  const t = useT();
  const [roster, setRoster] = useState<Roster | null>(null);
  const [skew, setSkew] = useState(0); // server clock minus this browser's, so minutes stay right on a wrong clock
  const [now, setNow] = useState(() => Date.now());
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    if (document.visibilityState !== 'visible') return;
    try {
      const data = await adminApi.getPresence();
      setRoster(data);
      setSkew(Date.parse(data.serverNow) - Date.now());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
    const refresh = setInterval(() => void load(), REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), TICK_MS);
    const onVisible = () => {
      setNow(Date.now());
      void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(refresh);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const entries = roster?.entries ?? [];
  const onlineCount = entries.filter((e) => e.status !== 'offline').length;
  const shown = entries.filter((e) => (filter === 'all' ? true : filter === 'online' ? e.status !== 'offline' : e.status === 'offline'));
  const serverNow = now + skew;
  const studyingCount = entries.filter((e) => e.status === 'studying').length;
  const todayCount = entries.filter((e) => Date.parse(e.lastSeenAt) >= startOfVietnamDayMs(serverNow)).length;

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4 shadow-sm md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
          <span aria-hidden="true">👀</span>
          <span>{t('Ai đang truy cập')}</span>
          <span className="text-xs font-semibold text-[var(--text-muted)]">
            {t('{online} online · {studying} đang học · {today} vào hôm nay', { online: onlineCount, studying: studyingCount, today: todayCount })}
          </span>
        </h3>
        <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-xs font-bold">
          {([
            ['all', 'Tất cả'],
            ['online', 'Đang online'],
            ['offline', 'Đã rời'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              aria-pressed={filter === id}
              className={`rounded-lg px-2.5 py-1 transition-colors ${
                filter === id ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t(label)}
            </button>
          ))}
        </div>
      </div>

      {failed && !roster ? (
        <p className="py-6 text-center text-xs text-[var(--text-muted)]">{t('Chưa tải được danh sách. Thử lại sau ít giây.')}</p>
      ) : !roster ? (
        <p className="py-6 text-center text-xs text-[var(--text-muted)]">{t('Đang tải...')}</p>
      ) : shown.length === 0 ? (
        <p className="py-6 text-center text-xs text-[var(--text-muted)]">{t('Không có ai trong mục này.')}</p>
      ) : (
        <div className="max-h-[420px] overflow-auto rounded-xl border border-[var(--border)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 border-b border-[var(--border)] bg-[var(--bg-subtle)] font-bold text-[var(--text-secondary)]">
              <tr>
                <th className="p-3">{t('Người dùng')}</th>
                <th className="p-3">{t('Trạng thái')}</th>
                <th className="p-3">{t('Đã online')}</th>
                <th className="p-3">{t('Đã rời')}</th>
                <th className="p-3">{t('Học hôm nay')}</th>
                <th className="p-3">{t('Thấy lúc')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {shown.map((e) => (
                <Row key={e.userId} entry={e} now={serverNow} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[10px] text-[var(--text-muted)]">
        {t('Mỗi người báo mặt mỗi phút khi đang mở ứng dụng. Quá 2,5 phút không báo thì tính là đã rời, nên số phút "đã rời" có thể lệch tới khoảng 2 phút.')}
      </p>
    </div>
  );
}
