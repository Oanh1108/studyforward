"use client";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Flag, Loader2, Megaphone, MessagesSquare, Search, UserPlus, Users, X } from 'lucide-react';
import { RoomChat } from '../community/RoomChat';
import { messagingApi, type Contact, type Overview } from '@/lib/messagingApi';
import { timeLabel } from '@/lib/messages';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/lib/toastStore';
import { useT } from '@/lib/i18n/useT';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { Conversation } from './Conversation';
import { AnnounceDialog, ReportsDialog } from './AdminDialogs';
import type { FriendshipStatus } from './UserProfilePopover';

const REFRESH_MS = 8000;

function ContactRow({ contact, active, onOpen }: { contact: Contact; active: boolean; onOpen: () => void }) {
  const t = useT();
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? 'true' : undefined}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
          active ? 'bg-rose-50 text-rose-950' : 'hover:bg-zinc-100/75'
        } ${focusRing}`}
      >
        <div className="relative shrink-0">
          <Avatar name={contact.name} src={contact.avatar} className="h-10 w-10 text-sm" />
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
        </div>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={`truncate text-sm ${active ? 'text-rose-900' : 'text-zinc-900'} ${contact.unread ? 'font-bold' : 'font-semibold'}`}>
              {contact.name}
            </span>
            {contact.last && (
              <span className="ml-auto shrink-0 text-[11px] tabular-nums text-zinc-400">
                {timeLabel(contact.last.at, new Date())}
              </span>
            )}
          </span>
          <span className="flex items-center gap-2">
            <span className={`truncate text-xs ${contact.unread ? 'font-semibold text-zinc-900' : 'text-zinc-500'}`}>
              {contact.last ? `${contact.last.mine ? `${t('Bạn:')} ` : ''}${contact.last.text}` : t('Chưa nhắn gì')}
            </span>
            {contact.unread > 0 && (
              <span
                aria-label={t('{count} tin chưa đọc', { count: contact.unread })}
                className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white"
              >
                {contact.unread}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Friends and support on the left, the chosen chat on the right; on a phone one of the two at a time. */
export function MessagesView() {
  const t = useT();
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState('');
  const [openId, setOpenId] = useState<number | null>(0);
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [dialog, setDialog] = useState<'announce' | 'reports' | null>(null);
  const [reportCount, setReportCount] = useState(0);
  const [filterTab, setFilterTab] = useState<'all' | 'unread' | 'studying'>('all');
  const [query, setQuery] = useState('');
  // someone met in the community who has not been written to yet is not in the list, so the link brings their name
  const [guest, setGuest] = useState<Contact | null>(null);
  const [found, setFound] = useState<{ id: number; name: string; avatar: string; isAdmin: boolean }[]>([]);

  const load = useCallback(async () => {
    try {
      const ov = await messagingApi.overview();
      setData(ov);
      setFailed('');
      if (ov.isAdmin) {
        messagingApi.reports().then((list) => setReportCount(list.length)).catch(() => {});
      }
    } catch (e) {
      setFailed(errorMessage(e, t('Chưa tải được tin nhắn.')));
    }
  }, [t]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const to = Number(params.get('to'));
    if (!Number.isInteger(to) || to <= 0) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setGuest({ id: to, name: params.get('name') || t('Người học'), avatar: params.get('avatar') || '', isAdmin: false, friend: false, last: null, unread: 0 });
    setOpenId(to);
    /* eslint-enable react-hooks/set-state-in-effect */
    window.history.replaceState(null, '', '/messages');
  }, [t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFound([]);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(() => {
      messagingApi.people(q).then((list) => { if (alive) setFound(list); }).catch(() => { if (alive) setFound([]); });
    }, 300);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [query]);

  const everyone = data?.contacts ?? [];
  const needle = query.trim().toLocaleLowerCase('vi');
  const byFilter = everyone.filter((c) => {
    if (filterTab === 'unread') return c.unread > 0;
    if (filterTab === 'studying') return Boolean(c.last);
    return true;
  });
  const contacts = needle ? byFilter.filter((c) => c.name.toLocaleLowerCase('vi').includes(needle)) : byFilter;
  // 0 is the public room, which every account may write in
  const inRoom = openId === 0;
  const open = everyone.find((c) => c.id === openId) ?? (guest?.id === openId ? guest : undefined);

  // the floating tutor button would sit on the send button of the box, which now runs the full width
  const composing = inRoom || Boolean(open);
  useEffect(() => {
    if (!composing) return;
    const root = document.documentElement;
    root.dataset.hideFloatingChat = 'true';
    return () => void delete root.dataset.hideFloatingChat;
  }, [composing]);
  const support = contacts.filter((c) => c.isAdmin);
  const others = contacts.filter((c) => !c.isAdmin);
  const friends = others.filter((c) => c.friend);
  const community = others.filter((c) => !c.friend);
  // people not yet in the list: the way to start a chat with anyone
  const strangers = found.filter((p) => !everyone.some((c) => c.id === p.id));
  const startWith = (p: { id: number; name: string; avatar: string; isAdmin: boolean }) => {
    setGuest({ ...p, friend: false, last: null, unread: 0 });
    setOpenId(p.id);
    setQuery('');
  };

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setInviting(true);
    try {
      toast.success((await messagingApi.requestFriend(email.trim())).message);
      setEmail('');
      setAdding(false);
      void load();
    } catch (err) {
      toast.error(errorMessage(err, t('Chưa gửi được lời mời.')));
    } finally {
      setInviting(false);
    }
  };

  const answer = async (id: number, yes: boolean) => {
    setData((prev) => (prev ? { ...prev, requests: prev.requests.filter((r) => r.id !== id) } : prev));
    try {
      await (yes ? messagingApi.accept(id) : messagingApi.decline(id));
      window.dispatchEvent(new Event('messages:read'));
      if (yes) toast.success(t('Đã chấp nhận lời mời kết bạn.'));
    } catch (e) {
      toast.error(errorMessage(e, t('Chưa trả lời được lời mời.')));
    }
    void load();
  };

  const getFriendStatus = useCallback(
    (userId: number): { status: FriendshipStatus; requestId?: number } => {
      if (data?.contacts.some((c) => c.id === userId && c.friend)) return { status: 'friends' };
      const incoming = data?.requests.find((r) => r.userId === userId);
      if (incoming) return { status: 'pending_received', requestId: incoming.id };
      if (data?.sentRequests?.includes(userId)) return { status: 'pending_sent' };
      return { status: 'none' };
    },
    [data],
  );

  const handleSendFriendRequest = async (userId: number) => {
    const prev = data;
    const incoming = data?.requests.find((r) => r.userId === userId);
    setData((cur) => {
      if (!cur) return cur;
      if (incoming) {
        return {
          ...cur,
          requests: cur.requests.filter((r) => r.id !== incoming.id),
          contacts: cur.contacts.map((c) => (c.id === userId ? { ...c, friend: true } : c)),
        };
      }
      const nextSent = cur.sentRequests?.includes(userId) ? cur.sentRequests : [...(cur.sentRequests ?? []), userId];
      return { ...cur, sentRequests: nextSent };
    });
    try {
      const res = await messagingApi.befriend(userId);
      toast.success(incoming ? t('Đã trở thành bạn bè.') : res.message || t('Đã gửi lời mời kết bạn.'));
      if (incoming) window.dispatchEvent(new Event('messages:read'));
      void load();
    } catch (e) {
      setData(prev);
      toast.error(errorMessage(e, t('Chưa gửi được lời mời kết bạn.')));
    }
  };

  const handleCancelFriendRequest = async (userId: number) => {
    const prev = data;
    setData((cur) =>
      cur ? { ...cur, sentRequests: (cur.sentRequests ?? []).filter((id) => id !== userId) } : cur,
    );
    try {
      await messagingApi.unfriend(userId);
      toast.info(t('Đã hủy lời mời kết bạn.'));
      void load();
    } catch (e) {
      setData(prev);
      toast.error(errorMessage(e, t('Chưa hủy được lời mời.')));
    }
  };

  const handleAcceptFriendRequest = async (requestId: number, userId: number) => {
    const prev = data;
    setData((cur) =>
      cur
        ? {
            ...cur,
            requests: cur.requests.filter((r) => r.id !== requestId),
            contacts: cur.contacts.map((c) => (c.id === userId ? { ...c, friend: true } : c)),
          }
        : cur,
    );
    try {
      await messagingApi.accept(requestId);
      window.dispatchEvent(new Event('messages:read'));
      toast.success(t('Đã chấp nhận lời mời kết bạn.'));
      void load();
    } catch (e) {
      setData(prev);
      toast.error(errorMessage(e, t('Chưa chấp nhận được lời mời.')));
    }
  };

  const handleDeclineFriendRequest = async (requestId: number) => {
    await answer(requestId, false);
  };

  const section = (title: string, list: Contact[]) =>
    list.length > 0 && (
      <div>
        <h2 className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-zinc-400">{title}</h2>
        <ul className="space-y-0.5">
          {list.map((c) => <ContactRow key={c.id} contact={c} active={c.id === openId} onOpen={() => setOpenId(c.id)} />)}
        </ul>
      </div>
    );

  return (
    <div className="flex h-[calc(100dvh-9rem)] min-h-[28rem] w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-xs md:h-[calc(100dvh-3.5rem)]">
      <aside aria-label={t('Danh sách trò chuyện')} className={`w-full min-w-0 flex-col border-r border-zinc-100 bg-white lg:flex lg:w-[310px] lg:shrink-0 ${open || inRoom ? 'hidden' : 'flex'}`}>
        {/* Header sạch: tiêu đề Giao lưu + 2 nút icon tròn nhỏ */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-4">
          <h1 className="text-xl font-black tracking-tight text-zinc-900">{t('Giao lưu')}</h1>
          <div className="flex items-center gap-1.5">
            {data?.isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => setDialog('announce')}
                  aria-label={t('Gửi thông báo')}
                  title={t('Thông báo toàn hệ thống')}
                  className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-colors hover:bg-zinc-200/80 hover:text-zinc-900 ${focusRing}`}
                >
                  <Megaphone className="h-4 w-4" aria-hidden="true" />
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />
                </button>
                <button
                  type="button"
                  onClick={() => setDialog('reports')}
                  aria-label={t('Tin nhắn bị báo cáo')}
                  title={t('Tin nhắn bị báo cáo')}
                  className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-colors hover:bg-zinc-200/80 hover:text-zinc-900 ${focusRing}`}
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  {reportCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                      {reportCount > 99 ? '99+' : reportCount}
                    </span>
                  )}
                </button>
              </>
            ) : data ? (
              <button
                type="button"
                onClick={() => setAdding((on) => !on)}
                aria-haspopup="dialog"
                aria-label={t('Thêm bạn & lời mời kết bạn')}
                title={t('Thêm bạn')}
                className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-colors hover:bg-zinc-200/80 hover:text-zinc-900 ${focusRing}`}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {data.requests.length > 0 && (
                  <span
                    aria-label={t('{count} lời mời kết bạn', { count: data.requests.length })}
                    className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white"
                  >
                    {data.requests.length > 99 ? '99+' : data.requests.length}
                  </span>
                )}
              </button>
            ) : null}
          </div>
        </div>

        {/* Thanh tìm kiếm pill + Segmented 3 tab */}
        <div className="space-y-2.5 border-b border-zinc-100 px-3 pb-3">
          <label className="relative block">
            <span className="sr-only">{t('Tìm người để nhắn tin')}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Tìm người để nhắn tin')}
              className="h-9 w-full rounded-full bg-zinc-100/90 pl-9 pr-3 text-xs font-medium text-zinc-900 outline-none placeholder:text-zinc-400 focus:bg-zinc-100 focus:ring-2 focus:ring-rose-200"
            />
          </label>
          <div role="tablist" aria-label={t('Lọc hội thoại')} className="grid grid-cols-3 gap-1 rounded-full bg-zinc-100 p-1">
            {(
              [
                ['all', t('Tất cả')],
                ['unread', t('Chưa đọc')],
                ['studying', t('Đang học')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filterTab === id}
                onClick={() => setFilterTab(id)}
                className={`cursor-pointer rounded-full py-1 text-[11px] font-bold transition-all ${
                  filterTab === id ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {!!data?.requests.length && (
            <div role="region" aria-label={t('Lời mời kết bạn')} className="mb-2 space-y-2 rounded-2xl bg-rose-50 p-2">
              <h2 className="px-1 text-xs font-bold text-rose-700">{t('Lời mời kết bạn')}</h2>
              {data.requests.map((r) => (
                <div key={r.id} className="space-y-2 rounded-xl bg-white p-2.5 shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={r.name} src={r.avatar} className="h-9 w-9 text-xs" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-zinc-900">{r.name}</p>
                      <p className="truncate text-xs text-zinc-500">{r.email}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => answer(r.id, true)} className={`${primaryButton} !min-h-8 justify-center !text-xs`}>{t('Chấp nhận')}</button>
                    <button type="button" onClick={() => answer(r.id, false)} className={`${quietButton} !min-h-8 justify-center !text-xs`}>{t('Từ chối')}</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!data && !failed && <Loader2 className="mx-auto mt-6 h-6 w-6 animate-spin text-zinc-400" aria-label={t('Đang tải')} />}
          {failed && <p role="alert" className="p-3 text-xs font-semibold text-rose-600">{failed}</p>}

          {!needle && filterTab !== 'unread' && (
            <div>
              <h2 className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">{t('Cộng đồng')}</h2>
              <button
                type="button"
                onClick={() => setOpenId(0)}
                aria-current={inRoom ? 'true' : undefined}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  inRoom ? 'bg-rose-50 text-rose-950' : 'hover:bg-zinc-100/75'
                } ${focusRing}`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${inRoom ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-600'}`}>
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className={`block truncate text-sm font-bold ${inRoom ? 'text-rose-900' : 'text-zinc-900'}`}>{t('Phòng chat chung')}</span>
                  <span className="block truncate text-xs text-zinc-500">{t('Cả cộng đồng, không cần kết bạn')}</span>
                </span>
              </button>
            </div>
          )}
          {section(t('Hỗ trợ'), support)}
          {section(t('Tin nhắn trực tiếp'), others)}
          {strangers.length > 0 && (
            <div>
              <h2 className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-zinc-400">{t('Người dùng')}</h2>
              <ul className="space-y-0.5">
                {strangers.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => startWith(p)} className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-zinc-100/75 ${focusRing}`}>
                      <Avatar name={p.name} src={p.avatar} className="h-10 w-10 text-sm" />
                      <span className="truncate text-sm font-semibold text-zinc-900">{p.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {needle.length >= 2 && !contacts.length && !strangers.length && <p className="px-3 py-4 text-xs text-zinc-400">{t('Không tìm thấy ai tên như vậy.')}</p>}
          {data && !data.isAdmin && !needle && !others.length && (
            <p className="px-3 py-4 text-xs leading-relaxed text-zinc-400">{t('Chưa có cuộc trò chuyện nào. Thêm bạn bằng email, hoặc vào Phòng chat chung phía trên để làm quen.')}</p>
          )}
          {data?.isAdmin && !needle && !others.length && <p className="px-3 py-4 text-xs leading-relaxed text-zinc-400">{t('Chưa có ai nhắn đến. Gõ tên vào ô tìm để nhắn cho bất kỳ người dùng nào.')}</p>}
        </div>
      </aside>

      <div className={`min-w-0 flex-1 overflow-hidden ${open || inRoom ? 'flex' : 'hidden lg:flex'}`}>
        {inRoom ? (
          <RoomChat
            onBack={() => setOpenId(null)}
            onMessage={(who) => startWith({ id: who.userId, name: who.name, avatar: who.avatar, isAdmin: who.isAdmin })}
            getFriendStatus={getFriendStatus}
            onSendFriendRequest={(id) => void handleSendFriendRequest(id)}
            onCancelFriendRequest={(id) => void handleCancelFriendRequest(id)}
            onAcceptFriendRequest={(reqId, uid) => void handleAcceptFriendRequest(reqId, uid)}
            onDeclineFriendRequest={(reqId) => void handleDeclineFriendRequest(reqId)}
          />
        ) : open ? (
          <Conversation key={open.id} contact={open} onBack={() => setOpenId(null)} onChanged={() => void load()} />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#F6F7F9] p-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <MessagesSquare className="h-8 w-8" aria-hidden="true" />
            </span>
            <div>
              <p className="text-base font-bold text-zinc-900">{t('Chọn một người để bắt đầu trò chuyện')}</p>
              {!data?.isAdmin && <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-500">{t('Nhắn cho bạn bè, hoặc làm quen người mới ở Phòng chat chung.')}</p>}
            </div>
          </div>
        )}
      </div>

      <ModalDialog isOpen={adding} onClose={() => setAdding(false)} maxWidth="max-w-sm">
        <form onSubmit={invite} role="dialog" aria-modal="true" aria-label={t('Thêm bạn bằng email')} className="relative space-y-3 p-5">
          <button type="button" onClick={() => setAdding(false)} aria-label={t('Đóng')} className={`absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] ${focusRing}`}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          <h2 className="pr-8 text-lg font-black text-[var(--text-primary)]">{t('Thêm bạn bằng email')}</h2>
          <label className="block text-xs font-bold text-[var(--text-secondary)]">
            {t('Email của bạn ấy')}
            <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@example.com" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-sm font-normal text-[var(--text-primary)] outline-none focus:border-[var(--brand)]" />
          </label>
          <button type="submit" disabled={inviting} className={`${primaryButton} w-full justify-center`}>{inviting ? t('Đang gửi…') : t('Gửi lời mời')}</button>
        </form>
      </ModalDialog>

      {dialog === 'announce' && <AnnounceDialog onClose={() => { setDialog(null); void load(); }} />}
      {dialog === 'reports' && <ReportsDialog onClose={() => { setDialog(null); void load(); }} />}
    </div>
  );
}
