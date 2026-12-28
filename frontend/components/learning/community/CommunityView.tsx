"use client";

import { useCallback, useEffect, useState } from 'react';
import { EyeOff, Loader2 } from 'lucide-react';
import { studyGroupsApi, type GroupList as Listing } from '@/lib/studyGroupsApi';
import { useT } from '@/lib/i18n/useT';
import { focusRing } from '../dictation/PracticeParts';
import { StudyRoomView } from './StudyRoomView';
import { GroupList } from './groups/GroupList';
import { GroupGate } from './groups/GroupGate';
import { card, moveTo, outline } from './groups/shared';

const REFRESH_MS = 20000;
type View = 'public' | 'mine';

/** The study room in its two forms: the public one, open to every learner, and the private groups. */
export function CommunityView() {
  const t = useT();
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
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all sm:text-sm ${
        view === value ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
      } ${focusRing}`}
    >
      {label}
      {count > 0 && <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{count}</span>}
    </button>
  );
  const tabs = (
    <div role="group" aria-label={t('Kiểu phòng học')} className="inline-flex items-center rounded-full bg-zinc-100 p-1">
      {tab('public', t('Phòng chung'))}
      {tab('mine', t('Nhóm của tôi'), invitations)}
    </div>
  );

  // said wherever the public room would otherwise be assumed, so nobody wonders why they cannot be seen
  const active = listing?.active;
  const banner = active && !code && (
    <div role="status" className={`${card} flex flex-wrap items-center gap-3 !rounded-2xl !border-amber-500/40 px-4 py-2 text-sm text-[var(--text-secondary)]`}>
      <EyeOff className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        {active.open
          ? t('Bạn đang học riêng trong nhóm {name}; phòng chung không thấy bạn.', { name: active.name })
          : t('Nhóm bạn đang học đã đóng hoặc bạn không còn trong đó, nên hiện không ai thấy bạn.')}
      </span>
      <button type="button" onClick={() => void moveTo(null).then(load)} className={outline}>{t('Hiện ở phòng chung')}</button>
    </div>
  );

  if (view === 'public') return <StudyRoomView tabs={tabs} banner={banner} />;

  if (code) return <div className="w-full rounded-3xl bg-white p-4 pb-24 sm:p-6"><GroupGate key={code} code={code} onBack={() => open(null)} /></div>;

  return (
    <div className="w-full space-y-6 rounded-3xl border border-zinc-200/70 bg-white p-5 pb-24 shadow-2xs sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-black tracking-tight text-zinc-900">{t('Nhóm học riêng')}</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              {t('{count} nhóm của bạn', { count: listing?.groups.length ?? 0 })}
            </span>
          </div>
          <p className="text-sm text-zinc-500">{t('Không gian học riêng tư cùng bạn bè — chỉ người được duyệt mới vào.')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {tabs}
        </div>
      </header>
      {banner}
      {failed && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600">{t('Không tải được danh sách nhóm. Trang sẽ tự thử lại.')}</p>}
      {!listing && !failed && <div className="flex justify-center py-10 text-zinc-400"><Loader2 className="h-6 w-6 animate-spin" aria-label={t('Đang tải')} /></div>}
      {listing && <GroupList listing={listing} onOpen={open} onChanged={() => void load()} />}
    </div>
  );
}
