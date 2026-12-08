"use client";

import { useEffect, useState } from 'react';
import { Globe, Loader2, Search, X } from 'lucide-react';
import { adminApi, type AdminUserItem } from '@/lib/adminApi';
import { courseVideosApi } from '@/lib/courseVideosApi';
import { errorMessage } from '@/lib/errors';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { focusRing } from '../dictation/PracticeParts';

const PAGE = 50;
/** The server's id for "every account". */
const EVERYONE = 0;

/** An admin opens one playlist to everybody, or ticks the accounts that may watch it. Every change is saved at once. */
export function PlaylistAccessModal({ testName, onClose }: { testName: string; onClose: () => void }) {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<AdminUserItem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [granted, setGranted] = useState<Set<number> | null>(null);
  const [saving, setSaving] = useState<number | null>(null);
  const [isPublic, setPublic] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    courseVideosApi.playlistAccess(testName).then(
      (res) => {
        setPublic(res.isPublic);
        setGranted(new Set(res.userIds));
      },
      (err) => setError(errorMessage(err, 'Không tải được danh sách quyền.')),
    );
  }, [testName]);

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

  const toggle = async (userId: number, allowed: boolean) => {
    setSaving(userId);
    setError(null);
    try {
      await courseVideosApi.setPlaylistAccess(testName, userId, allowed);
      if (userId === EVERYONE) return setPublic(allowed);
      setGranted((now) => {
        const next = new Set(now);
        if (allowed) next.add(userId);
        else next.delete(userId);
        return next;
      });
    } catch (err) {
      setError(errorMessage(err, 'Chưa lưu được quyền. Thử lại.'));
    } finally {
      setSaving(null);
    }
  };

  return (
    <ModalDialog isOpen onClose={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="access-title" className="flex min-h-0 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="access-title" className="text-lg font-extrabold text-[var(--text-primary)]">Cấp quyền xem</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              {testName}
              {granted && <> · {isPublic ? 'mọi tài khoản đều xem được' : `${granted.size} tài khoản được xem`}</>}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {granted && (
          <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 ${isPublic ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-[var(--border)]'}`}>
            <Globe className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-[var(--text-primary)]">Công khai</span>
              <span className="block text-xs text-[var(--text-muted)]">Mọi tài khoản đã đăng nhập đều xem được</span>
            </span>
            {saving === EVERYONE && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--brand)]" aria-label="Đang lưu" />}
            <input type="checkbox" role="switch" checked={isPublic} disabled={saving !== null} onChange={(e) => toggle(EVERYONE, e.target.checked)} className="h-5 w-5 shrink-0 accent-emerald-600" />
          </label>
        )}

        <label className="relative block">
          <span className="sr-only">Tìm tài khoản</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo họ tên hoặc email..." className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] pl-9 pr-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none" />
        </label>

        {error && <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

        {users === null || granted === null ? (
          !error && <Loader2 className="mx-auto my-6 h-6 w-6 animate-spin text-[var(--brand)]" aria-label="Đang tải" />
        ) : (
          <ul className="max-h-80 min-h-0 space-y-1.5 overflow-y-auto">
            {users.map((u) => {
              const admin = u.role === 'admin';
              return (
                <li key={u.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] px-3 py-2 hover:border-[var(--brand)]">
                    <input type="checkbox" checked={admin || isPublic || granted.has(u.id)} disabled={admin || isPublic || saving !== null} onChange={(e) => toggle(u.id, e.target.checked)} className="h-4 w-4 shrink-0 accent-[var(--brand)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-[var(--text-primary)]">{u.name}</span>
                      <span className="block truncate text-xs text-[var(--text-muted)]">{u.email}</span>
                    </span>
                    {admin && <span className="shrink-0 text-xs font-bold text-[var(--text-muted)]">Quản trị viên</span>}
                    {saving === u.id && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--brand)]" aria-label="Đang lưu" />}
                  </label>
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
