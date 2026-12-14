"use client";

import { useCallback, useEffect, useState } from 'react';
import { EyeOff, Loader2, Users } from 'lucide-react';
import { studyGroupsApi, type GroupList as Listing } from '@/lib/studyGroupsApi';
import { focusRing } from '../dictation/PracticeParts';
import { StudyRoomView } from './StudyRoomView';
import { GroupList } from './groups/GroupList';
import { GroupGate } from './groups/GroupGate';
import { card, moveTo, outline } from './groups/shared';

const REFRESH_MS = 20000;
type View = 'public' | 'mine';

/** The study room in its two forms: the public one, open to every learner, and the private groups. */
export function CommunityView() {
  const [view, setView] = useState<View>('public');
  const [code, setCode] = useState<string | null>(null);
  const [listing, setListing] = useState<Listing | null>(null);
  const [failed, setFailed] = useState(false);

  // a shared link arrives as ?group=CODE
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('group');
    if (!asked) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCode(asked);
    setView('mine');
  }, []);

  const load = useCallback(async () => {
    try {
      setListing(await studyGroupsApi.list());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const open = (next: string | null) => {
    setCode(next);
    setView('mine');
    window.history.replaceState(null, '', next ? `/community?group=${encodeURIComponent(next)}` : '/community');
    void load();
  };

  const invitations = listing?.groups.reduce((n, g) => n + (g.status === 'invited' ? 1 : g.waiting), 0) ?? 0;
  const tab = (value: View, label: string, count = 0) => (
    <button
      type="button"
      onClick={() => { if (value === 'public') { setCode(null); window.history.replaceState(null, '', '/community'); } setView(value); void load(); }}
      aria-pressed={view === value}
      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-bold ${view === value ? 'bg-[var(--brand)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'} ${focusRing}`}
    >
      {label}
      {count > 0 && <span className="rounded-full bg-amber-500 px-1.5 text-[11px] text-white">{count}</span>}
    </button>
  );
  const tabs = (
    <div role="group" aria-label="Kiểu phòng học" className="flex rounded-full border border-[var(--border)] p-1">
      {tab('public', 'Phòng chung')}
      {tab('mine', 'Nhóm của tôi', invitations)}
    </div>
  );

  // said wherever the public room would otherwise be assumed, so nobody wonders why they cannot be seen
  const active = listing?.active;
  const banner = active && !code && (
    <div role="status" className={`${card} flex flex-wrap items-center gap-3 !rounded-2xl !border-amber-500/40 px-4 py-2 text-sm text-[var(--text-secondary)]`}>
      <EyeOff className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        {active.open ? <>Bạn đang học riêng trong nhóm <b>{active.name}</b>; phòng chung không thấy bạn.</> : 'Nhóm bạn đang học đã đóng hoặc bạn không còn trong đó, nên hiện không ai thấy bạn.'}
      </span>
      <button type="button" onClick={() => void moveTo(null).then(load)} className={outline}>Hiện ở phòng chung</button>
    </div>
  );

  if (view === 'public') return <StudyRoomView tabs={tabs} banner={banner} />;

  if (code) return <div className="w-full pb-24"><GroupGate key={code} code={code} onBack={() => open(null)} /></div>;

  return (
    <div className="w-full space-y-4 pb-24">
      <header className={`${card} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--brand-light)] text-[var(--brand-text)]">
            <Users className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-lg font-extrabold text-[var(--text-primary)]">Phòng học chung</h1>
            <p className="text-sm text-[var(--text-muted)]">Nhóm riêng: chỉ người được duyệt mới vào</p>
          </div>
        </div>
        {tabs}
      </header>
      {banner}
      {failed && <p role="alert" className={`${card} p-4 text-sm text-red-600 dark:text-red-300`}>Không tải được danh sách nhóm. Trang sẽ tự thử lại.</p>}
      {!listing && !failed && <div className="flex justify-center py-10 text-[var(--text-muted)]"><Loader2 className="h-6 w-6 animate-spin" aria-label="Đang tải" /></div>}
      {listing && <GroupList listing={listing} onOpen={open} onChanged={() => void load()} />}
    </div>
  );
}
