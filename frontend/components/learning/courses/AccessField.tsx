"use client";

import { useEffect, useState } from 'react';
import { Globe, Loader2, Lock, Search } from 'lucide-react';
import { adminApi, type AdminUserItem } from '@/lib/adminApi';
import { errorMessage } from '@/lib/errors';
import { focusRing } from '../dictation/PracticeParts';
import type { AccessDraft } from './useAccessDraft';

const PAGE = 50;

/** Public or private, and for a private playlist which accounts may watch it. Saved with the video. */
export function AccessField({ draft, disabled }: { draft: AccessDraft; disabled?: boolean }) {
  const { isPublic, setPublic, userIds, toggleUser, loading, loadFailed, playlist } = draft;
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<AdminUserItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isPublic) return;
    let alive = true;
    const timer = setTimeout(() => {
      adminApi.getUsers({ search, page: 1, limit: PAGE }).then(
        (res) => {
          if (!alive) return;
          setUsers(res.users);
          setTotal(res.total);
          setError(null);
        },
        (err) => alive && setError(errorMessage(err, 'Không tải được danh sách tài khoản.')),
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [search, isPublic]);

  const options = [
    { value: true, icon: Globe, name: 'Công khai', hint: 'Mọi tài khoản đã đăng nhập đều xem được' },
    { value: false, icon: Lock, name: 'Riêng tư', hint: 'Chỉ quản trị viên và các tài khoản được chọn' },
  ] as const;

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-2 rounded-2xl border border-[var(--border)] p-3">
      <legend className="px-1 text-sm font-bold text-[var(--text-primary)]">Quyền xem</legend>
      <p className="text-xs text-[var(--text-muted)]">
        {playlist ? <>Áp dụng cho cả danh sách “{playlist}”, tức mọi video cùng tên đề hoặc chủ đề.</> : 'Nhập tên đề hoặc chủ đề ở trên để chọn quyền cho danh sách đó.'}
        {loading && <Loader2 className="ml-1 inline h-3 w-3 animate-spin" aria-label="Đang tải" />}
      </p>
      {loadFailed && <p role="alert" className="text-xs font-semibold text-amber-700 dark:text-amber-300">Chưa đọc được quyền hiện tại của danh sách này, nên phần quyền sẽ không được thay đổi khi lưu.</p>}

      <div role="radiogroup" aria-label="Chế độ xem" className="grid grid-cols-2 gap-2">
        {options.map(({ value, icon: Icon, name, hint }) => {
          const on = isPublic === value;
          return (
            <label key={name} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 ${on ? 'border-[var(--brand)] bg-[var(--brand-light)]' : 'border-[var(--border)] hover:border-[var(--brand)]'}`}>
              <input type="radio" name="playlist-visibility" checked={on} onChange={() => setPublic(value)} className="mt-1 accent-[var(--brand)]" />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]"><Icon className="h-4 w-4" aria-hidden="true" /> {name}</span>
                <span className="block text-xs text-[var(--text-muted)]">{hint}</span>
              </span>
            </label>
          );
        })}
      </div>

      {!isPublic && (
        <div className="space-y-2">
          <label className="relative block">
            <span className="sr-only">Tìm tài khoản</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Tìm theo họ tên hoặc email..." className={`min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none`} />
          </label>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">{userIds.size} tài khoản được xem</p>
          {error && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
          {users === null ? (
            !error && <Loader2 className="mx-auto my-3 h-5 w-5 animate-spin text-[var(--brand)]" aria-label="Đang tải" />
          ) : (
            <ul className="max-h-44 space-y-1 overflow-y-auto">
              {users.map((u) => {
                const admin = u.role === 'admin';
                return (
                  <li key={u.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 hover:border-[var(--brand)]">
                      <input type="checkbox" checked={admin || userIds.has(u.id)} disabled={admin} onChange={(e) => toggleUser(u.id, e.target.checked)} className={`h-4 w-4 shrink-0 accent-[var(--brand)] ${focusRing}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-[var(--text-primary)]">{u.name}</span>
                        <span className="block truncate text-xs text-[var(--text-muted)]">{u.email}</span>
                      </span>
                      {admin && <span className="shrink-0 text-xs font-bold text-[var(--text-muted)]">Quản trị viên</span>}
                    </label>
                  </li>
                );
              })}
              {users.length === 0 && <li className="py-3 text-center text-xs text-[var(--text-muted)]">Không tìm thấy tài khoản.</li>}
            </ul>
          )}
          {total > PAGE && <p className="text-xs text-[var(--text-muted)]">Đang hiện {PAGE}/{total} tài khoản, hãy tìm theo tên để thấy người khác.</p>}
        </div>
      )}
    </fieldset>
  );
}
