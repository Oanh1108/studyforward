'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { adminApi, type StudyReport } from '@/lib/adminApi';
import { errorMessage } from '@/lib/errors';
import { formatStudied } from '@/lib/focus/studyRoom';

const card = 'rounded-2xl border border-[var(--border)] bg-[var(--bg-card)]';
const button = 'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 text-xs font-bold text-[var(--text-primary)] hover:border-blue-500 disabled:cursor-not-allowed disabled:opacity-50';
const minutes = (n: number) => (n > 0 ? formatStudied(n) : '–');

/** Who has studied and for how long: today, the last seven days and in all. */
export function AdminStudyTable() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [report, setReport] = useState<StudyReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  const reload = useCallback(() => setRound((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      adminApi.getStudyReport({ since: new Date().setHours(0, 0, 0, 0), search, page }).then(
        (data) => { if (alive) { setReport(data); setError(null); } },
        (e) => { if (alive) setError(errorMessage(e, 'Không tải được thời gian học.')); },
      );
    }, search ? 300 : 0); // wait for the typing to settle
    return () => { alive = false; clearTimeout(timer); };
  }, [search, page, round]);

  const totals: [string, string][] = report
    ? [
        ['Người học hôm nay', `${report.summary.learnersToday} người`],
        ['Tổng giờ học hôm nay', formatStudied(report.summary.minutesToday)],
        ['Tổng giờ học 7 ngày', formatStudied(report.summary.minutesWeek)],
      ]
    : [];

  return (
    <div className="space-y-4">
      {report && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {totals.map(([label, value]) => (
            <div key={label} className={`${card} p-4 text-center`}>
              <div className="text-[11px] font-bold uppercase text-[var(--text-muted)]">{label}</div>
              <div className="mt-1 text-2xl font-black tabular-nums text-blue-600">{value}</div>
            </div>
          ))}
        </div>
      )}

      <div className={`${card} space-y-3 p-4`}>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Tìm theo họ tên hoặc email</span>
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Tìm theo họ tên hoặc email..."
              className="min-h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </label>
          <button
            type="button"
            onClick={reload}
            aria-label="Làm mới"
            title="Làm mới"
            className={`${button} h-9 w-9 shrink-0 px-0!`}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}

        {!report ? (
          !error && <p className="p-8 text-center text-xs text-[var(--text-muted)]">Đang tải thời gian học...</p>
        ) : report.users.length === 0 ? (
          <p className="p-8 text-center text-xs text-[var(--text-muted)]">Không tìm thấy tài khoản nào.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)] font-bold text-[var(--text-secondary)]">
                <tr>
                  <th className="min-w-[200px] p-3">Người học</th>
                  <th className="min-w-[90px] p-3 text-right">Hôm nay</th>
                  <th className="min-w-[90px] p-3 text-right">7 ngày</th>
                  <th className="min-w-[90px] p-3 text-right">Tất cả</th>
                  <th className="min-w-[70px] p-3 text-right">Số phiên</th>
                  <th className="min-w-[140px] p-3">Học gần nhất</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] tabular-nums">
                {report.users.map((u) => (
                  <tr key={u.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="p-3">
                      <div className="font-bold text-[var(--text-primary)]">{u.name}</div>
                      <div className="text-[var(--text-muted)]">{u.email}</div>
                    </td>
                    <td className="p-3 text-right font-extrabold text-[var(--text-primary)]">{minutes(u.todayMinutes)}</td>
                    <td className="p-3 text-right text-[var(--text-secondary)]">{minutes(u.weekMinutes)}</td>
                    <td className="p-3 text-right text-[var(--text-secondary)]">{minutes(u.totalMinutes)}</td>
                    <td className="p-3 text-right text-[var(--text-secondary)]">{u.sessions}</td>
                    <td className="p-3 text-[var(--text-secondary)]">{u.lastStudiedAt ? new Date(u.lastStudiedAt).toLocaleString('vi-VN') : 'Chưa học'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {report && report.totalPages > 1 && (
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>Trang {report.page}/{report.totalPages} · {report.total} tài khoản</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPage(report.page - 1)} disabled={report.page <= 1} className={button}>Trước</button>
              <button type="button" onClick={() => setPage(report.page + 1)} disabled={report.page >= report.totalPages} className={button}>Sau</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
