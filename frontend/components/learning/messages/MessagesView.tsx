"use client";

import { useCallback, useEffect, useState } from 'react';
import { Flag, Loader2, Megaphone, MessagesSquare, UserPlus } from 'lucide-react';
import { messagingApi, type Contact, type Overview } from '@/lib/messagingApi';
import { timeLabel } from '@/lib/messages';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/lib/toastStore';
import { Avatar } from '../leaderboard/Avatar';
import { focusRing, primaryButton, quietButton } from '../dictation/PracticeParts';
import { Conversation } from './Conversation';
import { AnnounceDialog, ReportsDialog } from './AdminDialogs';

const REFRESH_MS = 8000;
const card = 'rounded-3xl border border-[var(--border)] bg-[var(--bg-card)]';

function ContactRow({ contact, active, onOpen }: { contact: Contact; active: boolean; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} aria-current={active ? 'true' : undefined} className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors ${active ? 'border-[var(--brand)]/30 bg-[var(--brand-light)]' : 'border-transparent hover:bg-[var(--bg-subtle)]'} ${focusRing}`}>
        <Avatar name={contact.name} src={contact.avatar} className="h-10 w-10 text-sm" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-bold text-[var(--text-primary)]">{contact.name}</span>
            {contact.isAdmin && <span className="shrink-0 rounded-full bg-[var(--brand-light)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-text)]">Hỗ trợ</span>}
            {contact.last && <span className="ml-auto shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]">{timeLabel(contact.last.at, new Date())}</span>}
          </span>
          <span className="flex items-center gap-2">
            <span className={`truncate text-xs ${contact.unread ? 'font-bold text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
              {contact.last ? `${contact.last.mine ? 'Bạn: ' : ''}${contact.last.text}` : 'Chưa nhắn gì'}
            </span>
            {contact.unread > 0 && (
              <span aria-label={`${contact.unread} tin chưa đọc`} className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] px-1.5 text-[11px] font-bold text-[var(--on-brand)]">{contact.unread}</span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Friends and support on the left, the chosen chat on the right; on a phone one of the two at a time. */
export function MessagesView() {
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [dialog, setDialog] = useState<'announce' | 'reports' | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await messagingApi.overview());
      setFailed('');
    } catch (e) {
      setFailed(errorMessage(e, 'Chưa tải được tin nhắn.'));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const contacts = data?.contacts ?? [];
  const open = contacts.find((c) => c.id === openId);
  const support = contacts.filter((c) => c.isAdmin);
  const others = contacts.filter((c) => !c.isAdmin);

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
      toast.error(errorMessage(err, 'Chưa gửi được lời mời.'));
    } finally {
      setInviting(false);
    }
  };

  const answer = async (id: number, yes: boolean) => {
    try {
      await (yes ? messagingApi.accept(id) : messagingApi.decline(id));
      window.dispatchEvent(new Event('messages:read'));
    } catch (e) {
      toast.error(errorMessage(e, 'Chưa trả lời được lời mời.'));
    }
    void load();
  };

  const section = (title: string, list: Contact[]) =>
    list.length > 0 && (
      <div>
        <h2 className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{title}</h2>
        <ul className="space-y-0.5">
          {list.map((c) => <ContactRow key={c.id} contact={c} active={c.id === openId} onOpen={() => setOpenId(c.id)} />)}
        </ul>
      </div>
    );

  return (
    <div className="flex h-[calc(100dvh-10rem)] min-h-[28rem] w-full gap-4 md:h-[calc(100dvh-5rem)]">
      <aside aria-label="Danh sách trò chuyện" className={`${card} w-full min-w-0 flex-col overflow-hidden lg:flex lg:w-80 lg:shrink-0 ${open ? 'hidden' : 'flex'}`}>
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] p-4">
          <h1 className="text-xl font-black text-[var(--text-primary)]">Tin nhắn</h1>
          {data && !data.isAdmin && (
            <button type="button" onClick={() => setAdding((on) => !on)} aria-expanded={adding} className={`${quietButton} !min-h-9 !text-xs`}>
              <UserPlus className="h-4 w-4" aria-hidden="true" /> Thêm bạn
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {adding && (
            <form onSubmit={invite} className="mb-2 space-y-2 rounded-2xl bg-[var(--bg-subtle)] p-3">
              <label className="block text-xs font-bold text-[var(--text-secondary)]">
                Email của bạn ấy
                <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@example.com" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-sm font-normal text-[var(--text-primary)] outline-none focus:border-[var(--brand)]" />
              </label>
              <button type="submit" disabled={inviting} className={`${primaryButton} !min-h-9 w-full justify-center !text-xs`}>Gửi lời mời</button>
            </form>
          )}

          {data?.isAdmin && (
            <div className="mb-1 grid grid-cols-2 gap-2 p-1">
              <button type="button" onClick={() => setDialog('announce')} className={`${quietButton} !min-h-9 justify-center !px-2 !text-xs`}>
                <Megaphone className="h-4 w-4" aria-hidden="true" /> Thông báo
              </button>
              <button type="button" onClick={() => setDialog('reports')} className={`${quietButton} !min-h-9 justify-center !px-2 !text-xs`}>
                <Flag className="h-4 w-4" aria-hidden="true" /> Bị báo cáo
              </button>
            </div>
          )}

          {!!data?.requests.length && (
            <div role="region" aria-label="Lời mời kết bạn" className="space-y-2 rounded-2xl bg-[var(--brand-light)] p-2">
              <h2 className="px-1 text-xs font-bold text-[var(--brand-text)]">Lời mời kết bạn</h2>
              {data.requests.map((r) => (
                <div key={r.id} className="space-y-2 rounded-xl bg-[var(--bg-card)] p-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={r.name} src={r.avatar} className="h-9 w-9 text-xs" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--text-primary)]">{r.name}</p>
                      <p className="truncate text-xs text-[var(--text-muted)]">{r.email}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => answer(r.id, true)} className={`${primaryButton} !min-h-8 justify-center !text-xs`}>Chấp nhận</button>
                    <button type="button" onClick={() => answer(r.id, false)} className={`${quietButton} !min-h-8 justify-center !text-xs`}>Từ chối</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!data && !failed && <Loader2 className="mx-auto mt-6 h-6 w-6 animate-spin text-[var(--text-muted)]" aria-label="Đang tải" />}
          {failed && <p role="alert" className="p-3 text-xs font-semibold text-rose-600">{failed}</p>}
          {section('Hỗ trợ', support)}
          {section(data?.isAdmin ? 'Người dùng' : 'Bạn bè', others)}
          {data && !data.isAdmin && !others.length && (
            <p className="px-3 py-4 text-xs leading-relaxed text-[var(--text-muted)]">Chưa có bạn nào. Bấm “Thêm bạn” và nhập email của người bạn muốn học cùng.</p>
          )}
          {data?.isAdmin && !others.length && <p className="px-3 py-4 text-xs leading-relaxed text-[var(--text-muted)]">Chưa có ai nhắn đến. Người dùng nhắn cho bạn sẽ hiện ở đây.</p>}
        </div>
      </aside>

      <div className={`${card} min-w-0 flex-1 overflow-hidden ${open ? 'block' : 'hidden lg:block'}`}>
        {open ? (
          <Conversation key={open.id} contact={open} onBack={() => setOpenId(null)} onChanged={() => void load()} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-[var(--text-muted)]">
            <MessagesSquare className="h-10 w-10" aria-hidden="true" />
            <p className="text-sm font-semibold">Chọn một người để bắt đầu trò chuyện</p>
          </div>
        )}
      </div>

      {dialog === 'announce' && <AnnounceDialog onClose={() => { setDialog(null); void load(); }} />}
      {dialog === 'reports' && <ReportsDialog onClose={() => setDialog(null)} />}
    </div>
  );
}
