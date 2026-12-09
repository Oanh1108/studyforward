"use client";

import { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { adminApi, type AdminUserItem } from '@/lib/adminApi';
import { courseVideosApi } from '@/lib/courseVideosApi';
import { errorMessage } from '@/lib/errors';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { toast } from '@/lib/toastStore';
import { focusRing } from '../dictation/PracticeParts';

const PAGE = 50;

/** An admin gives one account the chosen playlists, or takes them back, in one step. */
export function BulkAccessModal({ testNames, onClose }: { testNames: string[]; onClose: () => void }) {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<AdminUserItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // wait for typing to pause
    const timer = setTimeout(() => {
      adminApi.getUsers({ search, page: 1, limit: PAGE }).then(
        (res) => {
          if (!alive) return;
          setUsers(res.users);
          setTotal(res.total);
        },
        (err) => alive && setError(errorMessage(err, 'Không tải được danh sách tài khoản.')),
      );
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [search]);

  const apply = async (user: AdminUserItem, allowed: boolean) => {
    const key = `${user.id}:${allowed}`;
    setBusy(key);
    setError(null);
    try {
      await courseVideosApi.setPlaylistAccessMany(testNames, user.id, allowed);
      toast.success(`${allowed ? 'Đã cấp' : 'Đã thu hồi'} ${testNames.length} đề cho ${user.name}`);
    } catch (err) {
      setError(errorMessage(err, 'Chưa lưu được quyền. Thử lại.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ModalDialog isOpen onClose={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="bulk-access-title" className="flex min-h-0 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="bulk-access-title" className="text-lg font-extrabold text-[var(--text-primary)]">Cấp quyền cho {testNames.length} đề</h2>
            <p className="text-sm text-[var(--text-secondary)]">Chọn tài khoản rồi bấm Cấp hoặc Thu hồi: áp dụng cho tất cả đề đã chọn.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <label className="relative block">
          <span className="sr-only">Tìm tài khoản</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo họ tên hoặc email..." className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none" />
        </label>

        {error && <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

        {users === null ? (
          !error && <Loader2 className="mx-auto my-6 h-6 w-6 animate-spin text-[var(--brand)]" aria-label="Đang tải" />
        ) : (
          <ul className="max-h-80 min-h-0 space-y-1.5 overflow-y-auto">
            {users.map((u) => {
              const admin = u.role === 'admin';
              return (
                <li key={u.id} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-[var(--text-primary)]">{u.name}</span>
                    <span className="block truncate text-xs text-[var(--text-muted)]">{u.email}</span>
                  </span>
                  {admin ? (
                    <span className="shrink-0 text-xs font-bold text-[var(--text-muted)]">Quản trị viên xem được tất cả</span>
                  ) : (
                    <>
                      <button type="button" disabled={busy !== null} onClick={() => apply(u, true)} className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 text-xs font-bold text-[var(--text-inverse)] hover:bg-[var(--brand-hover)] disabled:opacity-50 ${focusRing}`}>
                        {busy === `${u.id}:true` && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                        Cấp
                      </button>
                      <button type="button" disabled={busy !== null} onClick={() => apply(u, false)} className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50 ${focusRing}`}>
                        {busy === `${u.id}:false` && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                        Thu hồi
                      </button>
                    </>
                  )}
                </li>
              );
            })}
            {users.length === 0 && <li className="py-4 text-center text-sm text-[var(--text-muted)]">Không tìm thấy tài khoản.</li>}
          </ul>
        )}
        {total > PAGE && <p className="text-xs text-[var(--text-muted)]">Đang hiện {PAGE}/{total} tài khoản, hãy tìm theo tên để thấy người khác.</p>}
      </div>
    </ModalDialog>
  );
}
